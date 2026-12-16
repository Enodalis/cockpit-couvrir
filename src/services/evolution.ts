// Couche service : l'évolution des chiffres sur 7, 30 ou 90 jours (lot 4). Fonctions pures : le dépôt est injecté, la
// période arrive en paramètre. Un jour compte une fois, avec son dernier relevé ; l'historique commence au tout
// premier relevé ; la période finit le jour du dernier relevé. La période ne change ni la valeur d'un chiffre ni la
// fenêtre d'un chiffre « sur 30 jours » : elle règle seulement son évolution.

import type { AudienceEnregistree, ComptesDeMonetisation, DepotReleves, ReleveResume } from "@/data/depot-releves";

/** Les chiffres qui ont une évolution : les cartes de chiffre des blocs Audience et Monétisation. */
export const CHIFFRES_SUIVIS = [
  "utilisateurs",
  "utilisateursActifs",
  "chevaux",
  "notificationsActivees",
  "notificationsEnvoyees",
  "chevauxAvecManque",
  "chevauxAvecManqueAujourdhui",
  "useesSansRemplacante",
  "couverturesAjoutees",
  "auPre",
  "tondus",
] as const;
export type CleDeChiffre = (typeof CHIFFRES_SUIVIS)[number];

export const PERIODES = [7, 30, 90] as const;
export type Periode = (typeof PERIODES)[number];
export const PERIODE_PAR_DEFAUT: Periode = 30;

/** Ce que mesure un chiffre : un compte, une part (entre 0 et 1) ou un rapport (« par utilisateur »). */
export type Nature = "compte" | "part" | "rapport";

/** Un jour de l'évolution : la valeur de son dernier relevé, ou null si ce jour n'a pas de relevé. */
export type PointDEvolution = { jour: string; valeur: number | null };

export type Evolution = {
  nature: Nature;
  /** Les jours de la période depuis le début de l'historique, du plus ancien au jour du dernier relevé. */
  points: PointDEvolution[];
  /** Dernier point connu moins le premier, sur les valeurs exactes ; null avec moins de deux points connus. */
  variation: number | null;
};

/** Une option du choix de période : ses dates, et le jour où commence l'historique s'il commence après elle. */
export type OptionDePeriode = { periode: Periode; du: string; au: string; historiqueCommenceLe: string | null };

export type VueEvolution = {
  periode: Periode;
  /** Le premier jour de l'historique, s'il commence après le début de la période choisie. */
  depuis: string | null;
  options: OptionDePeriode[];
  chiffres: Record<CleDeChiffre, Evolution>;
  /**
   * Les comptes créés pendant la période choisie (lot 11), comptés au dernier relevé sur la date de création des
   * comptes : ils ne dépendent pas de la longueur de l'historique. Null tant que le dernier relevé ne les a pas comptés
   * (relevé d'avant le lot 11).
   */
  nouveauxUtilisateurs: number | null;
};

const NATURES: Record<CleDeChiffre, Nature> = {
  utilisateurs: "compte",
  utilisateursActifs: "compte",
  chevaux: "compte",
  notificationsActivees: "part",
  notificationsEnvoyees: "rapport",
  chevauxAvecManque: "compte",
  chevauxAvecManqueAujourdhui: "compte",
  useesSansRemplacante: "compte",
  couverturesAjoutees: "compte",
  auPre: "part",
  tondus: "part",
};

/** La période demandée (dans l'adresse) : 7, 30 ou 90 jours ; toute autre valeur vaut 30 jours. */
export function lirePeriode(brut: unknown): Periode {
  const periode = PERIODES.find((p) => String(p) === brut);
  return periode ?? PERIODE_PAR_DEFAUT;
}

const rapport = (a: number, b: number) => (b === 0 ? 0 : a / b);

/**
 * Les chiffres d'un relevé, calculés comme sur leur carte (services audience et monétisation) : les parts sur les
 * utilisateurs ou les chevaux, les notifications envoyées par utilisateur qui les a activées.
 */
