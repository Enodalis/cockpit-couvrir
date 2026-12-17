// Couche données : le lecteur d'Android vitals (lot 8, critère 2), par la Google Play Developer Reporting API. Les
// plantages et les blocages (ANR) sont des nombres de rapports d'erreur par jour. Un jour qu'Android vitals couvre sans
// rapport compte 0 : sa fraîcheur dit quels jours il couvre. Les tests n'appellent jamais Google.
import { describe, expect, it } from "vitest";
import { ErreurGoogle } from "@/data/jeton-google";
import { lireAndroidVitals } from "@/data/sources/google-play-vitals";
import { FRAICHEUR, FRAICHEUR_VIDE, PAGES } from "../../fixtures/google-play/vitals";

const PAQUET = "com.example.cockpit";
const RACINE = `https://playdeveloperreporting.googleapis.com/v1beta1/apps/${PAQUET}/errorCountMetricSet`;

function reporting({ fraicheur = FRAICHEUR, pages = PAGES, statut }: { fraicheur?: object; pages?: object[]; statut?: number } = {}) {
  const appels: { url: string; methode: string; corps: Record<string, unknown> | null; autorisation: string | null }[] = [];
  const f = (async (entree: string | URL | Request, init?: RequestInit) => {
    const corps = init?.body ? JSON.parse(String(init.body)) : null;
    appels.push({ url: String(entree), methode: init?.method ?? "GET", corps, autorisation: new Headers(init?.headers).get("authorization") });
    if (statut) return Response.json({ error: { code: statut, message: `refusé pour ${PAQUET}` } }, { status: statut });
    if (String(entree) === RACINE) return Response.json(fraicheur);
    if (String(entree) === `${RACINE}:query`) return Response.json(pages[corps?.pageToken ? 1 : 0]);
    return Response.json({ error: { code: 404 } }, { status: 404 });
  }) as typeof fetch;
  return { f, appels };
}

const lire = (o?: Parameters<typeof reporting>[0]) => {
  const { f, appels } = reporting(o);
  return { lecture: lireAndroidVitals({ paquet: PAQUET, jeton: async () => "jeton-fictif", fetch: f, jours: 30 }), appels };
};

describe("Android vitals", () => {
  it("demande d'abord la fraîcheur, puis les rapports d'erreur des 30 jours couverts, par type", async () => {
    const { lecture, appels } = lire();
    await lecture;
    expect(appels[0]).toMatchObject({ url: RACINE, methode: "GET", autorisation: "Bearer jeton-fictif" });
    expect(appels[1]).toMatchObject({ url: `${RACINE}:query`, methode: "POST", autorisation: "Bearer jeton-fictif" });
    const LA = { id: "America/Los_Angeles" };
    expect(appels[1].corps).toEqual({
      timelineSpec: {
        aggregationPeriod: "DAILY",
        startTime: { year: 2026, month: 11, day: 15, timeZone: LA },
        endTime: { year: 2026, month: 12, day: 15, timeZone: LA },
      },
      dimensions: ["reportType"],
      metrics: ["errorReportCount"],
      pageSize: 1000,
    });
  });

  it("suit les pages de la réponse", async () => {
    const { lecture, appels } = lire();
    await lecture;
    expect(appels).toHaveLength(3);
    expect(appels[2].corps).toMatchObject({ pageToken: "page-2", metrics: ["errorReportCount"] });
  });

  it("rend chaque jour couvert : les plantages (CRASH), les blocages (ANR), 0 un jour sans rapport", async () => {
    const { jours } = await lire().lecture;
    expect(jours).toHaveLength(30);
    expect(jours[0]).toEqual({ jour: "2026-11-15", plantages: 0, blocages: 0 });
    expect(jours.at(-1)).toEqual({ jour: "2026-12-14", plantages: 3, blocages: 0 });
    expect(jours.find((j) => j.jour === "2026-11-16")).toEqual({ jour: "2026-11-16", plantages: 2, blocages: 0 });
    expect(jours.find((j) => j.jour === "2026-12-03")).toEqual({ jour: "2026-12-03", plantages: 1, blocages: 1 });
    // L'erreur non fatale du 10 déc. n'est ni un plantage ni un blocage.
    expect(jours.find((j) => j.jour === "2026-12-10")).toEqual({ jour: "2026-12-10", plantages: 0, blocages: 0 });
  });

  it("rend aucun jour quand Android vitals n'a encore rien publié, sans requête", async () => {
    const { lecture, appels } = lire({ fraicheur: FRAICHEUR_VIDE });
    expect(await lecture).toEqual({ jours: [] });
    expect(appels).toHaveLength(1);
  });

  it("dit l'API non activée sans nommer le paquet", async () => {
    const refus = (async () =>
      Response.json(
        { error: { code: 403, message: `Google Play Developer Reporting API has not been used in project 123 (${PAQUET}).`, status: "PERMISSION_DENIED" } },
        { status: 403 },
      )) as typeof fetch;
    const lecture = lireAndroidVitals({ paquet: PAQUET, jeton: async () => "jeton-fictif", fetch: refus, jours: 30 });
    await expect(lecture).rejects.toMatchObject({ cas: "api_non_activee", statut: 403 });
    await expect(lecture).rejects.not.toThrow(PAQUET);
  });
});

describe("les garde-fous d'Android vitals (revue de sécurité)", () => {
  it("s'arrête après 50 pages de la réponse", async () => {
    let requetes = 0;
    const f = (async (entree: string | URL | Request) => {
      if (String(entree) === RACINE) return Response.json(FRAICHEUR);
      requetes++;
      return Response.json({ rows: [], nextPageToken: `page-${requetes}` });
    }) as typeof fetch;
    const e = (await lireAndroidVitals({ paquet: PAQUET, jeton: async () => "j", fetch: f, jours: 30 }).catch((x: unknown) => x)) as ErreurGoogle;
    expect(e).toBeInstanceOf(ErreurGoogle);
    expect(e.message).toBe("Google a répondu dans une forme inattendue. Plus de 50 pages : lecture arrêtée.");
    expect(requetes).toBe(50);
  });
});
