// Présentation : pnpm base:copier (lot 9). Elle répond en JSON ; un échec sort en phrase fixe avec le code de l'erreur,
// jamais son message, qui peut nommer un chemin (revue de sécurité).

type Copier = () => Promise<{ vers: string } | null>;
type Ecrire = (texte: string) => void;

/** Le code d'une erreur du système ou du pilote (SQLITE_CANTOPEN, EACCES…), ou rien. */
function codeDe(erreur: unknown): string | null {
  const code = typeof erreur === "object" && erreur !== null ? (erreur as { code?: unknown }).code : null;
  return typeof code === "string" && /^[A-Z0-9_]{1,40}$/.test(code) ? code : null;
}

/** Lance la copie, écrit sa réponse et rend le code de sortie : 0 si elle a été écrite (ou sans chemin), 1 sinon. */
export async function lancerCopie(copier: Copier, ecrire: Ecrire, ecrireErreur: Ecrire): Promise<number> {
  try {
    const copie = await copier();
    ecrire(`${JSON.stringify(copie ? { copie: copie.vers } : { copie: null, raison: "COCKPIT_COPIE_DB absente" })}\n`);
    return 0;
  } catch (erreur) {
    const code = codeDe(erreur);
    ecrireErreur(`${JSON.stringify({ erreur: `La copie de la base n’a pas pu être écrite${code ? ` (${code})` : ""}.` })}\n`);
    return 1;
  }
}