function chiffresDuReleve(a: AudienceEnregistree, m: ComptesDeMonetisation | null): Record<CleDeChiffre, number | null> {
  return {
    utilisateurs: a.utilisateurs,
    utilisateursActifs: a.utilisateursActifs,
    chevaux: a.chevaux,
    notificationsActivees: rapport(a.utilisateursNotifsActives, a.utilisateurs),
    notificationsEnvoyees: rapport(a.notificationsEnvoyees, a.utilisateursNotifsActives),
    chevauxAvecManque: m ? m.chevauxAvecManquePeriode : null,
    chevauxAvecManqueAujourdhui: m ? m.chevauxAvecManqueActuel : null,
    useesSansRemplacante: m ? m.useesSansRemplacante : null,
    couverturesAjoutees: m ? m.couverturesAjoutees : null,
    auPre: m ? rapport(m.chevauxAuPre, a.chevaux) : null,
    tondus: m ? rapport(m.chevauxTondus, a.chevaux) : null,
  };
}

/** Le jour (AAAA-MM-JJ) d'un relevé : son moment est écrit à l'heure de Paris. */
const jourDe = (faitLe: string) => faitLe.slice(0, 10);

/** Le jour à `decalage` jours de `jour`. */
function decaler(jour: string, decalage: number): string {
  return new Date(Date.parse(`${jour}T00:00:00Z`) + decalage * 86_400_000).toISOString().slice(0, 10);
}

/** Les jours de `du` à `au` compris. */
function joursEntre(du: string, au: string): string[] {
  const jours: string[] = [];
  for (let jour = du; jour <= au; jour = decaler(jour, 1)) jours.push(jour);
  return jours;
}

/** Le dernier relevé de chaque jour : le plus tardif, et à moment égal le dernier écrit. */
function unParJour(releves: ReleveResume[]): Map<string, ReleveResume> {
  const parJour = new Map<string, ReleveResume>();
  for (const r of releves) {
    const jour = jourDe(r.releve.faitLe);
    const garde = parJour.get(jour);
    const plusRecent =
      !garde ||
      r.releve.faitLe > garde.releve.faitLe ||
      (r.releve.faitLe === garde.releve.faitLe && r.releve.id > garde.releve.id);
    if (plusRecent) parJour.set(jour, r);
  }
  return parJour;
}

/** L'évolution d'un chiffre sur ses points : dernier point connu moins le premier. */
function evolution(nature: Nature, points: PointDEvolution[]): Evolution {
  const connus = points.filter((p) => p.valeur !== null).map((p) => p.valeur as number);
  return { nature, points, variation: connus.length < 2 ? null : connus[connus.length - 1] - connus[0] };
}

export type ServiceEvolution = { lire(periodeDemandee?: unknown): Promise<VueEvolution | null> };

export function creerServiceEvolution(depot: DepotReleves): ServiceEvolution {
  return {
    async lire(periodeDemandee) {
      const periode = lirePeriode(periodeDemandee);
      const [dernier, premier] = await Promise.all([depot.dernier(), depot.premierReleve()]);
      if (!dernier || !premier) return null;

      const fin = jourDe(dernier.releve.faitLe);
      const debutHistorique = jourDe(premier.faitLe);
      const options = PERIODES.map((p) => {
        const du = decaler(fin, 1 - p);
        return { periode: p, du, au: fin, historiqueCommenceLe: debutHistorique > du ? debutHistorique : null };
      });
      const choisie = options.find((o) => o.periode === periode) as OptionDePeriode;
      const debut = choisie.historiqueCommenceLe ?? choisie.du;

      const parJour = unParJour(await depot.historique(debut));
      const jours = joursEntre(debut, fin);
      const valeurs = jours.map((jour) => {
        const r = parJour.get(jour);
        return r ? chiffresDuReleve(r.audience, r.monetisation) : null;
      });
      const chiffres = Object.fromEntries(
        CHIFFRES_SUIVIS.map((cle) => [
          cle,
          evolution(
            NATURES[cle],
            jours.map((jour, i) => ({ jour, valeur: valeurs[i]?.[cle] ?? null })),
          ),
        ]),
      ) as Record<CleDeChiffre, Evolution>;

      // La seule valeur que règle la période (design system, « Chiffre · valeur de la période »).
      const nouveauxUtilisateurs =
        dernier.inscriptions.length === 0
          ? null
          : dernier.inscriptions.filter((i) => i.jour >= choisie.du && i.jour <= fin).reduce((s, i) => s + i.nombre, 0);

      return { periode, depuis: choisie.historiqueCommenceLe, options, chiffres, nouveauxUtilisateurs };
    },
  };
}
