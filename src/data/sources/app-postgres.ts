// Couche données : le lecteur de la vraie base de l'app (lot 6). Il se connecte avec le rôle `cockpit_lecture`, qui
// ne lit que les quinze vues du schéma `cockpit` (story s29 de l'app, docs/demandes/lot-6-role-cockpit.md), et lit
// tout dans une seule transaction en lecture seule. Il rend la forme `LignesApp` attendue par les services : aucune
// règle de calcul ici.
//
// Deux tables seulement sont grandes : les conseils (`recommandations`) et les passages des tâches
// (`job_run_details`). Elles ne sont lues que sur les 31 jours avant le relevé, un de plus que la plus longue fenêtre
// des services (30 jours) : un conseil plus ancien ne compte ni sur la période ni au dernier relevé. Des conseils, seul
// le tableau des mentions est rapatrié. Les comptes, eux, sont tous lus : les inscriptions par jour en lisent 90.

import type { LignesApp, MentionDuConseil, SourceApp } from "@/data/sources/app";
import type { Connexion, Requeteur } from "./connexion-postgres";

/** Les requêtes du lecteur, par la clé de `LignesApp` (ou de sa santé) qu'elles remplissent. */
export const REQUETES = {
  comptes: "select id, created_at from cockpit.users",
  chevaux: "select id, user_id, mode_de_vie, coupe from cockpit.chevaux",
  jetons: "select user_id, actives from cockpit.jetons_notifications",
  envois: "select id, user_id, groupe, reel, passe_le from cockpit.envois_notifications",
  evaluations: "select id, user_id, confort, repondu_le from cockpit.evaluations",
  ecarts: "select id, user_id, motif, repondu_le from cockpit.ecarts_au_conseil",
  changementsPorte: "select id, user_id, origine, porte_le from cockpit.etat_porte",
  couvertures:
    "select id, user_id, grammage, polaire, type, impermeable, usee, retiree_le, marque, cree_le from cockpit.couvertures",
  liners: "select id, user_id, couverture_id, grammage, retiree_le from cockpit.liners",
  conseils:
    "select id, user_id, cheval_id, jour_vise::text as jour_vise, calculee_le, ce_que_l_app_dit -> 'mentions' as mentions " +
    "from cockpit.recommandations where jour_vise >= $1::date",
  lieux: "select id, user_id, code_insee, nom, latitude, longitude from cockpit.lieux",
  erreurs: "select recu_le, version_app, plateforme, origine from cockpit.erreurs_app",
  taches: "select jobname, schedule, command from cockpit.job where active",
  passages:
    "select j.jobname, d.status, d.start_time from cockpit.job_run_details d join cockpit.job j on j.jobid = d.jobid " +
    "where j.active and d.start_time >= $1::timestamptz",
  receptionsMeteo: "select statut, origine, demandee_le from cockpit.meteo_receptions",
  taille: "select pg_database_size(current_database())::text as octets",
} as const;

/** Les jours lus des deux grandes tables avant le jour du relevé. */
const JOURS_LUS = 31;

/** Le jour (AAAA-MM-JJ) décalé de `jours`. */
const decaler = (jour: string, jours: number) => {
  const [a, m, j] = jour.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j + jours)).toISOString().slice(0, 10);
};

/**
 * Les bornes de lecture des deux grandes tables, pour un relevé fait à `maintenant` (AAAA-MM-JJTHH:MM:SS, heure de
 * Paris) : les conseils visés depuis 31 jours, les passages commencés depuis 32 jours à minuit UTC (un jour de marge
 * pour l'écart entre Paris et UTC).
 */
export function bornesDeLecture(maintenant: string): { conseilsDepuis: string; passagesDepuis: string } {
  const jour = maintenant.slice(0, 10);
  return { conseilsDepuis: decaler(jour, -JOURS_LUS), passagesDepuis: `${decaler(jour, -JOURS_LUS - 1)}T00:00:00.000Z` };
}

/** Un instant de la base (un `Date`, ou du texte) en ISO 8601. */
const instant = (v: unknown): string => (v instanceof Date ? v : new Date(String(v))).toISOString();
const instantOuRien = (v: unknown): string | null => (v === null || v === undefined ? null : instant(v));
const texte = (v: unknown): string => String(v);
const nombre = (v: unknown): number => Number(v);

