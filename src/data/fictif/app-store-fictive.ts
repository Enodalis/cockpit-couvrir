// Couche données : le jeu fictif de l'App Store (lot 7), de la forme des rapports d'analyse d'Apple. Il n'est dérivé
// d'aucune donnée réelle : chaque jour, les installations suivent les comptes créés ce jour-là dans le jeu fictif de
// l'app (environ deux installations par compte), et les vues de la fiche suivent les installations (environ trois vues
// par installation venue de la fiche). Une app en lancement : rien avant son premier compte.
//
// Chaque jour se tire de son propre flux de hasard, dérivé de la graine, du store et du jour, jamais du moment du
// relevé : deux relevés voient le même passé, et un autre store fictif (Google Play, lot 8) ne change aucun chiffre de
// l'App Store. Comme Apple, le jeu publie un jour à l'avant-veille du relevé, et quelques jours de plantages
// seulement, chacun d'au moins cinq (le seuil d'Apple).

import type { LignesApp, SourceApp } from "../sources/app";
import type { LignesAppStore, SourceAppStore } from "../sources/app-store";

const JOUR = 86_400_000;
/** Le sel du flux de hasard de l'App Store : Google Play aura le sien. */
const SEL_APP_STORE = 0x41505053;
/** Apple publie un jour à J+2. */
const DELAI_DE_PUBLICATION_JOURS = 2;
/** La part des jours où Apple publie des plantages (au moins 5 utilisateurs concernés). */
const PART_DES_JOURS_DE_PLANTAGES = 0.07;

/** Générateur pseudo-aléatoire mulberry32 : la même graine rend toujours la même suite. */
function generateur(graine: number): () => number {
  let etat = graine >>> 0;
  return () => {
    etat = (etat + 0x6d2b79f5) | 0;
    let t = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const FORMAT_JOUR = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
/** Le jour de Paris (AAAA-MM-JJ) d'un instant. */
const jourDeParis = (instant: string) => FORMAT_JOUR.format(new Date(instant));
const decaler = (jour: string, jours: number) => new Date(Date.parse(`${jour}T00:00:00Z`) + jours * JOUR).toISOString().slice(0, 10);
const numeroDuJour = (jour: string) => Math.round(Date.parse(`${jour}T00:00:00Z`) / JOUR);

/** Les rapports d'un monde fictif de l'app, jusqu'au jour publié `dernierJour`, à partir de `depuis`. */
function rapports(graine: number, lignes: LignesApp, dernierJour: string, depuis: string): LignesAppStore {
  const comptesParJour = new Map<string, number>();
  for (const c of lignes.comptes) {
    const jour = jourDeParis(c.creeLe);
    comptesParJour.set(jour, (comptesParJour.get(jour) ?? 0) + 1);
  }
  const resultat: LignesAppStore = { decouverte: [], telechargements: [], plantages: [] };
  const premier = [...comptesParJour.keys()].sort()[0];
  if (!premier) return resultat;
  for (let jour = premier > depuis ? premier : depuis; jour <= dernierJour; jour = decaler(jour, 1)) {
    const hasard = generateur(Math.imul(graine, 1_000_003) ^ SEL_APP_STORE ^ Math.imul(numeroDuJour(jour), 7919));
    const comptes = comptesParJour.get(jour) ?? 0;
    const installations = Math.max(Math.ceil(comptes * 1.6), Math.round(comptes / 0.47 + (hasard() - 0.4) * 3));
    const depuisLaFiche = Math.round(installations * (0.75 + hasard() * 0.15));
    const vues = Math.round(depuisLaFiche / 0.3 + 2 + hasard() * 5);
    resultat.decouverte.push(
      { date: jour, evenement: "Page view", typeDePage: "Product page", comptes: vues + Math.round(vues * 0.2), comptesUniques: vues },
      { date: jour, evenement: "Impression", typeDePage: "Search", comptes: vues * 6, comptesUniques: vues * 5 },
    );
    resultat.telechargements.push({ date: jour, typeDeTelechargement: "First-time download", typeDePage: "Product page", comptes: depuisLaFiche });
    if (installations > depuisLaFiche) {
      resultat.telechargements.push({ date: jour, typeDeTelechargement: "First-time download", typeDePage: "Search", comptes: installations - depuisLaFiche });
    }
    if (hasard() < 0.3) resultat.telechargements.push({ date: jour, typeDeTelechargement: "Redownload", typeDePage: "Product page", comptes: 1 });
    if (hasard() < PART_DES_JOURS_DE_PLANTAGES) {
      resultat.plantages.push({ date: jour, version: jour < "2026-11-20" ? "1.4.2" : "1.5.1", plantages: 5 + Math.floor(hasard() * 3) });
    }
  }
  return resultat;
}

/**
 * L'App Store fictif, adossé au jeu fictif de l'app (ses comptes), qui sait aussi dire les rapports tels qu'ils étaient
 * publiés à un moment passé (l'historique fictif).
 */
export function creerSourceAppStoreFictive(options: {
  graine: number;
  app: Pick<SourceApp, "lire"> & { aLaDate(moment: string): SourceApp };
  maintenant: () => string;
}): SourceAppStore & { aLaDate(moment: string): SourceAppStore } {
  const publieAu = (moment: string) => decaler(moment.slice(0, 10), -DELAI_DE_PUBLICATION_JOURS);
  return {
    nom: "app_store",
    async lire(depuis) {
      return rapports(options.graine, await options.app.lire(), publieAu(options.maintenant()), depuis);
    },
    aLaDate(moment) {
      return {
        nom: "app_store",
        lire: async (depuis) => rapports(options.graine, await options.app.aLaDate(moment).lire(), publieAu(moment), depuis),
      };
    },
  };
}
