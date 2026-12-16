// Couche service : les règles de la santé technique (lot 5) et la vue que lit l'écran. Fonctions pures : le moment du
// relevé arrive en paramètre, les lignes de l'app aussi.

import type {
  DepotReleves,
  ErreursDuJour,
  OrigineDErreur,
  PlateformeDErreur,
  ReceptionsDuJour,
  SanteEnregistree,
  StatutDeReceptionTerminee,
  TacheEnregistree,
} from "@/data/depot-releves";
import type { LignesSante } from "@/data/sources/app";

export type { OrigineDErreur, PlateformeDErreur };

const JOUR = 86_400_000;
/** La fenêtre de la santé technique, en jours avant le relevé. */
const FENETRE_JOURS = 30;
/**
 * Les jours d'erreurs recopiés à chaque relevé : J−14 à J−1. Le jour du relevé n'est pas complet, et la purge de l'app
 * (15 jours, chaque nuit) a déjà entamé J−15.
 */
const ERREURS_RECOPIEES_JOURS = 14;
/** Les jours de réceptions recopiés : J−29 à J−1 (la purge horaire de l'app a déjà entamé J−30). */
const RECEPTIONS_RECOPIEES_JOURS = 29;
/** Les erreurs comptées : celles de la production seulement (`<version>+<environnement>`). */
const ENVIRONNEMENT_COMPTE = "production";

export const ORIGINES_D_ERREUR: readonly OrigineDErreur[] = ["rendu", "requete", "mutation", "promesse", "exception"];
export const PLATEFORMES: readonly PlateformeDErreur[] = ["ios", "android", "web"];

/** Un motif d'échec de réception de la météo. */
export type MotifDEchecMeteo = Exclude<StatutDeReceptionTerminee, "reussie">;
export const MOTIFS_D_ECHEC_METEO: readonly MotifDEchecMeteo[] = ["delai", "erreur", "abandonnee", "quota", "cle_refusee"];

/** L'ordre fixe des tâches connues ; une tâche inconnue vient après, par nom. */
const ORDRE_DES_TACHES = [
  "reception-meteo",
  "calcul-conseils",
  "envoi-rappels",
  "veille-reception",
  "purge-cache",
  "purge-envois",
  "purge-erreurs",
  "nettoyage-journal",
  "rotation-journaux",
];

const enParis = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", ...options });
const FORMAT_JOUR = enParis({ year: "numeric", month: "2-digit", day: "2-digit" });
const FORMAT_MOMENT = enParis({
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** Le jour de Paris (AAAA-MM-JJ) d'un instant ISO 8601. */
export function jourDeParis(instant: string): string {
  return FORMAT_JOUR.format(new Date(instant));
}

/** Un instant ISO 8601, à l'heure de Paris, au format des relevés (AAAA-MM-JJTHH:MM:SS). */
export function momentDeParis(instant: string): string {
  return FORMAT_MOMENT.format(new Date(instant)).replace(" ", "T");
}

/** Le jour (AAAA-MM-JJ) à `decalage` jours de `jour`. */
function decaler(jour: string, decalage: number): string {
  const [a, m, j] = jour.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j + decalage)).toISOString().slice(0, 10);
}

/** Les `n` jours qui précèdent `jour`, du plus ancien à la veille. */
const joursAvant = (jour: string, n: number) => Array.from({ length: n }, (_, i) => decaler(jour, i - n));

/** Le rythme d'une tâche, lu dans son expression cron « minute heure * * * ». */
export type Rythme = { type: "par_heure" } | { type: "par_jour"; fois: number } | { type: "autre"; expression: string };

export function rythme(planification: string): Rythme {
  const champs = planification.trim().split(/\s+/);
  const [minute, heure, ...reste] = champs;
  if (champs.length !== 5 || !/^\d+$/.test(minute) || reste.some((c) => c !== "*")) {
    return { type: "autre", expression: planification };
  }
  if (heure === "*") return { type: "par_heure" };
  if (/^\d+(,\d+)*$/.test(heure)) return { type: "par_jour", fois: heure.split(",").length };
  return { type: "autre", expression: planification };
}

