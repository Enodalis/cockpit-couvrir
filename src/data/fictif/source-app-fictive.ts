// Couche données : le jeu fictif de la base de l'app. Généré à partir d'une graine fixe, donc reproductible, et de
// même forme que les vraies lignes. Il n'est dérivé d'aucune donnée réelle : ses proportions sont inventées.
//
// Il montre une app en lancement (lot 10) : sortie un peu plus de cent jours avant le relevé, avec une poignée de
// testeurs la première semaine, puis des comptes qui arrivent de plus en plus vite. Chevaux, stocks, lieux, jetons et
// activité suivent leur compte : rien n'est daté avant la création du compte qui le porte.

import type { LignesApp, LignesSante, MentionDuConseil, MotifDEcart, NiveauDeConfort, SourceApp } from "../sources/app";
import { COMMUNES_FICTIVES } from "./communes";
import { genererSante } from "./sante-fictive";

const JOUR = 86_400_000;
const NOMBRE_DE_COMPTES = 248;
/** La sortie de l'app, en jours avant le relevé. */
const JOURS_DEPUIS_LA_SORTIE = 105;
/** La part des comptes créés la première semaine : les testeurs du lancement. */
const PART_DES_TESTEURS = 0.04;
/**
 * L'accélération des inscriptions : le nombre de comptes créés depuis la sortie croît comme le temps écoulé à cette
 * puissance (2 : deux fois plus de temps, quatre fois plus de comptes).
 */
const ACCELERATION = 2;
/** Les jours de conseils générés avant le relevé (un peu plus que la fenêtre de 30 jours). */
const JOURS_DE_CONSEILS = 35;

const GRAMMAGES = [0, 50, 100, 150, 200, 250, 300, 350, 400];
const POIDS_GRAMMAGES = [14, 7, 20, 15, 18, 5, 11, 2, 1];
const GRAMMAGES_DE_LINER = [50, 100, 150, 200];
const MARQUES = [
  "horseware", "weatherbeeta", "bucas", "horze", "fouganza", "kentucky", "equitheme", "hkm", "harrys_horse",
  "premier_equine", "eskadron", "norton", "waldhausen", "thermo_master", "autre",
];
const POIDS_MARQUES = [16, 13, 9, 8, 7, 5, 4, 4, 3, 3, 2, 2, 2, 1, 6];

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

/** La source fictive, qui sait aussi dire le monde tel qu'il était à un moment passé (l'historique fictif). */
export type SourceAppFictive = SourceApp & { aLaDate(moment: string): SourceApp };

/**
 * La source fictive de l'app. `historique` (en jours, 0 par défaut) étale l'activité des comptes sur autant de jours
 * de plus avant le relevé, pour que chaque jour d'un historique fictif ait sa propre activité.
 */
export function creerSourceAppFictive(options: {
  graine: number;
  maintenant: () => string;
  historique?: number;
}): SourceAppFictive {
  // Le monde est généré une fois par moment présent : l'historique le relit pour chacun de ses jours.
  let memoire: { moment: string; lignes: LignesApp } | undefined;
  const monde = () => {
    const moment = options.maintenant();
    if (memoire?.moment !== moment) {
      memoire = { moment, lignes: generer(options.graine, Date.parse(moment), options.historique ?? 0) };
    }
    return memoire.lignes;
  };
  return {
    nom: "app",
    async lire() {
      return structuredClone(monde());
    },
    aLaDate(moment) {
      // La santé technique se tire jour par jour, de sa propre graine : à une date passée, elle est celle de ce jour.
      const limite = Date.parse(moment);
      return {
        nom: "app",
        lire: async () => telQuIlEtait(structuredClone(monde()), limite, genererSante(options.graine, limite)),
      };
    },
  };
}

/**
 * Le monde fictif tel qu'il était à `limite` : les comptes déjà créés et ce qui leur appartient, l'activité déjà
 * faite, les couvertures déjà saisies ; une couverture (ou un liner) retirée plus tard était encore dans le stock.
 * L'usure d'une couverture reste celle du dernier jour : le jeu ne date pas l'usure.
 */
