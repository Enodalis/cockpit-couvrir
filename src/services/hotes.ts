// Couche service : le contrôle de l'en-tête Host de l'écran (revue de sécurité). Un site tiers qui fait pointer un de
// ses noms vers l'adresse du VPS (rebinding DNS) ferait lire l'écran par le navigateur de la propriétaire, en son nom :
// en version personnelle, l'écran ne répond donc qu'aux hôtes que le lanceur lui donne (COCKPIT_HOTES_ADMIS : l'adresse
// tailnet et son port, et les noms de HOTES_ADMIS). Sans cette liste (pnpm dev ou start sur la machine), seule la boucle
// locale écrite en chiffres, ou `localhost`, est admise. En démonstration, rien ne change.

export type ReglageDesHotes = { personnel: boolean; hotesAdmis: readonly string[] };

/** La boucle locale, écrite sans nom qu'un tiers puisse faire pointer ailleurs ; avec un port. */
const BOUCLE_LOCALE = /^(127\.0\.0\.1|localhost|\[::1\]):\d{1,5}$/;

/** L'en-tête Host d'une requête est-il admis ? */
export function hoteAdmis(hote: string | null, { personnel, hotesAdmis }: ReglageDesHotes): boolean {
  if (!personnel) return true;
  const h = (hote ?? "").trim().toLowerCase();
  if (!h) return false;
  if (hotesAdmis.length === 0) return BOUCLE_LOCALE.test(h);
  return hotesAdmis.includes(h);
}
