// Couche données : la vraie source Google Play (lot 8). Un jeton, deux lectures : l'export de la Play Console (le
// bucket) et Android vitals. La vérification de la propriétaire lit chaque étape à part, pour dire laquelle manque. Les
// tests n'appellent jamais Google : un fetch factice sert les réponses écrites à la main, la clé est générée ici.
import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ErreurGoogle } from "@/data/jeton-google";
import { creerGooglePlay } from "@/data/sources/google-play";
import { BUCKET, CSV, JOURS_ATTENDUS, OBJETS, PAQUET } from "../../fixtures/google-play/export";
import { FRAICHEUR, PAGES } from "../../fixtures/google-play/vitals";

const CLE = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const COMPTE = { adresse: "cockpit-releve@example.com", cle: CLE };
const ACCES = { cheminCompte: "/hors/du/depot/compte.json", paquet: PAQUET, bucket: BUCKET };
const DEMANDE = { depuis: "2026-11-20", jusquAu: "2026-12-16", joursAndroidVitals: 30 };
const utf16le = (texte: string) => new Uint8Array(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(texte, "utf16le")]));
const REPORTING = `https://playdeveloperreporting.googleapis.com/v1beta1/apps/${PAQUET}/errorCountMetricSet`;

type Refus = { jeton?: number; bucket?: number; reporting?: number };

/** Google, en factice : le point du jeton, Cloud Storage (liste et contenu) et la Reporting API. */
function google(refus: Refus = {}) {
  const appels: string[] = [];
  const f = (async (entree: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(entree));
    appels.push(url.origin + url.pathname);
    const refuse = (statut: number) => Response.json({ error: { code: statut, message: `refusé : ${BUCKET} ${PAQUET}` } }, { status: statut });
    if (url.href === "https://oauth2.googleapis.com/token") return refus.jeton ? refuse(refus.jeton) : Response.json({ access_token: "jeton-fictif" });
    if (url.hostname === "storage.googleapis.com") {
      if (refus.bucket) return refuse(refus.bucket);
      if (url.searchParams.get("alt") === "media") return new Response(utf16le(CSV[decodeURIComponent(url.pathname.split("/o/")[1])]));
      const prefixe = url.searchParams.get("prefix") ?? "";
      return Response.json({ items: OBJETS.filter((o) => o.startsWith(prefixe)).map((name) => ({ name })) });
    }
    if (refus.reporting) return refuse(refus.reporting);
    if (url.href === REPORTING) return Response.json(FRAICHEUR);
    return Response.json(PAGES[JSON.parse(String(init?.body)).pageToken ? 1 : 0]);
  }) as typeof fetch;
  return { f, appels };
}

const source = (refus: Refus = {}, chargerCompte = async () => COMPTE) => {
  const { f, appels } = google(refus);
  return { gp: creerGooglePlay({ acces: ACCES, fetch: f, maintenant: () => Date.UTC(2026, 11, 16, 5), chargerCompte }), appels };
};

describe("la source Google Play", () => {
  it("lit l'export des mois demandés et Android vitals, avec un seul jeton", async () => {
    const { gp, appels } = source();
    expect(gp.nom).toBe("google_play");
    const lignes = await gp.lire(DEMANDE);
    expect(lignes.export).toEqual(JOURS_ATTENDUS);
    expect(lignes.androidVitals).toHaveLength(30);
    expect(lignes.androidVitals.at(-1)).toEqual({ jour: "2026-12-14", plantages: 3, blocages: 0 });
    expect(appels.filter((a) => a.endsWith("/token"))).toHaveLength(1);
  });

  it("échoue d'une phrase du cockpit, sans nommer le bucket ni le paquet", async () => {
    const lecture = source({ bucket: 403 }).gp.lire(DEMANDE);
    await expect(lecture).rejects.toBeInstanceOf(ErreurGoogle);
    await expect(lecture).rejects.toMatchObject({ cas: "acces_refuse" });
    await expect(lecture).rejects.not.toThrow(BUCKET);
  });

  it("ne laisse sortir le message d'aucune autre erreur", async () => {
    const lecture = source({}, async () => {
      throw new Error(`ENOENT ${ACCES.cheminCompte}`);
    }).gp.lire(DEMANDE);
    await expect(lecture).rejects.toBeInstanceOf(ErreurGoogle);
    await expect(lecture).rejects.not.toThrow(ACCES.cheminCompte);
  });
});

describe("l'inspection de Google Play (pnpm verifier:googleplay)", () => {
  it("dit chaque étape lue : le compte, le jeton, l'export, Android vitals", async () => {
    const inspection = await source().gp.inspecter(DEMANDE);
    expect(inspection.compte).toEqual({ ok: true });
    expect(inspection.jeton).toEqual({ ok: true });
    expect(inspection.export).toEqual({ ok: true, jours: JOURS_ATTENDUS, fichiers: { installations: 2, fiche: 2 } });
    expect(inspection.androidVitals).toMatchObject({ ok: true });
    expect(inspection.androidVitals?.ok && inspection.androidVitals.jours).toHaveLength(30);
  });

  it("dit l'étape qui échoue et lit les autres : l'export refusé n'empêche pas Android vitals", async () => {
    const inspection = await source({ bucket: 403 }).gp.inspecter(DEMANDE);
    expect(inspection.export).toEqual({ ok: false, statut: 403, message: new ErreurGoogle("acces_refuse").message });
    expect(inspection.androidVitals).toMatchObject({ ok: true });
  });

  it("s'arrête au jeton refusé : sans jeton, rien d'autre ne se lit", async () => {
    const { gp, appels } = source({ jeton: 400 });
    const inspection = await gp.inspecter(DEMANDE);
    expect(inspection.compte).toEqual({ ok: true });
    expect(inspection.jeton).toMatchObject({ ok: false, statut: 400 });
    expect(inspection.export).toBeNull();
    expect(inspection.androidVitals).toBeNull();
    expect(appels).toHaveLength(1);
  });

  it("s'arrête au fichier illisible, sans en répéter le chemin", async () => {
    const inspection = await source({}, async () => {
      throw new ErreurGoogle("fichier_illisible");
    }).gp.inspecter(DEMANDE);
    expect(inspection).toEqual({
      compte: { ok: false, statut: null, message: new ErreurGoogle("fichier_illisible").message },
      jeton: null,
      export: null,
      androidVitals: null,
    });
  });
});

describe("le délai des appels de la source Google Play (revue de sécurité)", () => {
  it("pose un signal sur chaque appel : le jeton, l'export et Android vitals", async () => {
    const { f } = google();
    const signaux: (AbortSignal | null | undefined)[] = [];
    const espion = ((entree: string | URL | Request, init?: RequestInit) => {
      signaux.push(init?.signal);
      return f(entree, init);
    }) as typeof fetch;
    await creerGooglePlay({ acces: ACCES, fetch: espion, maintenant: () => Date.UTC(2026, 11, 16, 5), chargerCompte: async () => COMPTE }).lire(DEMANDE);
    expect(signaux.length).toBeGreaterThan(3);
    for (const s of signaux) expect(s).toBeInstanceOf(AbortSignal);
  });

  it("dit un appel trop long par une phrase fixe", async () => {
    const muet = ((_: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_r, rejeter) => init?.signal?.addEventListener("abort", () => rejeter(init.signal!.reason)))) as typeof fetch;
    const lecture = creerGooglePlay({ acces: ACCES, fetch: muet, maintenant: () => 0, chargerCompte: async () => COMPTE, delaiMs: 5 }).lire(DEMANDE);
    await expect(lecture).rejects.toMatchObject({ cas: "delai" });
  });
});
