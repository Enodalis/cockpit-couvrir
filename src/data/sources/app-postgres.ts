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
import { ErreurAffichable } from "@/lib/erreurs";
import type { Connexion, Requeteur } from "./connexion-postgres";

// Les valeurs vides (NULL). Une colonne obligatoire qui arrive vide fait échouer la lecture : l'erreur nomme la requête
// et la colonne, jamais une valeur. Une colonne facultative est lue comme absente (`null`), ou la ligne est écartée en
// SQL quand elle ne sert à rien sans elle ; le contrôle des comptes (src/data/controle-des-comptes.ts) écarte les mêmes.
//  - facultatives, lues comme absentes : chevaux.coupe (jamais tondu), couvertures.grammage, .retiree_le, .marque,
//    liners.retiree_le, recommandations.ce_que_l_app_dit, erreurs_app.version_app (jamais comptée) ;
//  - booléens : vides, ils valent « non » (jetons.actives, envois.reel, couvertures.polaire, .impermeable, .usee) ;
//  - écartées en SQL : un lieu sans commune, sans nom ou sans centre (jamais un point à 0/0), un passage sans état ;
//  - remplacée en SQL : une tâche sans nom prend « tache-<identifiant> », dans les tâches comme dans les passages ;
//  - toutes les autres sont obligatoires (identifiants, dates, mode de vie, motifs, statuts, origines, grammage d'un
//    liner, taille de la base).

/** Un lieu qui peut se poser sur la carte : sa commune, son nom et son centre sont renseignés. */
const LIEU_COMPLET = "code_insee is not null and nom is not null and latitude is not null and longitude is not null";
/** Le nom d'une tâche, ou « tache-<identifiant> » si elle n'en a pas (`cron.job.jobname` est facultatif). */
const NOM_DE_TACHE = (j: string) => `coalesce(${j}jobname, 'tache-' || ${j}jobid) as jobname`;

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
  lieux: `select id, user_id, code_insee, nom, latitude, longitude from cockpit.lieux where ${LIEU_COMPLET}`,
  erreurs: "select recu_le, version_app, plateforme, origine from cockpit.erreurs_app",
  // Le service ne demande à la commande que si elle appelle une fonction du serveur : la base le calcule (la même
  // règle que /\bnet\.http_post\b/, \m et \M bornant un mot), et la commande ne sort pas.
  taches:
    `select ${NOM_DE_TACHE("")}, schedule, coalesce(command ~ '\\mnet\\.http_post\\M', false) as appelle_une_fonction ` +
    "from cockpit.job where active",
  passages:
    `select ${NOM_DE_TACHE("j.")}, d.status, d.start_time from cockpit.job_run_details d join cockpit.job j on j.jobid = d.jobid ` +
    "where j.active and d.status is not null and d.start_time >= $1::timestamptz",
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

/** Une colonne obligatoire arrivée vide. Le message nomme la requête et la colonne, jamais une valeur. */
export class ValeurVide extends Error {
  constructor(
    readonly requete: keyof typeof REQUETES,
    readonly colonne: string,
  ) {
    super(`Valeur vide : requête ${requete}, colonne ${colonne}.`);
  }
}

type Ligne = Record<string, unknown>;
const vide = (v: unknown) => v === null || v === undefined;
/** Un instant de la base (un `Date`, ou du texte) en ISO 8601. */
const versInstant = (v: unknown): string => (v instanceof Date ? v : new Date(String(v))).toISOString();

