// Un petit jeu de lignes de l'app, écrit à la main, fictif : chaque règle de l'audience s'y lit d'un coup d'œil.
import type { LignesApp } from "@/data/sources/app";

/** Le moment du relevé des tests : le 15 décembre 2026 à 06:00 (heure locale). */
export const MAINTENANT = "2026-12-15T06:00:00";

/** Une date à `jours` jours avant le relevé, au format des colonnes de l'app (instant UTC). */
export function ilYA(jours: number): string {
  return new Date(Date.parse(MAINTENANT) - jours * 86_400_000).toISOString();
}

/** Des lignes vides, à compléter par test. */
export function lignesVides(): LignesApp {
  return { comptes: [], chevaux: [], jetons: [], envois: [], evaluations: [], ecarts: [], changementsPorte: [] };
}

export function compte(id: string, joursDepuisCreation = 100) {
  return { id, creeLe: ilYA(joursDepuisCreation) };
}
