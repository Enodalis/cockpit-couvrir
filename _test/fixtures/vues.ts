// Une vue de la monétisation, fictive, telle que l'écran la reçoit du service.
import type { VueMonetisation } from "@/services/monetisation";
import type { VueEcran } from "@/services/etat-des-sources";
import type { VueSante } from "@/services/sante";
import type { VueStores } from "@/services/stores";

export const VUE_MONETISATION: VueMonetisation = {
  chevauxAvecManque: 87,
  chevauxAvecManqueAujourdhui: 31,
  chevaux: 385,
  manquesParSorte: [
    { sorte: "grammage", chevaux: 64 },
    { sorte: "liner", chevaux: 18 },
    { sorte: "impermeable", chevaux: 23 },
    { sorte: "couvre_cou", chevaux: 11 },
  ],
  manqueParGrammage: [
    { grammage: 100, chevaux: 14 },
    { grammage: 150, chevaux: 21 },
  ],
  useesSansRemplacante: 27,
  usees: 74,
  couverturesAjoutees: { valeur: 42, approche: true },
  couvertures: 631,
  grammagesPossedes: [
    { grammage: "polaire", couvertures: 38 },
    { grammage: 100, couvertures: 128 },
  ],
  marques: [
    { marque: "horseware", couvertures: 96, part: 96 / 631 },
    { marque: "equitheme", couvertures: 27, part: 27 / 631 },
    { marque: "autres", couvertures: 152, part: 152 / 631 },
    { marque: "non_renseignee", couvertures: 58, part: 58 / 631 },
  ],
  auPre: { nombre: 246, part: 246 / 385 },
  auBox: 139,
  tondus: { nombre: 89, part: 89 / 385 },
  lieux: {
    total: 5,
    communes: 2,
    points: [
      { codeInsee: "60141", nom: "Chantilly", latitude: 49.194, longitude: 2.471, lieux: 4 },
      { codeInsee: "64445", nom: "Pau", latitude: 43.296, longitude: -0.37, lieux: 1 },
    ],
  },
  ecarts: {
    total: 50,
    parMotif: [
      { motif: "trop_chaud", reponses: 24 },
      { motif: "trop_froid", reponses: 17 },
      { motif: "autre", reponses: 9 },
    ],
  },
  confort: {
    total: 76,
    parNiveau: [
      { niveau: "trop_chaud", evaluations: 6 },
      { niveau: "bien_chaud", evaluations: 14 },
      { niveau: "adapte", evaluations: 41 },
      { niveau: "tiede", evaluations: 11 },
      { niveau: "froid", evaluations: 4 },
    ],
  },
};

const MIO = 1024 * 1024;

/** Le jour (AAAA-MM-JJ) à `n` jours du 15 décembre 2026. */
const jourDu = (n: number) => new Date(Date.UTC(2026, 11, 15 + n)).toISOString().slice(0, 10);

const IOS = [1, 0, 2, 1, 0, 3, 1, 0, 1, 2, 0, 1, 4, 2, 1, 0, 1, 0, 2, 1, 3, 1, 0, 1, 2, 1, 0, 2, 1, 2];
const ANDROID = [0, 1, 0, 0, 1, 1, 0, 0, 2, 0, 1, 0, 1, 0, 0, 1, 0, 2, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 1];

