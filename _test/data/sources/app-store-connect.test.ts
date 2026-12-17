// Couche données : le lecteur d'App Store Connect (lot 7). Jamais le réseau : un fetch factice rend des réponses écrites
// à la main, à la forme de celles d'Apple (_test/fixtures/app-store.ts). La clé de signature est tirée pour le test.
import { generateKeyPairSync, verify } from "node:crypto";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { ErreurAffichable } from "@/lib/erreurs";
import { creerAppStoreConnect, jetonAppStore, lireTableau } from "@/data/sources/app-store-connect";
import { ACCES, apiFactice } from "../../fixtures/app-store";

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const CLE = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const INSTANT = Date.parse("2026-12-16T05:00:00Z");

const lecteur = (api = apiFactice(), lireCle: (chemin: string) => string = () => CLE) =>
  creerAppStoreConnect({ acces: ACCES, fetch: api.fetch, lireCle, instant: () => INSTANT });
const decoder = (morceau: string) => JSON.parse(Buffer.from(morceau, "base64url").toString("utf8"));

describe("le jeton d'App Store Connect", () => {
  it("est un JWT ES256 signé par la clé, pour l'audience d'App Store Connect, valable 20 minutes au plus", () => {
    const [tete, charge, signature] = jetonAppStore(ACCES, CLE, INSTANT).split(".");
    expect(decoder(tete)).toEqual({ alg: "ES256", kid: ACCES.keyId, typ: "JWT" });
    const c = decoder(charge);
    expect(c).toMatchObject({ iss: ACCES.issuerId, aud: "appstoreconnect-v1", iat: INSTANT / 1000 });
    expect(c.exp).toBeGreaterThan(c.iat);
    expect(c.exp - c.iat).toBeLessThanOrEqual(20 * 60);
    const signee = Buffer.from(`${tete}.${charge}`);
    expect(verify("sha256", signee, { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url"))).toBe(true);
  });
});

describe("la lecture d'un tableau de rapport", () => {
  it("lit les colonnes par leur nom, séparées par des tabulations ou des virgules, sans tenir compte de la casse", () => {
    expect(lireTableau("Date\tCounts\n2026-12-14\t3\n")).toEqual([{ date: "2026-12-14", counts: "3" }]);
    expect(lireTableau("Date,Unique Counts\r\n2026-12-14,7\r\n")).toEqual([{ date: "2026-12-14", "unique counts": "7" }]);
  });
});

describe("le lecteur d'App Store Connect", () => {
  it("lit les trois rapports Standard de la demande continue, jour par jour, à partir du jour demandé", async () => {
    const lignes = await lecteur().lire("2026-12-12");
    expect(lignes.decouverte).toEqual([
      { date: "2026-12-12", evenement: "Page view", typeDePage: "Product page", comptes: 40, comptesUniques: 31 },
      { date: "2026-12-12", evenement: "Impression", typeDePage: "Search", comptes: 300, comptesUniques: 220 },
      { date: "2026-12-13", evenement: "Page view", typeDePage: "Product page", comptes: 44, comptesUniques: 35 },
      { date: "2026-12-14", evenement: "Page view", typeDePage: "Product page", comptes: 25, comptesUniques: 20 },
    ]);
    expect(lignes.telechargements).toEqual([
      { date: "2026-12-13", typeDeTelechargement: "First-time download", typeDePage: "Product page", comptes: 9 },
      { date: "2026-12-13", typeDeTelechargement: "First-time download", typeDePage: "Search", comptes: 3 },
      { date: "2026-12-14", typeDeTelechargement: "Redownload", typeDePage: "Product page", comptes: 2 },
    ]);
    // La date du fichier des plantages est écrite MM/JJ/AAAA : elle est rendue AAAA-MM-JJ.
    expect(lignes.plantages).toEqual([{ date: "2026-12-13", version: "1.5.1", plantages: 6 }]);
  });

  it("garde, pour un jour publié deux fois, les seules lignes de la dernière instance : Apple corrige ses chiffres", async () => {
    const lignes = await lecteur().lire("2026-12-13");
    expect(lignes.decouverte.filter((l) => l.date === "2026-12-13")).toEqual([
      { date: "2026-12-13", evenement: "Page view", typeDePage: "Product page", comptes: 44, comptesUniques: 35 },
    ]);
  });

  it("ne télécharge pas une instance traitée avant le jour demandé, ni les rapports Detailed ou Expanded", async () => {
    const api = apiFactice();
    await lecteur(api).lire("2026-12-12");
    const urls = api.appels.map((a) => a.url);
    expect(urls.some((u) => u.includes("inst-d0"))).toBe(false);
    expect(urls.some((u) => u.includes("r-decouverte-detail") || u.includes("r-plantages-etendu"))).toBe(false);
    // Les rapports se lisent sur deux pages : la seconde a bien été suivie (les plantages y sont).
    expect(urls.some((u) => u.includes("r-plantages/instances"))).toBe(true);
  });

  it("n'envoie le jeton qu'à l'API, jamais au lien de téléchargement présigné", async () => {
    const api = apiFactice();
    await lecteur(api).lire("2026-12-12");
    for (const appel of api.appels) {
      if (appel.url.startsWith("https://api.appstoreconnect.apple.com/")) expect(appel.autorisation).toMatch(/^Bearer /);
      else expect(appel.autorisation).toBeNull();
    }
    expect(api.appels.every((a) => a.methode === "GET")).toBe(true);
  });

  it("dit l'état de la demande continue et les rapports qu'elle publie", async () => {
    expect(await lecteur().inspecter()).toEqual({
      demande: "active",
      rapports: { decouverte: true, telechargements: true, plantages: true },
    });
    expect(await lecteur(apiFactice({ demandes: [] })).inspecter()).toEqual({
      demande: "absente",
      rapports: { decouverte: false, telechargements: false, plantages: false },
    });
    expect((await lecteur(apiFactice({ demandes: [{ id: "demande-1", arretee: true }] })).inspecter()).demande).toBe("arretee");
  });

  it("échoue en disant quoi faire quand la demande continue manque ou a été arrêtée par Apple", async () => {
    await expect(lecteur(apiFactice({ demandes: [] })).lire("2026-12-12")).rejects.toThrow(/pnpm appstore:demander/);
    await expect(lecteur(apiFactice({ demandes: [{ id: "demande-1", arretee: true }] })).lire("2026-12-12")).rejects.toThrow(
      /arrêtée par Apple.*pnpm appstore:demander/,
    );
  });

  it("échoue sur un fichier dont la somme de contrôle ne correspond pas", async () => {
    await expect(lecteur(apiFactice({ fausseSomme: true })).lire("2026-12-12")).rejects.toThrow(/somme de contrôle/);
  });

  it("échoue sans jamais écrire la clé, son chemin ni le jeton dans le message", async () => {
    const refus = await lecteur(apiFactice({ statut: 401 })).lire("2026-12-12").catch((e: Error) => e.message);
    expect(refus).toMatch(/401/);
    const illisible = await lecteur(apiFactice(), () => {
      throw new Error(`ENOENT: no such file or directory, open '${ACCES.cheminCle}'`);
    })
      .lire("2026-12-12")
      .catch((e: Error) => e.message);
    expect(illisible).toMatch(/clé App Store Connect est illisible/);
    for (const message of [refus, illisible]) {
      expect(message).not.toContain(ACCES.cheminCle);
      expect(message).not.toContain("AuthKey");
      expect(message).not.toContain(CLE.split("\n")[1]);
      expect(message).not.toMatch(/Bearer|eyJ/);
    }
  });

  it("fait la demande continue une seule fois : il réutilise une demande active, sinon il la crée", async () => {
    const api = apiFactice();
    expect(await lecteur(api).demander()).toBe("existante");
    expect(api.appels.some((a) => a.methode === "POST")).toBe(false);

    const neuve = apiFactice({ demandes: [{ id: "demande-1", arretee: true }] });
    expect(await lecteur(neuve).demander()).toBe("creee");
    const post = neuve.appels.find((a) => a.methode === "POST");
    expect(post?.url).toBe("https://api.appstoreconnect.apple.com/v1/analyticsReportRequests");
    expect(JSON.parse(post?.corps ?? "{}")).toEqual({
      data: {
        type: "analyticsReportRequests",
        attributes: { accessType: "ONGOING" },
        relationships: { app: { data: { type: "apps", id: ACCES.appId } } },
      },
    });
  });
});

describe("les garde-fous du lecteur d'App Store Connect (revue de sécurité)", () => {
  const API = "https://api.appstoreconnect.apple.com";
  type Reponse = (url: URL, init?: RequestInit) => Response | Promise<Response> | null;
  /** L'API factice, dont certaines réponses sont remplacées ; chaque appel est noté, avec son signal. */
  function apiModifiee(remplacer: Reponse) {
    const base = apiFactice();
    const appels: { url: string; signal: AbortSignal | null | undefined }[] = [];
    const fetch = (async (entree: string | URL | Request, init?: RequestInit) => {
      appels.push({ url: String(entree), signal: init?.signal });
      return (await remplacer(new URL(String(entree)), init)) ?? base.fetch(entree, init);
    }) as typeof globalThis.fetch;
    return { fetch, appels };
  }
  const lecteurSur = (api: { fetch: typeof globalThis.fetch }, options: Partial<Parameters<typeof creerAppStoreConnect>[0]> = {}) =>
    creerAppStoreConnect({ acces: ACCES, fetch: api.fetch, lireCle: () => CLE, instant: () => INSTANT, ...options });
  const echec = (promesse: Promise<unknown>) =>
    promesse.then(
      () => null,
      (e: unknown) => e as Error,
    );
  const segmentVers = (url: string, octets: Buffer) =>
    Response.json({ data: [{ type: "analyticsReportSegments", id: "seg", attributes: { url, sizeInBytes: octets.length } }], links: {} });

  it("pose un délai sur chaque appel, et dit un appel trop long par une phrase fixe", async () => {
    const api = apiModifiee(() => null);
    await lecteurSur(api).lire("2026-12-12");
    expect(api.appels.length).toBeGreaterThan(0);
    for (const appel of api.appels) expect(appel.signal, appel.url).toBeInstanceOf(AbortSignal);

    const muette = apiModifiee((_, init) => new Promise((_r, rejeter) => init?.signal?.addEventListener("abort", () => rejeter(init.signal!.reason))));
    const e = await echec(lecteurSur(muette, { delaiMs: 5 }).lire("2026-12-12"));
    expect(e).toBeInstanceOf(ErreurAffichable);
    expect(e?.message).toBe("App Store Connect ne répond pas dans le délai.");
  });

  it("ne suit une page suivante que sur l'adresse de l'API d'Apple", async () => {
    const api = apiModifiee((url) =>
      /\/reports$/.test(url.pathname) && url.origin === API
        ? Response.json({ data: [], links: { next: "https://ailleurs.invalid/v1/vol" } })
        : null,
    );
    const e = await echec(lecteurSur(api).lire("2026-12-12"));
    expect(e).toBeInstanceOf(ErreurAffichable);
    expect(e?.message).toBe("App Store Connect a renvoyé une page suivante hors de son adresse : lecture arrêtée.");
    expect(api.appels.some((a) => a.url.includes("ailleurs.invalid"))).toBe(false);
  });

  it("s'arrête après 50 pages d'une même liste", async () => {
    let n = 0;
    const api = apiModifiee((url) =>
      /\/reports$/.test(url.pathname) ? Response.json({ data: [], links: { next: `${API}${url.pathname}?cursor=${++n}` } }) : null,
    );
    const e = await echec(lecteurSur(api).lire("2026-12-12"));
    expect(e?.message).toBe("App Store Connect renvoie plus de 50 pages : lecture arrêtée.");
    expect(api.appels.filter((a) => a.url.includes("/reports")).length).toBe(50);
  });

  it("ne télécharge un segment qu'en https", async () => {
    const api = apiModifiee((url) => (/\/segments$/.test(url.pathname) ? segmentVers("http://telechargement.invalid/x.csv.gz", Buffer.from("")) : null));
    const e = await echec(lecteurSur(api).lire("2026-12-12"));
    expect(e?.message).toBe("Un lien de téléchargement d’Apple n’est pas en https : lecture arrêtée.");
    expect(api.appels.some((a) => a.url.startsWith("http://"))).toBe(false);
  });

  it("borne la taille d'un téléchargement, puis celle de son contenu décompressé", async () => {
    const trop = apiModifiee((url) => (url.hostname === "telechargement.invalid" ? new Response(new Uint8Array(4096)) : null));
    const e = await echec(lecteurSur(trop, { limites: { telechargementOctets: 1024, decompresseOctets: 4096 } }).lire("2026-12-12"));
    expect(e?.message).toBe("Un rapport d’Apple dépasse la taille admise : lecture arrêtée.");

    const bombe = gzipSync(Buffer.alloc(1_000_000));
    const gonfle = apiModifiee((url) => (url.hostname === "telechargement.invalid" ? new Response(new Uint8Array(bombe)) : null));
    const e2 = await echec(lecteurSur(gonfle, { limites: { telechargementOctets: 1_000_000, decompresseOctets: 64 * 1024 } }).lire("2026-12-12"));
    expect(e2?.message).toBe("Un rapport d’Apple dépasse la taille admise : lecture arrêtée.");
  });

  it("dit une panne du réseau, une réponse illisible ou un gzip abîmé par une phrase fixe, jamais le message brut", async () => {
    const reseau = apiModifiee(() => {
      throw new TypeError("fetch failed: getaddrinfo ENOTFOUND api.appstoreconnect.apple.com Bearer eyJfictif");
    });
    const illisible = apiModifiee((url) => (url.origin === API ? new Response("<html>pas du JSON</html>", { status: 200 }) : null));
    const abime = apiModifiee((url) =>
      url.hostname === "telechargement.invalid" ? new Response(new Uint8Array([0x1f, 0x8b, 0x08, 0, 1, 2, 3])) : null,
    );
    const messages = [
      ["App Store Connect est injoignable (réseau).", await echec(lecteurSur(reseau).lire("2026-12-12"))],
      ["App Store Connect a répondu dans une forme inattendue.", await echec(lecteurSur(illisible).lire("2026-12-12"))],
      ["Un rapport d’Apple est illisible (gzip).", await echec(lecteurSur(abime).lire("2026-12-12"))],
    ] as const;
    for (const [attendu, e] of messages) {
      expect(e).toBeInstanceOf(ErreurAffichable);
      expect(e?.message).toBe(attendu);
    }
    expect(await echec(lecteurSur(reseau).inspecter())).toBeInstanceOf(ErreurAffichable);
    expect(await echec(lecteurSur(reseau).demander())).toBeInstanceOf(ErreurAffichable);
  });
});