type Objet = Record<string, unknown>;
const estObjet = (v: unknown): v is Objet => typeof v === "object" && v !== null;
const grammes = (v: unknown): number | null => (estObjet(v) && typeof v.grammes === "number" ? v.grammes : null);

/**
 * Les mentions d'un conseil, réduites à ce que le cockpit lit. L'app y écrit d'autres clés (pour, etat, coupe…) ; une
 * mention que le cockpit ne connaît pas est ignorée.
 */
function mentionsDe(brut: unknown): MentionDuConseil[] {
  if (!Array.isArray(brut)) return [];
  const mentions: MentionDuConseil[] = [];
  for (const m of brut) {
    if (!estObjet(m)) continue;
    switch (m.mention) {
      case "trop_loin": {
        const manque = grammes(m.manque);
        if (manque === null) {
          mentions.push({ mention: "trop_loin" });
          break;
        }
        const liner = estObjet(m.manque) ? grammes(m.manque.liner) : null;
        mentions.push({ mention: "trop_loin", manque: liner === null ? { grammes: manque } : { grammes: manque, liner: { grammes: liner } } });
        break;
      }
      case "non_impermeable":
        mentions.push({ mention: "non_impermeable" });
        break;
      case "couvre_cou_manquant": {
        const g = grammes(m);
        if (g !== null) mentions.push({ mention: "couvre_cou_manquant", grammes: g });
        break;
      }
      case "usee":
        mentions.push({ mention: "usee" });
        break;
    }
  }
  return mentions;
}

/** Lit toutes les lignes de l'app avec ce requêteur, pour un relevé fait à `maintenant`. */
export async function lireLignesApp(requeteur: Requeteur, maintenant: string): Promise<LignesApp> {
  const { conseilsDepuis, passagesDepuis } = bornesDeLecture(maintenant);
  const lire = (nom: keyof typeof REQUETES, parametres: readonly unknown[] = []) =>
    requeteur(REQUETES[nom], parametres).catch((erreur: unknown) => {
      throw Object.assign(erreur instanceof Error ? erreur : new Error(String(erreur)), { requete: nom });
    });

  // Une requête après l'autre : la connexion est unique, et la transaction voit un seul instantané.
  const comptes = await lire("comptes");
  const chevaux = await lire("chevaux");
  const jetons = await lire("jetons");
  const envois = await lire("envois");
  const evaluations = await lire("evaluations");
  const ecarts = await lire("ecarts");
  const changementsPorte = await lire("changementsPorte");
  const couvertures = await lire("couvertures");
  const liners = await lire("liners");
  const conseils = await lire("conseils", [conseilsDepuis]);
  const lieux = await lire("lieux");
  const erreurs = await lire("erreurs");
  const taches = await lire("taches");
  const passages = await lire("passages", [passagesDepuis]);
  const receptionsMeteo = await lire("receptionsMeteo");
  const [taille] = await lire("taille");

  return {
    comptes: comptes.map((l) => ({ id: texte(l.id), creeLe: instant(l.created_at) })),
    chevaux: chevaux.map((l) => ({
      id: texte(l.id),
      userId: texte(l.user_id),
      modeDeVie: texte(l.mode_de_vie) as LignesApp["chevaux"][number]["modeDeVie"],
      coupe: texte(l.coupe) as LignesApp["chevaux"][number]["coupe"],
    })),
    jetons: jetons.map((l) => ({ userId: texte(l.user_id), actives: l.actives === true })),
    envois: envois.map((l) => ({
      id: texte(l.id),
      userId: texte(l.user_id),
      groupe: texte(l.groupe),
      reel: l.reel === true,
      passeLe: instant(l.passe_le),
    })),
    evaluations: evaluations.map((l) => ({
      id: texte(l.id),
      userId: texte(l.user_id),
      confort: texte(l.confort) as LignesApp["evaluations"][number]["confort"],
      reponduLe: instant(l.repondu_le),
    })),
    ecarts: ecarts.map((l) => ({
      id: texte(l.id),
      userId: texte(l.user_id),
      motif: texte(l.motif) as LignesApp["ecarts"][number]["motif"],
      reponduLe: instant(l.repondu_le),
    })),
    changementsPorte: changementsPorte.map((l) => ({
      id: texte(l.id),
      userId: texte(l.user_id),
      origine: texte(l.origine) as LignesApp["changementsPorte"][number]["origine"],
      porteLe: instant(l.porte_le),
    })),
    couvertures: couvertures.map((l) => ({
      id: texte(l.id),
      userId: texte(l.user_id),
      grammage: l.grammage === null ? null : nombre(l.grammage),
      polaire: l.polaire === true,
      type: texte(l.type) as LignesApp["couvertures"][number]["type"],
      impermeable: l.impermeable === true,
      usee: l.usee === true,
      retireeLe: instantOuRien(l.retiree_le),
      marque: l.marque === null ? null : texte(l.marque),
      creeLe: instant(l.cree_le),
    })),
    liners: liners.map((l) => ({
      id: texte(l.id),
      userId: texte(l.user_id),
      couvertureId: texte(l.couverture_id),
      grammage: nombre(l.grammage),
      retireeLe: instantOuRien(l.retiree_le),
    })),
    conseils: conseils.map((l) => ({
      id: texte(l.id),
      userId: texte(l.user_id),
      chevalId: texte(l.cheval_id),
      jourVise: texte(l.jour_vise),
      calculeeLe: instant(l.calculee_le),
      mentions: mentionsDe(l.mentions),
    })),
    lieux: lieux.map((l) => ({
      id: texte(l.id),
      userId: texte(l.user_id),
      codeInsee: texte(l.code_insee),
      nom: texte(l.nom),
      latitude: nombre(l.latitude),
      longitude: nombre(l.longitude),
    })),
    sante: {
      erreurs: erreurs.map((l) => ({
        recuLe: instant(l.recu_le),
        versionApp: texte(l.version_app),
        plateforme: texte(l.plateforme) as LignesApp["sante"]["erreurs"][number]["plateforme"],
        origine: texte(l.origine) as LignesApp["sante"]["erreurs"][number]["origine"],
      })),
      taches: taches.map((l) => ({ nom: texte(l.jobname), planification: texte(l.schedule), commande: texte(l.command) })),
      passages: passages.map((l) => ({
        nom: texte(l.jobname),
        statut: texte(l.status) as LignesApp["sante"]["passages"][number]["statut"],
        debutLe: instant(l.start_time),
      })),
      receptionsMeteo: receptionsMeteo.map((l) => ({
        origine: texte(l.origine) as LignesApp["sante"]["receptionsMeteo"][number]["origine"],
        statut: texte(l.statut) as LignesApp["sante"]["receptionsMeteo"][number]["statut"],
        demandeeLe: instant(l.demandee_le),
      })),
      tailleBaseOctets: nombre(taille?.octets),
    },
  };
}