/** Compte des lignes par clé (le texte de la clé), en gardant un exemplaire de chaque clé. */
function compter<T>(lignes: T[], cle: (l: T) => string): { exemple: T; nombre: number }[] {
  const comptes = new Map<string, { exemple: T; nombre: number }>();
  for (const l of lignes) {
    const k = cle(l);
    const c = comptes.get(k);
    if (c) c.nombre++;
    else comptes.set(k, { exemple: l, nombre: 1 });
  }
  return [...comptes.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, c]) => c);
}

/** La santé technique au moment `faitLe` (AAAA-MM-JJTHH:MM:SS, heure de Paris). */
export function calculerSante(l: LignesSante, faitLe: string): SanteEnregistree {
  const aujourdhui = faitLe.slice(0, 10);
  const fin = Date.parse(faitLe);
  const dansLaFenetre = (instant: string) => {
    const t = Date.parse(instant);
    return t <= fin && t >= fin - FENETRE_JOURS * JOUR;
  };

  const joursDErreurs = new Set(joursAvant(aujourdhui, ERREURS_RECOPIEES_JOURS));
  // Une erreur sans version n'a pas d'environnement connu : elle n'est pas comptée.
  const erreurs = l.erreurs
    .map((e) => {
      const [version, environnement] = (e.versionApp ?? "").split("+");
      return { jour: jourDeParis(e.recuLe), version, environnement, plateforme: e.plateforme, origine: e.origine };
    })
    .filter((e) => e.environnement === ENVIRONNEMENT_COMPTE && joursDErreurs.has(e.jour));
  const erreursParJour: ErreursDuJour[] = compter(erreurs, (e) =>
    [e.jour, e.version, e.plateforme, e.origine].join(" "),
  ).map(({ exemple: { jour, version, plateforme, origine }, nombre }) => ({ jour, version, plateforme, origine, nombre }));

  const joursDeReceptions = new Set(joursAvant(aujourdhui, RECEPTIONS_RECOPIEES_JOURS));
  const terminees = l.receptionsMeteo.filter((r) => r.statut !== "en_cours");
  const receptionsParJour: ReceptionsDuJour[] = compter(
    terminees.map((r) => ({ jour: jourDeParis(r.demandeeLe), statut: r.statut as StatutDeReceptionTerminee })),
    (r) => `${r.jour} ${r.statut}`,
  )
    .filter(({ exemple }) => joursDeReceptions.has(exemple.jour))
    .map(({ exemple, nombre }) => ({ ...exemple, nombre }));

  const echecsMeteo = terminees
    .filter((r) => r.statut !== "reussie" && dansLaFenetre(r.demandeeLe))
    .sort((a, b) => Date.parse(a.demandeeLe) - Date.parse(b.demandeeLe));
  const dernierEchec = echecsMeteo.at(-1);

  const taches: TacheEnregistree[] = l.taches.map((t) => {
    const passages = l.passages
      .filter((p) => p.nom === t.nom && (p.statut === "succeeded" || p.statut === "failed") && dansLaFenetre(p.debutLe))
      .sort((a, b) => Date.parse(a.debutLe) - Date.parse(b.debutLe));
    const echecs = passages.filter((p) => p.statut === "failed");
    const dernier = passages.at(-1);
    const dernierEchecDeLaTache = echecs.at(-1);
    return {
      nom: t.nom,
      planification: t.planification,
      appelleUneFonction: t.appelleUneFonction,
      passages: passages.length,
      echecs: echecs.length,
      dernierPassage: dernier ? momentDeParis(dernier.debutLe) : null,
      dernierPassageEchoue: dernier?.statut === "failed",
      dernierEchec: dernierEchecDeLaTache ? momentDeParis(dernierEchecDeLaTache.debutLe) : null,
    };
  });

  return {
    tailleBaseOctets: l.tailleBaseOctets,
    dernierEchecMeteo: dernierEchec
      ? { le: momentDeParis(dernierEchec.demandeeLe), statut: dernierEchec.statut as StatutDeReceptionTerminee }
      : null,
    erreursParJour,
    receptionsParJour,
    taches,
  };
}

