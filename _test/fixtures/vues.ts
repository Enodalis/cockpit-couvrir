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
};