function telQuIlEtait(lignes: LignesApp, limite: number, sante: LignesSante): LignesApp {
  const passe = (date: string) => Date.parse(date) <= limite;
  const comptes = lignes.comptes.filter((c) => passe(c.creeLe));
  const ids = new Set(comptes.map((c) => c.id));
  const aSonCompte = (ligne: { userId: string }) => ids.has(ligne.userId);
  const pasEncoreRetiree = <T extends { retireeLe: string | null }>(x: T): T =>
    x.retireeLe !== null && !passe(x.retireeLe) ? { ...x, retireeLe: null } : x;
  const couvertures = lignes.couvertures.filter((c) => aSonCompte(c) && passe(c.creeLe)).map(pasEncoreRetiree);
  const idsCouvertures = new Set(couvertures.map((c) => c.id));
  return {
    comptes,
    chevaux: lignes.chevaux.filter(aSonCompte),
    jetons: lignes.jetons.filter(aSonCompte),
    envois: lignes.envois.filter((e) => aSonCompte(e) && passe(e.passeLe)),
    evaluations: lignes.evaluations.filter((e) => aSonCompte(e) && passe(e.reponduLe)),
    ecarts: lignes.ecarts.filter((e) => aSonCompte(e) && passe(e.reponduLe)),
    lieux: lignes.lieux.filter(aSonCompte),
    changementsPorte: lignes.changementsPorte.filter((p) => aSonCompte(p) && passe(p.porteLe)),
    couvertures,
    liners: lignes.liners.filter((l) => idsCouvertures.has(l.couvertureId)).map(pasEncoreRetiree),
    conseils: lignes.conseils.filter((c) => aSonCompte(c) && passe(c.calculeeLe)),
    sante,
  };
}

