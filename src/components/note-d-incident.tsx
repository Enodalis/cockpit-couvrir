import { dateEtHeure } from "@/components/format";
import type { EtatDeSourceVu } from "@/services/etat-des-sources";

/** « le 15 déc. », « le 15 mai. » : une phrase finit par un point, que l'abréviation du mois porte déjà ou non. */
const finDePhrase = (date: string) => (date.endsWith(".") ? date : `${date}.`);

/** Une source en échec : la date de sa dernière valeur, et depuis quand elle manque. */
export type Incident = { valeurDu: string; depuis: string };

/** L'incident d'une source en échec, ou rien. */
export const incidentDe = (etat: EtatDeSourceVu | null | undefined): Incident | null =>
  etat?.etat === "en_echec" ? { valeurDu: etat.valeurDu, depuis: etat.depuis } : null;

/** Depuis quand une source qui n'a jamais répondu est en échec, ou rien. */
export const jamaisReleveeDepuis = (etat: EtatDeSourceVu | null | undefined): string | null =>
  etat?.etat === "pas_encore_relevee" ? etat.depuis : null;

/**
 * La provenance d'une valeur dont la source est en échec (design system, `Chiffre` et « Graphiques ») : « Valeur du
 * 14 déc. à 06:00 · en échec depuis le 15 déc. », l'heure en foin. Un chiffre qui mêle deux sources nomme celle qui
 * est en échec (lot 8) : « Google Play : valeurs du 15 déc. à 06:00 · en échec depuis le 16 déc. ».
 */
export function NoteDIncident({ valeurDu, depuis, pluriel = false, source }: Incident & { pluriel?: boolean; source?: string }) {
  const { date, heure } = dateEtHeure(valeurDu);
  return (
    <>
      {source ? `${source} : valeurs` : pluriel ? "Valeurs" : "Valeur"} du {date} à <span className="text-foin">{heure}</span> · en échec depuis le{" "}
      {finDePhrase(dateEtHeure(depuis).date)}
    </>
  );
}

/** La note d'une carte « Pas encore relevé » : « La base de l’app n’a jamais répondu · en échec depuis le 14 déc. » */
export const notePasEncoreReleve = (depuis: string) =>
  `La base de l’app n’a jamais répondu · en échec depuis le ${finDePhrase(dateEtHeure(depuis).date)}`;

/** Les notes d'une carte et d'un graphique pour cet incident, ou rien. */
export function notesDe(incident: Incident | null | undefined) {
  if (!incident) return { carte: undefined, graphique: undefined };
  return {
    carte: <NoteDIncident {...incident} />,
    graphique: <NoteDIncident {...incident} pluriel />,
  };
}

/** Une carte sans valeur : le mot de son état, à la place de la valeur, et sa note. */
export type SansValeur = { mot: string; note: string };

/**
 * Les cartes de la base de l'app quand elle n'a aucune valeur (lot 12 : chaque groupe suit sa propre source) : « Pas
 * encore relevé » quand elle n'a jamais répondu (lot 5), « Non branché » quand la version personnelle n'a pas son accès.
 * Rien pour une source à jour ou en échec : ses dernières valeurs restent.
 */
export function sansValeurDeLApp(etat: EtatDeSourceVu | null | undefined): SansValeur | null {
  if (etat?.etat === "pas_encore_relevee") return { mot: "Pas encore relevé", note: notePasEncoreReleve(etat.depuis) };
  if (etat?.etat === "non_branchee") return { mot: "Non branché", note: "La base de l’app n’est pas reliée au relevé." };
  return null;
}
