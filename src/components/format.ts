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

/** « 6 déc. », à partir d'un jour au format AAAA-MM-JJ. */
export function jourCourt(jour: string): string {
  const [, mois, quantieme] = jour.split("-");
  return `${Number(quantieme)} ${MOIS[Number(mois) - 1]}`;
}

/** La période d'une option du choix : « du 9 au 15 déc. », « du 16 nov. au 15 déc. ». */
export function periodeEnClair(du: string, au: string): string {
  const memeMois = du.slice(0, 7) === au.slice(0, 7);
  return `du ${memeMois ? Number(du.slice(8, 10)) : jourCourt(du)} au ${jourCourt(au)}`;
}

/** Ce que mesure un chiffre, pour écrire sa variation (voir le service d'évolution). */
type NatureDuChiffre = "compte" | "part" | "rapport";

/**
 * La variation d'un chiffre, toujours en chiffre, avec la précision utile : un entier pour un compte, une décimale
 * pour une part (en points) et pour un rapport. Le signe moins est typographique ; une variation nulle s'écrit « 0 ».
 * `chiffre` est vide tant qu'il n'y a qu'un relevé.
 */
export function ecrireVariation(
  { variation, nature }: { variation: number | null; nature: NatureDuChiffre },
  periode: number,
  depuis: string | null,
): { chiffre: string | null; suite: string } {
  if (variation === null) return { chiffre: null, suite: "Évolution dès le prochain relevé" };
  const decimales = nature === "compte" ? 0 : 1;
  const enUnites = nature === "part" ? variation * 100 : variation;
  const arrondi = Math.round(enUnites * 10 ** decimales) / 10 ** decimales || 0;
  const nombre = new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(Math.abs(arrondi));
  const signe = arrondi > 0 ? "+" : arrondi < 0 ? "−" : "";
  const unite = nature === "part" ? (Math.abs(arrondi) >= 2 ? " points" : " point") : "";
  return {
    chiffre: `${signe}${nombre}${unite}`,
    suite: depuis ? `depuis le ${jourCourt(depuis)}` : `en ${periode} jours`,
  };
}

/** « 15 déc. à 05:00 », à partir d'un moment au format AAAA-MM-JJTHH:MM:SS. */
export function dateAHeure(moment: string): string {
  const { date, heure } = dateEtHeure(moment);
  return `${date} à ${heure}`;
}

/** Une taille en mébioctets entiers : « 142 Mo ». */
export const megaoctets = (octets: number) => `${entier(octets / (1024 * 1024))} Mo`;