/** Une vue de la santé technique, fictive, telle que l'écran la reçoit du service (la maquette du lot 5). */
export const VUE_SANTE: VueSante = {
  faitLe: "2026-12-15T06:00:00",
  erreurs: {
    total: 51,
    hier: { jour: "2026-12-14", nombre: 3 },
    parJour: IOS.map((ios, i) => ({ jour: jourDu(i - 30), parPlateforme: { ios, android: ANDROID[i], web: 0 } })),
    parPlateforme: { ios: 36, android: 15, web: 0 },
    parVersion: [
      { version: "1.2.0", nombre: 5, parPlateforme: { ios: 4, android: 1, web: 0 } },
      { version: "1.3.0", nombre: 19, parPlateforme: { ios: 13, android: 6, web: 0 } },
      { version: "1.3.1", nombre: 27, parPlateforme: { ios: 19, android: 8, web: 0 } },
    ],
    parOrigine: [
      { origine: "rendu", nombre: 7, parPlateforme: { ios: 5, android: 2, web: 0 } },
      { origine: "requete", nombre: 24, parPlateforme: { ios: 17, android: 7, web: 0 } },
      { origine: "mutation", nombre: 11, parPlateforme: { ios: 8, android: 3, web: 0 } },
      { origine: "promesse", nombre: 5, parPlateforme: { ios: 3, android: 2, web: 0 } },
      { origine: "exception", nombre: 4, parPlateforme: { ios: 3, android: 1, web: 0 } },
    ],
  },
  taches: {
    liste: [
      {
        nom: "reception-meteo",
        rythme: { type: "par_jour", fois: 8 },
        appelleUneFonction: true,
        enEchec: false,
        dernierPassage: "2026-12-15T05:00:00",
        dernierEchec: null,
        echecs: 0,
      },
      {
        nom: "purge-cache",
        rythme: { type: "par_heure" },
        appelleUneFonction: false,
        enEchec: false,
        dernierPassage: "2026-12-15T05:17:00",
        dernierEchec: "2026-12-09T13:17:00",
        echecs: 2,
      },
      {
        nom: "purge-envois",
        rythme: { type: "par_jour", fois: 1 },
        appelleUneFonction: false,
        enEchec: true,
        dernierPassage: "2026-12-15T03:21:00",
        dernierEchec: "2026-12-15T03:21:00",
        echecs: 1,
      },
    ],
    enEchec: 1,
    total: 9,
    echecs: 3,
    passages: 2970,
  },
  meteo: {
    tentatives: 2014,
    echecs: 6,
    parJour: Array.from({ length: 30 }, (_, i) => ({ jour: jourDu(i - 30), echecs: [8, 17, 24, 27].includes(i) ? 1 : 0 })),
    parMotif: [
      { motif: "delai", nombre: 3 },
      { motif: "erreur", nombre: 2 },
      { motif: "abandonnee", nombre: 1 },
      { motif: "quota", nombre: 0 },
      { motif: "cle_refusee", nombre: 0 },
    ],
    dernierEchec: { le: "2026-12-12T17:00:00", motif: "delai" },
  },
  base: { tailleOctets: 142 * MIO, limiteOctets: 500 * MIO, part: 0.284 },
};

/** La vue de l'écran : le relevé du jour a tourné, la base de l'app a répondu, la sauvegarde n'est pas branchée. */
export const VUE_ECRAN: VueEcran = {
  dernierReleve: "2026-12-15T06:00:00",
  etat: { etat: "a_jour" },
  sources: { app: { etat: "a_jour" }, sauvegarde: { etat: "non_branchee" } },
};

/** Les jours du 15 nov. au 14 déc. */
const JOURS_STORES = Array.from({ length: 30 }, (_, i) => new Date(Date.parse("2026-11-15T00:00:00Z") + i * 86_400_000).toISOString().slice(0, 10));

/** La vue des stores (lot 7) : l'App Store relevé jusqu'au 14 déc., Google Play non branché. Fictive. */
export const VUE_STORES: VueStores = {
  periode: 30,
  du: "2026-11-15",
  au: "2026-12-14",
  stores: {
    app_store: { vuesFiche: 861, telechargements: 229, telechargementsDepuisLaFiche: 220, conversion: 220 / 861 },
    google_play: null,
  },
  ensemble: null,
  installations: 229,
  parJour: JOURS_STORES.map((jour, i) => {
    const n = i === 29 ? 12 : 7 + (i % 2);
    return { jour, parStore: { app_store: n }, total: n };
  }),
  tauxDInscription: { taux: 102 / 229, comptes: 102, installations: 229, du: "2026-11-15", au: "2026-12-14", stores: ["app_store"] },
  plantages: {
    app_store: { plantages: 11, blocages: null, joursPublies: 2, joursAvecPlantages: 2, joursAvecBlocages: null, vraiZero: false, jours: 30, du: "2026-11-15", au: "2026-12-14" },
    google_play: null,
  },
};


/**
 * Lot 8 : les deux stores branchés. Les jours communs vont jusqu'au 12 déc. (Google Play publie l'export en 3 à 7 jours) ;
 * Android vitals couvre ses 30 jours jusqu'au 14 déc.
 */
export const VUE_DEUX_STORES: VueStores = {
  ...VUE_STORES,
  du: "2026-11-13",
  au: "2026-12-12",
  stores: {
    app_store: { vuesFiche: 835, telechargements: 214, telechargementsDepuisLaFiche: 190, conversion: 190 / 835 },
    google_play: { vuesFiche: 582, telechargements: 125, telechargementsDepuisLaFiche: 99, conversion: 99 / 582 },
  },
  ensemble: { vuesFiche: 1417, telechargements: 339, telechargementsDepuisLaFiche: 289, conversion: 289 / 1417, approche: true },
  installations: 339,
  parJour: VUE_STORES.parJour.map((j) => ({ ...j, parStore: { ...j.parStore, google_play: 4 }, total: (j.total ?? 0) + 4 })),
  tauxDInscription: { taux: 99 / 339, comptes: 99, installations: 339, du: "2026-11-13", au: "2026-12-12", stores: ["app_store", "google_play"] },
  plantages: {
    app_store: VUE_STORES.plantages.app_store,
    google_play: { plantages: 6, blocages: 2, joursPublies: 30, joursAvecPlantages: 5, joursAvecBlocages: 1, vraiZero: true, jours: 30, du: "2026-11-15", au: "2026-12-14" },
  },
};
