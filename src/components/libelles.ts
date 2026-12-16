// Présentation : les mots de l'écran pour les codes que rendent les services.

import type { MotifDEcart, NiveauDeConfort, SorteDeManque } from "@/services/monetisation";
import type { NomDeSource } from "@/services/etat-des-sources";
import type { MotifDEchecMeteo, OrigineDErreur, PlateformeDErreur, Rythme } from "@/services/sante";

export const SORTES_DE_MANQUE: Record<SorteDeManque, string> = {
  grammage: "Grammage",
  liner: "Liner",
  impermeable: "Imperméable",
  couvre_cou: "Couvre-cou",
};

/** Le motif d'un écart et sa couleur : l'échelle d'état avec son sens (« autre » n'est pas un état : brume). */
export const MOTIFS_D_ECART: Record<MotifDEcart, { libelle: string; couleur: string }> = {
  trop_chaud: { libelle: "Trop chaud", couleur: "var(--trop-chaud)" },
  trop_froid: { libelle: "Trop froid", couleur: "var(--froid)" },
  autre: { libelle: "Autre", couleur: "var(--brume)" },
};

/** Le niveau de confort et son cran de l'échelle d'état. */
export const NIVEAUX_DE_CONFORT: Record<NiveauDeConfort, { libelle: string; couleur: string }> = {
  trop_chaud: { libelle: "Trop chaud", couleur: "var(--trop-chaud)" },
  bien_chaud: { libelle: "Bien chaud", couleur: "var(--bien-chaud)" },
  adapte: { libelle: "Adapté", couleur: "var(--adapte)" },
  tiede: { libelle: "Tiède", couleur: "var(--tiede)" },
  froid: { libelle: "Froid", couleur: "var(--froid)" },
};

/** Les marques de l'app (`couverture_marque`), et les deux regroupements de la vue. */
const MARQUES: Record<string, string> = {
  br: "BR",
  bucas: "Bucas",
  equitheme: "Équithème",
  eskadron: "Eskadron",
  felix_buhler: "Felix Bühler",
  fouganza: "Fouganza",
  harrys_horse: "Harry's Horse",
  hkm: "HKM",
  horseware: "Horseware",
  horze: "Horze",
  kentucky: "Kentucky",
  kingsland: "Kingsland",
  norton: "Norton",
  premier_equine: "Premier Equine",
  qhp: "QHP",
  tattini: "Tattini",
  thermo_master: "Thermo Master",
  waldhausen: "Waldhausen",
  weatherbeeta: "WeatherBeeta",
  autre: "Autre",
  autres: "Autres marques",
  non_renseignee: "Non renseignée",
};

export const nomDeMarque = (code: string) => MARQUES[code] ?? code;

/** « 150 g », ou « Polaire ». */
export const nomDeGrammage = (grammage: number | "polaire") => (grammage === "polaire" ? "Polaire" : `${grammage} g`);

/** Les sources du relevé, sujets d'une phrase (« La base de l’app n’a pas répondu. »). */
export const SOURCES: Record<NomDeSource, string> = {
  app: "La base de l’app",
  sauvegarde: "La sauvegarde",
};

/** Les plateformes d'une erreur. */
export const PLATEFORMES: Record<PlateformeDErreur, string> = { ios: "iOS", android: "Android", web: "Web" };

/** Les origines d'une erreur : où elle est survenue dans l'app. */
export const ORIGINES_D_ERREUR: Record<OrigineDErreur, string> = {
  rendu: "Rendu",
  requete: "Requête",
  mutation: "Mutation",
  promesse: "Promesse",
  exception: "Exception",
};

/** Le motif d'un échec de réception de la météo : court sous une barre, long dans une phrase. */
export const MOTIFS_D_ECHEC_METEO: Record<MotifDEchecMeteo, { court: string; long: string }> = {
  delai: { court: "Délai", long: "délai dépassé" },
  erreur: { court: "Erreur", long: "erreur du fournisseur" },
  abandonnee: { court: "Abandon", long: "tentative abandonnée" },
  quota: { court: "Quota", long: "quota atteint" },
  cle_refusee: { court: "Clé refusée", long: "clé refusée" },
};

/** Les travaux planifiés de la base de l'app, nommés en clair ; un travail inconnu garde son nom technique. */
const TACHES: Record<string, string> = {
  "meteo-receptions": "Réception de la météo",
  "recommandations-passes": "Recalcul des conseils",
  "notifications-passes": "Envoi des notifications",
  "alerte-controle": "Contrôle de la réception",
  "meteo-purge": "Purge du cache météo",
  "notifications-purge": "Purge des notifications",
  "erreurs-purge": "Purge des erreurs",
  "alerte-purge-journal": "Purge du journal des tâches",
  "auth-audit-purge": "Purge du journal de connexion",
};

export const nomDeTache = (nom: string) => TACHES[nom] ?? nom;

/** « 8 fois par jour », « chaque jour », « toutes les heures », ou l'expression cron telle quelle. */
export function nomDuRythme(rythme: Rythme): string {
  if (rythme.type === "par_heure") return "toutes les heures";
  if (rythme.type === "autre") return rythme.expression;
  return rythme.fois === 1 ? "chaque jour" : `${rythme.fois} fois par jour`;
}

/** Le titre de l'onglet : il nomme la démonstration (lot 10). */
export function titreDeLOnglet(demonstration: boolean): string {
  return demonstration ? "Cockpit · démonstration · Couvrir or not" : "Cockpit · Couvrir or not";
}