/** Les lectures des colonnes d'une requête : une colonne obligatoire vide lève `ValeurVide`. */
function colonnesDe(requete: keyof typeof REQUETES) {
  const valeur = (l: Ligne, colonne: string) => {
    if (vide(l[colonne])) throw new ValeurVide(requete, colonne);
    return l[colonne];
  };
  return {
    texte: (l: Ligne, c: string) => String(valeur(l, c)),
    nombre: (l: Ligne, c: string) => Number(valeur(l, c)),
    instant: (l: Ligne, c: string) => versInstant(valeur(l, c)),
    texteOuRien: (l: Ligne, c: string) => (vide(l[c]) ? null : String(l[c])),
    nombreOuRien: (l: Ligne, c: string) => (vide(l[c]) ? null : Number(l[c])),
    instantOuRien: (l: Ligne, c: string) => (vide(l[c]) ? null : versInstant(l[c])),
  };
}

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

  const c = {
    comptes: colonnesDe("comptes"),
    chevaux: colonnesDe("chevaux"),
    jetons: colonnesDe("jetons"),
    envois: colonnesDe("envois"),
    evaluations: colonnesDe("evaluations"),
    ecarts: colonnesDe("ecarts"),
    changementsPorte: colonnesDe("changementsPorte"),
    couvertures: colonnesDe("couvertures"),
    liners: colonnesDe("liners"),
    conseils: colonnesDe("conseils"),
    lieux: colonnesDe("lieux"),
    erreurs: colonnesDe("erreurs"),
    taches: colonnesDe("taches"),
    passages: colonnesDe("passages"),
    receptionsMeteo: colonnesDe("receptionsMeteo"),
    taille: colonnesDe("taille"),
  };
  type L = LignesApp;
  type S = LignesApp["sante"];

  return {
    comptes: comptes.map((l) => ({ id: c.comptes.texte(l, "id"), creeLe: c.comptes.instant(l, "created_at") })),
    chevaux: chevaux.map((l) => ({
      id: c.chevaux.texte(l, "id"),
      userId: c.chevaux.texte(l, "user_id"),
      modeDeVie: c.chevaux.texte(l, "mode_de_vie") as L["chevaux"][number]["modeDeVie"],
      coupe: c.chevaux.texteOuRien(l, "coupe") as L["chevaux"][number]["coupe"],
    })),
    jetons: jetons.map((l) => ({ userId: c.jetons.texte(l, "user_id"), actives: l.actives === true })),
    envois: envois.map((l) => ({
      id: c.envois.texte(l, "id"),
      userId: c.envois.texte(l, "user_id"),
      groupe: c.envois.texte(l, "groupe"),
      reel: l.reel === true,
      passeLe: c.envois.instant(l, "passe_le"),
    })),
    evaluations: evaluations.map((l) => ({
      id: c.evaluations.texte(l, "id"),
      userId: c.evaluations.texte(l, "user_id"),
      confort: c.evaluations.texte(l, "confort") as L["evaluations"][number]["confort"],
      reponduLe: c.evaluations.instant(l, "repondu_le"),
    })),
    ecarts: ecarts.map((l) => ({
      id: c.ecarts.texte(l, "id"),
      userId: c.ecarts.texte(l, "user_id"),
      motif: c.ecarts.texte(l, "motif") as L["ecarts"][number]["motif"],
      reponduLe: c.ecarts.instant(l, "repondu_le"),
    })),
    changementsPorte: changementsPorte.map((l) => ({
      id: c.changementsPorte.texte(l, "id"),
      userId: c.changementsPorte.texte(l, "user_id"),
      origine: c.changementsPorte.texte(l, "origine") as L["changementsPorte"][number]["origine"],
      porteLe: c.changementsPorte.instant(l, "porte_le"),
    })),
    couvertures: couvertures.map((l) => ({
      id: c.couvertures.texte(l, "id"),
      userId: c.couvertures.texte(l, "user_id"),
      grammage: c.couvertures.nombreOuRien(l, "grammage"),
      polaire: l.polaire === true,
      type: c.couvertures.texte(l, "type") as L["couvertures"][number]["type"],
      impermeable: l.impermeable === true,
      usee: l.usee === true,
      retireeLe: c.couvertures.instantOuRien(l, "retiree_le"),
      marque: c.couvertures.texteOuRien(l, "marque"),
      creeLe: c.couvertures.instant(l, "cree_le"),
    })),
    liners: liners.map((l) => ({
      id: c.liners.texte(l, "id"),
      userId: c.liners.texte(l, "user_id"),
      couvertureId: c.liners.texte(l, "couverture_id"),
      grammage: c.liners.nombre(l, "grammage"),
      retireeLe: c.liners.instantOuRien(l, "retiree_le"),
    })),
    conseils: conseils.map((l) => ({
      id: c.conseils.texte(l, "id"),
      userId: c.conseils.texte(l, "user_id"),
      chevalId: c.conseils.texte(l, "cheval_id"),
      jourVise: c.conseils.texte(l, "jour_vise"),
      calculeeLe: c.conseils.instant(l, "calculee_le"),
      mentions: mentionsDe(l.mentions),
    })),
    lieux: lieux.map((l) => ({
      id: c.lieux.texte(l, "id"),
      userId: c.lieux.texte(l, "user_id"),
      codeInsee: c.lieux.texte(l, "code_insee"),
      nom: c.lieux.texte(l, "nom"),
      latitude: c.lieux.nombre(l, "latitude"),
      longitude: c.lieux.nombre(l, "longitude"),
    })),
    sante: {
      erreurs: erreurs.map((l) => ({
        recuLe: c.erreurs.instant(l, "recu_le"),
        versionApp: c.erreurs.texteOuRien(l, "version_app"),
        plateforme: c.erreurs.texte(l, "plateforme") as S["erreurs"][number]["plateforme"],
        origine: c.erreurs.texte(l, "origine") as S["erreurs"][number]["origine"],
      })),
      taches: taches.map((l) => ({
        nom: c.taches.texte(l, "jobname"),
        planification: c.taches.texte(l, "schedule"),
        appelleUneFonction: l.appelle_une_fonction === true,
      })),
      passages: passages.map((l) => ({
        nom: c.passages.texte(l, "jobname"),
        statut: c.passages.texte(l, "status") as S["passages"][number]["statut"],
        debutLe: c.passages.instant(l, "start_time"),
      })),
      receptionsMeteo: receptionsMeteo.map((l) => ({
        origine: c.receptionsMeteo.texte(l, "origine") as S["receptionsMeteo"][number]["origine"],
        statut: c.receptionsMeteo.texte(l, "statut") as S["receptionsMeteo"][number]["statut"],
        demandeeLe: c.receptionsMeteo.instant(l, "demandee_le"),
      })),
      tailleBaseOctets: c.taille.nombre(taille ?? {}, "octets"),
    },
  };
}

