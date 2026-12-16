// Présentation : les mots de l'écran pour les codes que rendent les services.

import type { SorteDeManque } from "@/services/monetisation";

export const SORTES_DE_MANQUE: Record<SorteDeManque, string> = {
  grammage: "Grammage",
  liner: "Liner",
  impermeable: "Imperméable",
  couvre_cou: "Couvre-cou",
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
