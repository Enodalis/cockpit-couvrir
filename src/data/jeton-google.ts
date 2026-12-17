// Couche données : l'accès aux API de Google par le compte de service (lot 8), sans dépendance. Le jeton est un JWT
// signé en RS256 par node:crypto (valable une heure), échangé contre un jeton OAuth. Chaque appel porte ce jeton ; un
// refus devient une ErreurGoogle, dont le message est une phrase du cockpit. Jamais le message de Google : il peut
// contenir l'adresse du compte de service, le numéro du projet ou le nom du bucket, et la base de la démonstration finit
// publique. Ce module vit hors de src/data/sources/ : l'échange du jeton nomme une autorisation OAuth (« grant »), un
// mot que le contrôle de lecture seule de .claude/rules/donnees.md y proscrit.

import { sign } from "node:crypto";
import { ErreurAffichable } from "@/lib/erreurs";
import { delaiDepasse } from "./reseau";
import type { CompteDeService } from "./compte-de-service-google";

/** Les deux lectures du relevé : les rapports groupés (Cloud Storage) et Android vitals (Reporting API). */
export const PORTEES_GOOGLE_PLAY: readonly string[] = [
  "https://www.googleapis.com/auth/devstorage.read_only",
  "https://www.googleapis.com/auth/playdeveloperreporting",
];

const POINT_DU_JETON = "https://oauth2.googleapis.com/token";
/** La durée de vie d'une assertion : une heure, le plus long que Google accepte. */
const DUREE_SECONDES = 3600;

/** Ce qui peut empêcher une lecture chez Google, du point de vue du cockpit. */
export type CasDErreurGoogle =
  | "fichier_illisible"
  | "jeton_refuse"
  | "acces_refuse"
  | "api_non_activee"
  | "facturation"
  | "introuvable"
  | "quota"
  | "indisponible"
  | "reseau"
  | "delai"
  | "forme_inattendue";

const PHRASES: Record<CasDErreurGoogle, string> = {
  fichier_illisible: "Le fichier du compte de service Google est illisible ou incomplet.",
  jeton_refuse: "Google refuse le jeton du compte de service (clé révoquée ou horloge décalée).",
  acces_refuse: "Google refuse la lecture : le compte de service n'a pas le droit attendu dans la Play Console.",
  api_non_activee: "L'API Google Play Developer Reporting n'est pas activée dans le projet Google Cloud.",
  facturation: "Google demande un compte de facturation pour cette lecture : relevé arrêté avant toute dépense.",
  introuvable: "Google ne trouve pas ce qui est demandé : vérifier le bucket et le paquet.",
  quota: "Google limite les appels : quota atteint.",
  indisponible: "Google ne répond pas correctement (erreur de son côté).",
  reseau: "Google est injoignable (réseau).",
  delai: "Google ne répond pas dans le délai.",
  forme_inattendue: "Google a répondu dans une forme inattendue.",
};

/** Un échec de lecture chez Google : son cas, le code HTTP s'il y en a un, et une phrase du cockpit. */
export class ErreurGoogle extends ErreurAffichable {
  constructor(
    readonly cas: CasDErreurGoogle,
    readonly statut?: number,
    precision?: string,
  ) {
    super(precision ? `${PHRASES[cas]} ${precision}` : PHRASES[cas]);
    this.name = "ErreurGoogle";
  }
}

const base64url = (valeur: string | Buffer) => Buffer.from(valeur).toString("base64url");

/** L'assertion du compte de service : un JWT RS256 pour les portées demandées, émis à `maintenantMs`. */
export function signerAssertion(compte: CompteDeService, portees: readonly string[], maintenantMs: number): string {
  const iat = Math.floor(maintenantMs / 1000);
  const entete = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({ iss: compte.adresse, scope: portees.join(" "), aud: POINT_DU_JETON, iat, exp: iat + DUREE_SECONDES }),
  );
  const signature = sign("RSA-SHA256", Buffer.from(`${entete}.${claims}`), compte.cle);
  return `${entete}.${claims}.${base64url(signature)}`;
}

/**
 * Le cas d'un refus, d'après son code HTTP et le corps de la réponse (lu, jamais recopié). Au point du jeton, un 400 est
 * un jeton refusé (`invalid_grant`) ; ailleurs, une requête que Google ne comprend pas.
 */
function casDuRefus(statut: number, corps: string, pointDuJeton = false): CasDErreurGoogle {
  if (statut === 401 || (statut === 400 && pointDuJeton)) return "jeton_refuse";
  if (statut === 400) return "forme_inattendue";
  if (statut === 403) {
    if (/SERVICE_DISABLED|has not been used|it is disabled/i.test(corps)) return "api_non_activee";
    if (/billing/i.test(corps)) return "facturation";
    return "acces_refuse";
  }
  if (statut === 404) return "introuvable";
  if (statut === 429) return "quota";
  return "indisponible";
}

/** Un appel réseau ; une panne du réseau devient « reseau », un appel trop long « delai », sans le message de l'erreur. */
async function appeler(f: typeof fetch, url: string, init: RequestInit): Promise<Response> {
  try {
    return await f(url, init);
  } catch (erreur) {
    throw new ErreurGoogle(delaiDepasse(erreur) ? "delai" : "reseau");
  }
}

/** Échange l'assertion contre un jeton OAuth. */
export async function obtenirJeton({
  compte,
  portees,
  fetch: f,
  maintenant,
}: {
  compte: CompteDeService;
  portees: readonly string[];
  fetch: typeof fetch;
  /** Le moment présent, en millisecondes. */
  maintenant: () => number;
}): Promise<string> {
  const corps = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion: signerAssertion(compte, portees, maintenant()),
  });
  const reponse = await appeler(f, POINT_DU_JETON, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: corps.toString(),
  });
  if (!reponse.ok) throw new ErreurGoogle(casDuRefus(reponse.status, await reponse.text(), true), reponse.status);
  const jeton = ((await reponse.json()) as { access_token?: unknown }).access_token;
  if (typeof jeton !== "string" || !jeton) throw new ErreurGoogle("forme_inattendue");
  return jeton;
}

/** Un appel à une API de Google avec le jeton ; rend la réponse acceptée, ou lève une ErreurGoogle. */
export async function appelGoogle(f: typeof fetch, url: string, jeton: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${jeton}`);
  const reponse = await appeler(f, url, { ...init, headers });
  if (!reponse.ok) throw new ErreurGoogle(casDuRefus(reponse.status, await reponse.text()), reponse.status);
  return reponse;
}