/** Les codes d'un échec de TLS (Node) : certificat non reconnu, nom d'hôte absent du certificat, poignée de main refusée. */
const TLS = /CERT|SIGNATURE|ISSUER|ALTNAME|^ERR_TLS_|^ERR_SSL_|SELF_SIGNED/;

/** Les codes d'erreur réseau du client : la base n'a pas pu être jointe. */
const INJOIGNABLE = /^(E[A-Z]+|CONNECT_TIMEOUT|CONNECTION_.*)$/;

/**
 * Le message d'un échec, gardé dans la base du cockpit : une phrase fixe, le code et la requête en cause, jamais le
 * texte du pilote (il peut nommer l'hôte, le rôle ou une valeur).
 */
export function messageDEchec(erreur: unknown): string {
  // Déjà une phrase du cockpit (adresse sans TLS, certificat racine illisible) : gardée telle quelle.
  if (erreur instanceof ErreurAffichable) return erreur.message;
  if (erreur instanceof ValeurVide) {
    return `La base de l’app a rendu une valeur vide (requête ${erreur.requete}, colonne ${erreur.colonne}).`;
  }
  const code = estObjet(erreur) && typeof erreur.code === "string" ? erreur.code : null;
  const requete = estObjet(erreur) && typeof erreur.requete === "string" && erreur.requete in REQUETES ? erreur.requete : null;
  const precisions = [code, requete ? `requête ${requete}` : null].filter(Boolean).join(", ");
  if (code === "SSL_NOT_SUPPORTED") return `La base de l’app n’accepte pas TLS (${code}) : la connexion en clair est refusée.`;
  if (code && TLS.test(code)) return `La base de l’app a refusé la connexion TLS (${code}).`;
  if (code === "28P01" || code === "28000") return `La base de l’app a refusé la connexion (${code}).`;
  if (code && (INJOIGNABLE.test(code) || code.startsWith("08"))) return `La base de l’app est injoignable (${code}).`;
  if (code === "42501") return `La base de l’app a refusé une lecture (${precisions}).`;
  return precisions ? `La base de l’app a renvoyé une erreur (${precisions}).` : "La base de l’app a renvoyé une erreur.";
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
      // La connexion se crée dans le try : une adresse illisible donne aussi le message fixe, jamais l'adresse.
      let c: Connexion | null = null;
      try {
        c = connexion();
        return await c.transaction("lecture", (requeteur) => lireLignesApp(requeteur, maintenant()));
      } catch (erreur) {
        throw new ErreurAffichable(messageDEchec(erreur));
      } finally {
        await c?.fermer().catch(() => {});
      }
    },
  };
}
