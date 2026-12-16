// Couche données : le jeu fictif de la base de l'app. Généré à partir d'une graine fixe, donc reproductible, et de
// même forme que les vraies lignes. Il n'est dérivé d'aucune donnée réelle : ses proportions sont inventées.

import type { LignesApp, SourceApp } from "../sources/app";

const JOUR = 86_400_000;
const NOMBRE_DE_COMPTES = 248;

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

export function creerSourceAppFictive(options: { graine: number; maintenant: () => string }): SourceApp {
  return {
    nom: "app",
    async lire() {
      return generer(options.graine, Date.parse(options.maintenant()));
    },
  };
}

function generer(graine: number, maintenant: number): LignesApp {
  const hasard = generateur(graine);
  const entre = (min: number, max: number) => min + Math.floor(hasard() * (max - min + 1));
  const probable = (p: number) => hasard() < p;
  const identifiant = () => {
    const hex = Array.from({ length: 32 }, () => Math.floor(hasard() * 16).toString(16)).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
  };
  /** Un instant compris entre `min` et `max` jours avant le relevé. */
  const ilYA = (min: number, max: number) =>
    new Date(maintenant - (min + hasard() * (max - min)) * JOUR).toISOString();

  const lignes: LignesApp = {
    comptes: [],
    chevaux: [],
    jetons: [],
    envois: [],
    evaluations: [],
    ecarts: [],
    changementsPorte: [],
  };

  for (let i = 0; i < NOMBRE_DE_COMPTES; i++) {
    const userId = identifiant();
    lignes.comptes.push({ id: userId, creeLe: ilYA(0, 400) });

    const tirage = hasard();
    const nombreDeChevaux = tirage < 0.05 ? 0 : tirage < 0.55 ? 1 : tirage < 0.85 ? 2 : 3;
    const chevaux = Array.from({ length: nombreDeChevaux }, () => identifiant());
    for (const id of chevaux) lignes.chevaux.push({ id, userId });

    // Les notifications : un jeton par téléphone ; certains ont deux téléphones, d'autres ont coupé les alertes.
    const notifsActives = probable(0.72);
    const telephones = notifsActives ? (probable(0.1) ? 2 : 1) : probable(0.1) ? 1 : 0;
    for (let t = 0; t < telephones; t++) lignes.jetons.push({ userId, actives: notifsActives });

    if (notifsActives && chevaux.length > 0) {
      for (let n = entre(0, 8); n > 0; n--) {
        const groupe = identifiant();
        const reel = probable(0.9);
        const passeLe = ilYA(0, 45);
        for (let t = 0; t < telephones; t++) lignes.envois.push({ id: identifiant(), userId, groupe, reel, passeLe });
      }
    }

    if (probable(0.35)) {
      for (let n = entre(1, 4); n > 0; n--) lignes.evaluations.push({ id: identifiant(), userId, reponduLe: ilYA(0, 45) });
    }
    if (probable(0.15)) {
      for (let n = entre(1, 2); n > 0; n--) lignes.ecarts.push({ id: identifiant(), userId, reponduLe: ilYA(0, 45) });
    }
    if (chevaux.length > 0 && probable(0.5)) {
      for (let n = entre(1, 6); n > 0; n--) {
        lignes.changementsPorte.push({
          id: identifiant(),
          userId,
          origine: probable(0.9) ? "choix" : "retrait_du_stock",
          porteLe: ilYA(0, 60),
        });
      }
    }
  }
  return lignes;
}
