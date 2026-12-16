// Un petit jeu de lignes de l'app, écrit à la main, fictif : chaque règle s'y lit d'un coup d'œil.
import type { LignesApp } from "@/data/sources/app";

/** Le moment du relevé des tests : le 15 décembre 2026 à 06:00 (heure locale). */
export const MAINTENANT = "2026-12-15T06:00:00";

/** Un instant à `jours` jours avant le relevé, au format des colonnes de l'app (instant UTC). */
export function ilYA(jours: number): string {
  return new Date(Date.parse(MAINTENANT) - jours * 86_400_000).toISOString();
}

/** Un jour (AAAA-MM-JJ) à `jours` jours du jour du relevé : 0 aujourd'hui, 1 demain, -3 il y a trois jours. */
export function jour(jours: number): string {
  return new Date(Date.parse("2026-12-15T00:00:00Z") + jours * 86_400_000).toISOString().slice(0, 10);
}

/** Des lignes vides, à compléter par test. */
export function lignesVides(): LignesApp {
  return {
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
    sante: santeVide(),
  };
}

/** Une santé technique vide : aucune erreur, aucune tâche, aucune réception, une base de 100 Mio. */
export function santeVide(): LignesApp["sante"] {
  return { erreurs: [], taches: [], passages: [], receptionsMeteo: [], tailleBaseOctets: 100 * 1024 * 1024 };
}

type Erreur = LignesApp["sante"]["erreurs"][number];

/** Une erreur de l'app reçue à cet instant (UTC), en production sur iOS, par une requête. */
export function erreur(recuLe: string, autres: Partial<Erreur> = {}): Erreur {
  return { recuLe, versionApp: "1.3.1+production", plateforme: "ios", origine: "requete", ...autres };
}

/** Un travail planifié de la base de l'app ; `fonction` : il appelle une fonction du serveur. */
export function tache(nom: string, planification: string, fonction = false): LignesApp["sante"]["taches"][number] {
  return {
    nom,
    planification,
    commande: fonction ? "select net.http_post(url := 'https://exemple.invalid/functions/v1/x')" : "select 1",
  };
}

/** Un passage d'un travail planifié, commencé à cet instant (UTC). */
export function passage(nom: string, debutLe: string, statut: "succeeded" | "failed" = "succeeded") {
  return { nom, statut, debutLe };
}

type Reception = LignesApp["sante"]["receptionsMeteo"][number];

/** Une tentative de réception de la météo, demandée à cet instant (UTC). */
export function reception(demandeeLe: string, statut: Reception["statut"] = "reussie", origine: Reception["origine"] = "planifiee"): Reception {
  return { origine, statut, demandeeLe };
}

export function compte(id: string, joursDepuisCreation = 100) {
  return { id, creeLe: ilYA(joursDepuisCreation) };
}

type Cheval = LignesApp["chevaux"][number];

export function cheval(id: string, userId: string, autres: Partial<Cheval> = {}): Cheval {
  return { id, userId, modeDeVie: "pre", coupe: "pas_de_tonte", ...autres };
}

type Couverture = LignesApp["couvertures"][number];

/** Une couverture 150 g normale imperméable, en service, sans marque, ajoutée il y a 200 jours. */
export function couverture(id: string, userId: string, autres: Partial<Couverture> = {}): Couverture {
  return {
    id,
    userId,
    grammage: 150,
    polaire: false,
    type: "normale",
    impermeable: true,
    usee: false,
    retireeLe: null,
    marque: null,
    creeLe: ilYA(200),
    ...autres,
  };
}

type Conseil = LignesApp["conseils"][number];

/** Le conseil d'un cheval pour un jour visé, avec ses mentions. */
export function conseil(id: string, chevalId: string, joursVise: number, mentions: Conseil["mentions"]): Conseil {
  return { id, userId: "u1", chevalId, jourVise: jour(joursVise), calculeeLe: ilYA(1 - joursVise), mentions };
}

type Lieu = LignesApp["lieux"][number];

/** Le lieu d'un compte, dans une commune fictive au centre donné. */
export function lieu(id: string, userId: string, commune: [codeInsee: string, nom: string, latitude: number, longitude: number]): Lieu {
  const [codeInsee, nom, latitude, longitude] = commune;
  return { id, userId, codeInsee, nom, latitude, longitude };
}
