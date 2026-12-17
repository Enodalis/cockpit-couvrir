// Couche données : le jeton du compte de service Google (lot 8). Un JWT signé en RS256 par node:crypto, échangé contre un
// jeton OAuth. Les tests n'appellent jamais Google : un fetch factice, et une clé générée dans le test, jamais une vraie.
import { createVerify, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ErreurAffichable } from "@/lib/erreurs";
import { ErreurGoogle, PORTEES_GOOGLE_PLAY, appelGoogle, obtenirJeton, signerAssertion } from "@/data/jeton-google";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const CLE = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const ADRESSE = "cockpit-releve@example.com";
const COMPTE = { adresse: ADRESSE, cle: CLE };
const MAINTENANT = Date.UTC(2026, 11, 16, 5, 0, 0);

const base64url = (texte: string) => JSON.parse(Buffer.from(texte, "base64url").toString("utf8"));

/** Un fetch factice qui note chaque appel et rend la réponse donnée. */
function fetchFactice(reponse: () => Response) {
  const appels: { url: string; init?: RequestInit }[] = [];
  const f = (async (url: string | URL | Request, init?: RequestInit) => {
    appels.push({ url: String(url), init });
    return reponse();
  }) as typeof fetch;
  return { f, appels };
}

describe("l'assertion signée", () => {
  it("est un JWT RS256 aux claims attendus, que la clé publique vérifie", () => {
    const jwt = signerAssertion(COMPTE, PORTEES_GOOGLE_PLAY, MAINTENANT);
    const [entete, claims, signature] = jwt.split(".");
    expect(base64url(entete)).toEqual({ alg: "RS256", typ: "JWT" });
    const iat = MAINTENANT / 1000;
    expect(base64url(claims)).toEqual({
      iss: ADRESSE,
      scope: "https://www.googleapis.com/auth/devstorage.read_only https://www.googleapis.com/auth/playdeveloperreporting",
      aud: "https://oauth2.googleapis.com/token",
      iat,
      exp: iat + 3600,
    });
    const verif = createVerify("RSA-SHA256").update(`${entete}.${claims}`);
    expect(verif.verify(publicKey, Buffer.from(signature, "base64url"))).toBe(true);
  });
});

describe("l'échange contre un jeton OAuth", () => {
  it("poste l'assertion au point de Google et rend le jeton d'accès", async () => {
    const { f, appels } = fetchFactice(() => Response.json({ access_token: "jeton-fictif", expires_in: 3599, token_type: "Bearer" }));
    const jeton = await obtenirJeton({ compte: COMPTE, portees: PORTEES_GOOGLE_PLAY, fetch: f, maintenant: () => MAINTENANT });
    expect(jeton).toBe("jeton-fictif");
    expect(appels).toHaveLength(1);
    expect(appels[0].url).toBe("https://oauth2.googleapis.com/token");
    expect(appels[0].init?.method).toBe("POST");
    expect(new Headers(appels[0].init?.headers).get("content-type")).toBe("application/x-www-form-urlencoded");
    const corps = new URLSearchParams(String(appels[0].init?.body));
    expect(corps.get("grant_type")).toBe("urn:ietf:params:oauth:grant-type:jwt-bearer");
    expect(corps.get("assertion")).toBe(signerAssertion(COMPTE, PORTEES_GOOGLE_PLAY, MAINTENANT));
  });

  it("dit le jeton refusé sans répéter la réponse de Google", async () => {
    const { f } = fetchFactice(() =>
      Response.json({ error: "invalid_grant", error_description: `Invalid JWT Signature for ${ADRESSE}` }, { status: 400 }),
    );
    const essai = obtenirJeton({ compte: COMPTE, portees: PORTEES_GOOGLE_PLAY, fetch: f, maintenant: () => MAINTENANT });
    await expect(essai).rejects.toMatchObject({ cas: "jeton_refuse", statut: 400 });
    await expect(essai).rejects.not.toThrow(ADRESSE);
  });
});

describe("un appel à une API de Google", () => {
  const BUCKET = "pubsite_prod_rev_exemple";
  const cas = async (reponse: () => Response) => {
    const { f } = fetchFactice(reponse);
    try {
      await appelGoogle(f, `https://storage.googleapis.com/storage/v1/b/${BUCKET}/o`, "jeton-fictif");
    } catch (e) {
      expect(e).toBeInstanceOf(ErreurGoogle);
      expect((e as Error).message).not.toContain(BUCKET);
      return { cas: (e as ErreurGoogle).cas, statut: (e as ErreurGoogle).statut };
    }
    throw new Error("l'appel aurait dû échouer");
  };
  const erreur = (status: number, message: string, raison = "") =>
    () => Response.json({ error: { code: status, message, status: raison } }, { status });

  it("envoie le jeton et rend la réponse quand Google l'accepte", async () => {
    const { f, appels } = fetchFactice(() => Response.json({ items: [] }));
    const reponse = await appelGoogle(f, "https://storage.googleapis.com/storage/v1/b/x/o", "jeton-fictif");
    expect(await reponse.json()).toEqual({ items: [] });
    expect(new Headers(appels[0].init?.headers).get("authorization")).toBe("Bearer jeton-fictif");
  });

  it("traduit chaque refus en une phrase du cockpit, sans le message de Google", async () => {
    expect(await cas(erreur(401, "Request had invalid authentication credentials."))).toEqual({ cas: "jeton_refuse", statut: 401 });
    expect(await cas(erreur(403, `${ADRESSE} does not have storage.objects.list access to ${BUCKET}.`))).toEqual({ cas: "acces_refuse", statut: 403 });
    expect(await cas(erreur(403, "Google Play Developer Reporting API has not been used in project 123 before or it is disabled.", "PERMISSION_DENIED"))).toEqual({ cas: "api_non_activee", statut: 403 });
    expect(await cas(erreur(403, `The billing account for the owning project is disabled (${BUCKET}).`))).toEqual({ cas: "facturation", statut: 403 });
    expect(await cas(erreur(404, `The specified bucket ${BUCKET} does not exist.`))).toEqual({ cas: "introuvable", statut: 404 });
    expect(await cas(erreur(429, "Quota exceeded."))).toEqual({ cas: "quota", statut: 429 });
    expect(await cas(erreur(503, "Backend error."))).toEqual({ cas: "indisponible", statut: 503 });
  });

  it("dit Google injoignable quand le réseau tombe", async () => {
    const f = (async () => {
      throw new TypeError(`fetch failed: ${BUCKET}`);
    }) as typeof fetch;
    await expect(appelGoogle(f, "https://storage.googleapis.com/x", "jeton-fictif")).rejects.toMatchObject({ cas: "reseau" });
  });
});

describe("le délai d'un appel à Google (revue de sécurité)", () => {
  it("dit un appel trop long par une phrase fixe, distincte d'une panne du réseau", async () => {
    const f = (async () => {
      throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
    }) as unknown as typeof fetch;
    const e = await appelGoogle(f, "https://storage.googleapis.com/storage/v1/b/x/o", "jeton-fictif").catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ErreurGoogle);
    expect(e).toMatchObject({ cas: "delai", message: "Google ne répond pas dans le délai." });
  });

  it("est une erreur affichable : le relevé garde sa phrase", () => {
    expect(new ErreurGoogle("reseau")).toBeInstanceOf(ErreurAffichable);
  });
});
