// Couche données : le lecteur d'App Store Connect (lot 7). Jamais le réseau : un fetch factice rend des réponses écrites
// à la main, à la forme de celles d'Apple (_test/fixtures/app-store.ts). La clé de signature est tirée pour le test.
import { generateKeyPairSync, verify } from "node:crypto";
import { describe, expect, it } from "vitest";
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