/** Les codes d'erreur réseau du client : la base n'a pas pu être jointe. */
const INJOIGNABLE = /^(E[A-Z]+|CONNECT_TIMEOUT|CONNECTION_.*)$/;

/**
 * Le message d'un échec, gardé dans la base du cockpit : une phrase fixe et le code, jamais le texte du pilote (il
 * peut nommer l'hôte, le rôle ou une valeur).
 */
export function messageDEchec(erreur: unknown): string {
  const code = estObjet(erreur) && typeof erreur.code === "string" ? erreur.code : null;
  if (!code) return "La base de l’app a renvoyé une erreur.";
  if (code === "28P01" || code === "28000") return `La base de l’app a refusé la connexion (${code}).`;
  if (code === "42501") return `La base de l’app a refusé une lecture (${code}).`;
  if (INJOIGNABLE.test(code) || code.startsWith("08")) return `La base de l’app est injoignable (${code}).`;
  return `La base de l’app a renvoyé une erreur (${code}).`;
}

/**
 * La source de la vraie base. Chaque lecture ouvre sa connexion, lit tout en une transaction en lecture seule, et la
 * ferme : le relevé est quotidien ou demandé, et le rôle n'a que deux connexions.
 */
export function creerSourceAppPostgres({
  connexion,
  maintenant,
}: {
  connexion: () => Connexion;
  /** Le moment du relevé, AAAA-MM-JJTHH:MM:SS à l'heure de Paris. */
  maintenant: () => string;
}): SourceApp {
  return {
    nom: "app",
    async lire() {
      const c = connexion();
      try {
        return await c.transaction("lecture", (requeteur) => lireLignesApp(requeteur, maintenant()));
      } catch (erreur) {
        throw new Error(messageDEchec(erreur));
      } finally {
        await c.fermer().catch(() => {});
      }
    },
  };
}
