// Couche données : les garde-fous communs aux lecteurs qui appellent le réseau (App Store Connect, Google) : un délai
// sur chaque appel, une lecture bornée de chaque réponse, un plafond de pages (revue de sécurité). Un serveur lent, une
// réponse sans fin ou une pagination qui boucle ne retiennent jamais le relevé.

/** Le délai d'un appel : au-delà, il est abandonné. */
export const DELAI_D_UN_APPEL_MS = 30_000;
/** Le plus grand nombre de pages suivies pour une même liste. */
export const PAGES_MAX = 50;
/** La plus grande taille d'un fichier téléchargé (un rapport). */
export const TAILLE_MAX_D_UN_TELECHARGEMENT = 50 * 2 ** 20;

/** Un fetch dont chaque appel est abandonné au bout de `ms` millisecondes ; le signal de l'appelant est gardé. */
export function avecDelai(f: typeof fetch, ms: number = DELAI_D_UN_APPEL_MS): typeof fetch {
  return ((entree: string | URL | Request, init: RequestInit = {}) => {
    const delai = AbortSignal.timeout(ms);
    return f(entree, { ...init, signal: init.signal ? AbortSignal.any([init.signal, delai]) : delai });
  }) as typeof fetch;
}

/** L'erreur d'un appel abandonné au bout de son délai. */
export const delaiDepasse = (erreur: unknown) =>
  typeof erreur === "object" && erreur !== null && (erreur as { name?: unknown }).name === "TimeoutError";

/** Une réponse plus grande que la limite : sa lecture a été arrêtée. */
export class DepassementDeTaille extends Error {
  constructor() {
    super("Réponse plus grande que la limite.");
    this.name = "DepassementDeTaille";
  }
}

/** Les octets d'une réponse, `max` au plus : au-delà, la lecture s'arrête et lève DepassementDeTaille. */
export async function lireBorne(reponse: Response, max: number): Promise<Buffer> {
  if (!reponse.body) return Buffer.alloc(0);
  const lecteur = reponse.body.getReader();
  const morceaux: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await lecteur.cancel().catch(() => {});
      throw new DepassementDeTaille();
    }
    morceaux.push(value);
  }
  return Buffer.concat(morceaux);
}