/** Une tâche telle que l'écran la montre. Moments à l'heure de Paris. */
export type TacheVue = {
  nom: string;
  rythme: Rythme;
  appelleUneFonction: boolean;
  /** Son dernier passage a échoué. */
  enEchec: boolean;
  dernierPassage: string | null;
  dernierEchec: string | null;
  /** Les échecs des 30 jours avant le relevé. */
  echecs: number;
};

/** La santé technique, prête pour l'écran : les 30 jours avant le relevé qui l'a lue. */
export type VueSante = {
  faitLe: string;
  erreurs: {
    total: number;
    hier: { jour: string; nombre: number };
    /** Les 30 jours, du plus ancien à la veille du relevé. */
    parJour: { jour: string; parPlateforme: Record<PlateformeDErreur, number> }[];
    parPlateforme: Record<PlateformeDErreur, number>;
    /** Par numéro de version croissant ; chacune répartie par plateforme (lot 11). */
    parVersion: { version: string; nombre: number; parPlateforme: Record<PlateformeDErreur, number> }[];
    /** Dans l'ordre fixe des origines ; chacune répartie par plateforme (lot 11). */
    parOrigine: { origine: OrigineDErreur; nombre: number; parPlateforme: Record<PlateformeDErreur, number> }[];
  };
  taches: { liste: TacheVue[]; enEchec: number; total: number; echecs: number; passages: number };
  meteo: {
    tentatives: number;
    echecs: number;
    parJour: { jour: string; echecs: number }[];
    /** Dans l'ordre fixe des motifs. */
    parMotif: { motif: MotifDEchecMeteo; nombre: number }[];
    dernierEchec: { le: string; motif: MotifDEchecMeteo } | null;
  };
  base: { tailleOctets: number; limiteOctets: number; part: number };
};

export type ServiceSante = { lire(): Promise<VueSante | null> };

/** Les lignes de chaque jour, prises dans le dernier relevé qui a recopié ce jour. */
function dernierParJour<T extends { jour: string; releve: { id: number; faitLe: string } }>(lignes: T[]): T[] {
  const dernier = new Map<string, { id: number; faitLe: string }>();
  for (const l of lignes) {
    const r = dernier.get(l.jour);
    if (!r || l.releve.faitLe > r.faitLe || (l.releve.faitLe === r.faitLe && l.releve.id > r.id)) {
      dernier.set(l.jour, l.releve);
    }
  }
  return lignes.filter((l) => dernier.get(l.jour)?.id === l.releve.id);
}

/** Compare deux numéros de version (« 1.9.2 » avant « 1.10.0 »). */
function comparerVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0 && !Number.isNaN(d)) return d;
  }
  return a.localeCompare(b);
}

const rangDeTache = (nom: string) => {
  const rang = ORDRE_DES_TACHES.indexOf(nom);
  return rang === -1 ? ORDRE_DES_TACHES.length : rang;
};

const parPlateformeVide = (): Record<PlateformeDErreur, number> => ({ ios: 0, android: 0, web: 0 });

