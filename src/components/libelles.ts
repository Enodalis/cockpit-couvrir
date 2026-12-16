// Présentation : les mots de l'écran pour les codes que rendent les services.

import type { MotifDEcart, NiveauDeConfort, SorteDeManque } from "@/services/monetisation";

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
