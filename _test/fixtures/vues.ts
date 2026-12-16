// Une vue de la monétisation, fictive, telle que l'écran la reçoit du service.
import type { VueMonetisation } from "@/services/monetisation";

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
