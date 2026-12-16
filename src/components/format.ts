// Présentation : la mise en forme des nombres et des dates, en français. Aucun calcul ici : les valeurs et les
// rapports viennent des services.

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** « 15 déc. » et « 06:00 », à partir d'un moment au format AAAA-MM-JJTHH:MM:SS. */
export function dateEtHeure(moment: string): { date: string; heure: string } {
  const [jour, heure] = moment.split("T");
  const [, mois, quantieme] = jour.split("-");
  return { date: `${Number(quantieme)} ${MOIS[Number(mois) - 1]}`, heure: heure.slice(0, 5) };
}

/** Un nombre entier : « 1 204 ». */
export const entier = (nombre: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(nombre);

/** Un nombre à une décimale au plus : « 3,4 ». */
export const uneDecimale = (nombre: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(nombre);

/** Une part, en pourcentage entier : « 72 % ». */
export const pourcentage = (part: number) =>
  new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 0 }).format(part);