export function creerServiceSante(depot: DepotReleves, reglages: { limiteBaseOctets: number }): ServiceSante {
  return {
    async lire() {
      const derniere = await depot.derniereSante();
      if (!derniere) return null;
      const { releve, sante } = derniere;
      const jours = joursAvant(releve.faitLe.slice(0, 10), FENETRE_JOURS);
      const historique = await depot.historiqueSante(jours[0]);
      const dansLesJours = new Set(jours);
      const erreurs = dernierParJour(historique.erreurs).filter((e) => dansLesJours.has(e.jour));
      const receptions = dernierParJour(historique.receptions).filter((r) => dansLesJours.has(r.jour));

      const parPlateforme = parPlateformeVide();
      const parJour = new Map(jours.map((j) => [j, parPlateformeVide()]));
      const parVersion = new Map<string, Record<PlateformeDErreur, number>>();
      const parOrigine = new Map<OrigineDErreur, Record<PlateformeDErreur, number>>();
      const ajouter = <K>(comptes: Map<K, Record<PlateformeDErreur, number>>, cle: K, e: (typeof erreurs)[number]) => {
        const c = comptes.get(cle) ?? parPlateformeVide();
        c[e.plateforme] += e.nombre;
        comptes.set(cle, c);
      };
      for (const e of erreurs) {
        parPlateforme[e.plateforme] += e.nombre;
        const jour = parJour.get(e.jour);
        if (jour) jour[e.plateforme] += e.nombre;
        ajouter(parVersion, e.version, e);
        ajouter(parOrigine, e.origine, e);
      }
      const total = erreurs.reduce((s, e) => s + e.nombre, 0);
      const veille = jours[jours.length - 1];
      const deLaVeille = parJour.get(veille) ?? parPlateformeVide();

      const liste: TacheVue[] = [...sante.taches]
        .sort((a, b) => rangDeTache(a.nom) - rangDeTache(b.nom) || a.nom.localeCompare(b.nom))
        .map((t) => ({
          nom: t.nom,
          rythme: rythme(t.planification),
          appelleUneFonction: t.appelleUneFonction,
          enEchec: t.dernierPassageEchoue,
          dernierPassage: t.dernierPassage,
          dernierEchec: t.dernierEchec,
          echecs: t.echecs,
        }));

      const echecsParJour = new Map(jours.map((j) => [j, 0]));
      const parMotif = new Map<MotifDEchecMeteo, number>();
      let tentatives = 0;
      for (const r of receptions) {
        tentatives += r.nombre;
        if (r.statut === "reussie") continue;
        echecsParJour.set(r.jour, (echecsParJour.get(r.jour) ?? 0) + r.nombre);
        parMotif.set(r.statut, (parMotif.get(r.statut) ?? 0) + r.nombre);
      }
      const dernierEchec = sante.dernierEchecMeteo;

      return {
        faitLe: releve.faitLe,
        erreurs: {
          total,
          hier: { jour: veille, nombre: deLaVeille.ios + deLaVeille.android + deLaVeille.web },
          parJour: jours.map((jour) => ({ jour, parPlateforme: parJour.get(jour) ?? parPlateformeVide() })),
          parPlateforme,
          parVersion: [...parVersion.entries()]
            .sort(([a], [b]) => comparerVersions(a, b))
            .map(([version, p]) => ({ version, nombre: p.ios + p.android + p.web, parPlateforme: p })),
          parOrigine: ORIGINES_D_ERREUR.map((origine) => {
            const p = parOrigine.get(origine) ?? parPlateformeVide();
            return { origine, nombre: p.ios + p.android + p.web, parPlateforme: p };
          }),
        },
        taches: {
          liste,
          enEchec: liste.filter((t) => t.enEchec).length,
          total: liste.length,
          echecs: sante.taches.reduce((s, t) => s + t.echecs, 0),
          passages: sante.taches.reduce((s, t) => s + t.passages, 0),
        },
        meteo: {
          tentatives,
          echecs: [...parMotif.values()].reduce((s, n) => s + n, 0),
          parJour: jours.map((jour) => ({ jour, echecs: echecsParJour.get(jour) ?? 0 })),
          parMotif: MOTIFS_D_ECHEC_METEO.map((motif) => ({ motif, nombre: parMotif.get(motif) ?? 0 })),
          dernierEchec:
            dernierEchec && dernierEchec.statut !== "reussie" ? { le: dernierEchec.le, motif: dernierEchec.statut } : null,
        },
        base: {
          tailleOctets: sante.tailleBaseOctets,
          limiteOctets: reglages.limiteBaseOctets,
          part: sante.tailleBaseOctets / reglages.limiteBaseOctets,
        },
      };
    },
  };
}