function generer(graine: number, maintenant: number, historique: number): LignesApp {
  const hasard = generateur(graine);
  const entre = (min: number, max: number) => min + Math.floor(hasard() * (max - min + 1));
  const probable = (p: number) => hasard() < p;
  const parmi = <T>(valeurs: readonly T[], poids?: readonly number[]): T => {
    if (!poids) return valeurs[Math.floor(hasard() * valeurs.length)];
    let tirage = hasard() * poids.reduce((a, b) => a + b, 0);
    for (let i = 0; i < valeurs.length; i++) if ((tirage -= poids[i]) < 0) return valeurs[i];
    return valeurs[valeurs.length - 1];
  };
  const identifiant = () => {
    const hex = Array.from({ length: 32 }, () => Math.floor(hasard() * 16).toString(16)).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
  };
  /** Un instant compris entre `min` et `max` jours avant le relevé. */
  const ilYA = (min: number, max: number) =>
    new Date(maintenant - (min + hasard() * (max - min)) * JOUR).toISOString();
  /** L'âge d'un instant, en jours avant le relevé. */
  const ageDe = (instant: string) => (maintenant - Date.parse(instant)) / JOUR;
  /** Le jour (AAAA-MM-JJ) à `decalage` jours du relevé. */
  const jour = (decalage: number) => new Date(maintenant + decalage * JOUR).toISOString().slice(0, 10);

  /**
   * L'âge d'un compte, en jours : un testeur la première semaine après la sortie, sinon une date tirée de sorte que
   * les comptes arrivent de plus en plus vite (la part des comptes créés au temps t depuis la sortie vaut (t/T)^2).
   */
  const ageALaCreation = () => {
    if (probable(PART_DES_TESTEURS)) return JOURS_DEPUIS_LA_SORTIE - hasard() * 7;
    return JOURS_DEPUIS_LA_SORTIE * (1 - hasard() ** (1 / ACCELERATION));
  };

  const lignes: LignesApp = {
    comptes: [],
    chevaux: [],
    jetons: [],
    envois: [],
    evaluations: [],
    ecarts: [],
    changementsPorte: [],
    couvertures: [],
    liners: [],
    conseils: [],
    lieux: [],
    // Tirée à part, de sa propre graine : la santé technique ne change rien au reste du jeu.
    sante: genererSante(graine, maintenant),
  };

  for (let i = 0; i < NOMBRE_DE_COMPTES; i++) {
    const userId = identifiant();
    const ageDuCompte = ageALaCreation();
    // Une fenêtre d'activité de `jours` s'allonge de l'historique demandé, sans jamais remonter avant la création du
    // compte, et le nombre d'actions suit sa longueur : un compte de dix jours a moins agi qu'un compte de trois mois.
    const fenetre = (jours: number) => Math.min(jours + historique, ageDuCompte);
    const combien = (n: number, jours: number) => Math.round((n * fenetre(jours)) / jours);
    lignes.comptes.push({ id: userId, creeLe: new Date(maintenant - ageDuCompte * JOUR).toISOString() });

    const tirage = hasard();
    const nombreDeChevaux = tirage < 0.05 ? 0 : tirage < 0.55 ? 1 : tirage < 0.85 ? 2 : 3;
    const chevaux = Array.from({ length: nombreDeChevaux }, () => identifiant());
    for (const id of chevaux) {
      lignes.chevaux.push({
        id,
        userId,
        modeDeVie: probable(0.64) ? "pre" : "box",
        coupe: parmi(["pas_de_tonte", "partielle", "integrale"] as const, [77, 13, 10]),
      });
    }

    // Les notifications : un jeton par téléphone ; certains ont deux téléphones, d'autres ont coupé les alertes.
    const notifsActives = probable(0.72);
    const telephones = notifsActives ? (probable(0.1) ? 2 : 1) : probable(0.1) ? 1 : 0;
    for (let t = 0; t < telephones; t++) lignes.jetons.push({ userId, actives: notifsActives });

    if (notifsActives && chevaux.length > 0) {
      for (let n = combien(entre(0, 8), 45); n > 0; n--) {
        const groupe = identifiant();
        const reel = probable(0.9);
        const passeLe = ilYA(0, fenetre(45));
        for (let t = 0; t < telephones; t++) lignes.envois.push({ id: identifiant(), userId, groupe, reel, passeLe });
      }
    }

    // Le lieu du compte : une commune tirée au hasard ; neuf comptes sur dix en ont un.
    if (probable(0.9)) {
      const [codeInsee, nom, latitude, longitude] = parmi(COMMUNES_FICTIVES, COMMUNES_FICTIVES.map((c) => c[4]));
      lignes.lieux.push({ id: identifiant(), userId, codeInsee, nom, latitude, longitude });
    }

    if (probable(0.35)) {
      for (let n = combien(entre(1, 4), 45); n > 0; n--) {
        const confort = parmi<NiveauDeConfort>(["trop_chaud", "bien_chaud", "adapte", "tiede", "froid"], [8, 18, 52, 15, 7]);
        lignes.evaluations.push({ id: identifiant(), userId, confort, reponduLe: ilYA(0, fenetre(45)) });
      }
    }
    if (probable(0.15)) {
      for (let n = combien(entre(1, 2), 45); n > 0; n--) {
        const motif = parmi<MotifDEcart>(["trop_chaud", "trop_froid", "autre"], [48, 34, 18]);
        lignes.ecarts.push({ id: identifiant(), userId, motif, reponduLe: ilYA(0, fenetre(45)) });
      }
    }
    if (chevaux.length > 0 && probable(0.5)) {
      for (let n = combien(entre(1, 6), 60); n > 0; n--) {
        lignes.changementsPorte.push({
          id: identifiant(),
          userId,
          origine: probable(0.9) ? "choix" : "retrait_du_stock",
          porteLe: ilYA(0, fenetre(60)),
        });
      }
    }

    // Le stock : quelques couvertures par compte, saisies pour la plupart dans les premiers jours (le stock déjà
    // possédé), les autres plus tard ; parfois avec des liners. Une couverture usée a parfois déjà sa remplaçante.
    for (let n = chevaux.length > 0 ? entre(1, 6) : entre(0, 1); n > 0; n--) {
      const polaire = probable(0.06);
      const id = identifiant();
      const grammage = polaire ? null : parmi(GRAMMAGES, POIDS_GRAMMAGES);
      const type = parmi(["normale", "high_neck", "integrale"] as const, [75, 15, 10]);
      const impermeable = polaire ? false : probable(0.85);
      const usee = probable(0.1);
      const retiree = probable(0.05);
      const marque = probable(0.1) ? null : parmi(MARQUES, POIDS_MARQUES);
      const creeLe = probable(0.9) ? ilYA(Math.max(0, ageDuCompte - 3), ageDuCompte) : ilYA(0, ageDuCompte);
      // Une couverture retirée l'a été dans les 30 derniers jours, jamais avant d'avoir été saisie.
      const retireeLe = retiree ? ilYA(0, Math.min(30, ageDe(creeLe))) : null;
      const couverture: LignesApp["couvertures"][number] = {
        id,
        userId,
        grammage,
        polaire,
        type,
        impermeable,
        usee,
        retireeLe,
        marque,
        creeLe,
      };
      lignes.couvertures.push(couverture);
      if (couverture.usee && probable(0.4)) {
        lignes.couvertures.push({ ...couverture, id: identifiant(), usee: false, retireeLe: null, creeLe: ilYA(0, ageDuCompte) });
      }
      if (!polaire && probable(0.15)) {
        for (let l = entre(1, 2); l > 0; l--) {
          lignes.liners.push({
            id: identifiant(),
            userId,
            couvertureId: couverture.id,
            grammage: parmi(GRAMMAGES_DE_LINER),
            retireeLe: probable(0.05) ? ilYA(0, Math.min(30, ageDe(couverture.creeLe))) : null,
          });
        }
      }
    }

    // Les conseils : un par cheval et par jour visé. Un cheval sur six a un manque qui revient souvent ; un sur
    // vingt n'a plus de conseil depuis une dizaine de jours (en pause, ou l'app n'est plus ouverte).
    for (const chevalId of chevaux) {
      const manqueHabituel = probable(0.18) ? manqueAuHasard() : null;
      const dernierJour = probable(0.05) ? -10 : 1;
      // Le premier conseil est calculé le jour de la création du compte, ou au début de la fenêtre s'il est plus vieux.
      const premierJour = Math.max(1 - JOURS_DE_CONSEILS - historique, 1 - Math.floor(ageDuCompte));
      for (let d = premierJour; d <= dernierJour; d++) {
        const mentions: MentionDuConseil[] = [];
        if (manqueHabituel && probable(0.5)) mentions.push(manqueHabituel);
        if (probable(0.003)) mentions.push(manqueAuHasard());
        if (probable(0.02)) mentions.push({ mention: "usee" });
        lignes.conseils.push({
          id: identifiant(),
          userId,
          chevalId,
          jourVise: jour(d),
          calculeeLe: new Date(Math.min(maintenant, maintenant + (d - 1) * JOUR)).toISOString(),
          mentions,
        });
      }
    }
  }
  return lignes;

  function manqueAuHasard(): MentionDuConseil {
    const sorte = hasard();
    if (sorte < 0.55) return { mention: "trop_loin", manque: { grammes: parmi(GRAMMAGES.slice(1, 7)) } };
    if (sorte < 0.7) {
      return {
        mention: "trop_loin",
        manque: { grammes: parmi([200, 250, 300]), liner: { grammes: parmi(GRAMMAGES_DE_LINER) } },
      };
    }
    if (sorte < 0.85) return { mention: "non_impermeable" };
    if (sorte < 0.95) return { mention: "couvre_cou_manquant", grammes: parmi([0, 100, 150]) };
    return { mention: "trop_loin" };
  }
}
