// Couche données : le lecteur de l'export de la Play Console (lot 8, critère 1). Les rapports groupés vivent dans le
// bucket Cloud Storage du compte développeur, en CSV mensuels UTF-16. Les tests n'appellent jamais Google : un fetch
// factice sert les réponses écrites à la main de _test/fixtures/google-play/.
import { describe, expect, it } from "vitest";
import { ErreurGoogle } from "@/data/jeton-google";
import { lireExport, moisALire, normaliserBucket } from "@/data/sources/google-play-export";
import { BUCKET, CSV, JOURS_ATTENDUS, OBJETS, PAQUET } from "../../fixtures/google-play/export";

const utf16le = (texte: string) => new Uint8Array(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(texte, "utf16le")]));
const LISTE = `https://storage.googleapis.com/storage/v1/b/${BUCKET}/o`;

type Bucket = { objets: string[]; csv: Record<string, string>; parPage?: number; statut?: number };

/** Un faux Cloud Storage : la liste des objets (par pages, selon le préfixe), et le contenu de chacun (alt=media). */
function cloudStorage({ objets, csv, parPage = 1000, statut }: Bucket) {
  const appels: { url: URL; autorisation: string | null }[] = [];
  const f = (async (entree: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(entree));
    appels.push({ url, autorisation: new Headers(init?.headers).get("authorization") });
    if (statut) return Response.json({ error: { code: statut, message: `refusé pour ${BUCKET}` } }, { status: statut });
    if (url.href.startsWith(`${LISTE}/`) && url.searchParams.get("alt") === "media") {
      const nom = decodeURIComponent(url.pathname.slice(`/storage/v1/b/${BUCKET}/o/`.length));
      return nom in csv ? new Response(utf16le(csv[nom])) : Response.json({ error: { code: 404 } }, { status: 404 });
    }
    if (url.origin + url.pathname === LISTE) {
      const choisis = objets.filter((o) => o.startsWith(url.searchParams.get("prefix") ?? ""));
      const debut = Number(url.searchParams.get("pageToken") ?? 0);
      const page = choisis.slice(debut, debut + parPage).map((name) => ({ name }));
      const suite = debut + parPage < choisis.length ? { nextPageToken: String(debut + parPage) } : {};
      return Response.json({ kind: "storage#objects", ...(page.length ? { items: page } : {}), ...suite });
    }
    return Response.json({ error: { code: 404 } }, { status: 404 });
  }) as typeof fetch;
  return { f, appels };
}

const lire = (bucket: Bucket, mois = ["202611", "202612"]) => {
  const { f, appels } = cloudStorage(bucket);
  return { lecture: lireExport({ bucket: BUCKET, paquet: PAQUET, mois, jeton: async () => "jeton-fictif", fetch: f }), appels };
};

describe("ce que le relevé demande au bucket", () => {
  it("lit les mois qui couvrent les 90 derniers jours", () => {
    expect(moisALire("2026-12-16", 90)).toEqual(["202609", "202610", "202611", "202612"]);
    expect(moisALire("2026-03-01", 90)).toEqual(["202512", "202601", "202602", "202603"]);
  });

  it("accepte le bucket copié de la Play Console, avec ou sans gs:// et son chemin", () => {
    expect(normaliserBucket(`gs://${BUCKET}/stats/installs/`)).toBe(BUCKET);
    expect(normaliserBucket(` ${BUCKET} `)).toBe(BUCKET);
  });
});

describe("l'export de la Play Console", () => {
  it("rend, jour par jour, les installations, les vues de la fiche et les installations depuis la fiche", async () => {
    const { lecture } = lire({ objets: OBJETS, csv: CSV });
    const resultat = await lecture;
    expect(resultat.jours).toEqual(JOURS_ATTENDUS);
    expect(resultat.fichiers).toEqual({ installations: 2, fiche: 2 });
  });

  it("ne lit que le fichier d'ensemble des installations et la fiche par pays, pour les mois demandés", async () => {
    const { lecture, appels } = lire({ objets: OBJETS, csv: CSV });
    await lecture;
    const telecharges = appels
      .filter((a) => a.url.searchParams.get("alt") === "media")
      .map((a) => decodeURIComponent(a.url.pathname.split("/o/")[1]))
      .sort();
    expect(telecharges).toEqual(Object.keys(CSV).sort());
    const prefixes = appels.filter((a) => !a.url.searchParams.has("alt")).map((a) => a.url.searchParams.get("prefix"));
    expect(new Set(prefixes)).toEqual(
      new Set([`stats/installs/installs_${PAQUET}_`, `stats/store_performance/store_performance_${PAQUET}_`]),
    );
  });

  it("envoie le jeton à chaque appel", async () => {
    const { lecture, appels } = lire({ objets: OBJETS, csv: CSV });
    await lecture;
    expect(appels.length).toBeGreaterThan(0);
    for (const a of appels) expect(a.autorisation).toBe("Bearer jeton-fictif");
  });

  it("suit les pages de la liste des objets", async () => {
    const { lecture, appels } = lire({ objets: OBJETS, csv: CSV, parPage: 2 });
    expect((await lecture).jours).toEqual(JOURS_ATTENDUS);
    expect(appels.some((a) => a.url.searchParams.get("pageToken") === "2")).toBe(true);
  });

  it("rend aucun jour, sans erreur, quand la Play Console n'a encore déposé aucun fichier", async () => {
    const { lecture } = lire({ objets: [], csv: {} });
    expect(await lecture).toEqual({ jours: [], fichiers: { installations: 0, fiche: 0 } });
  });

  it("nomme la colonne absente, sans nommer le bucket ni le paquet", async () => {
    const nom = `stats/installs/installs_${PAQUET}_202612_overview.csv`;
    const csv = { ...CSV, [nom]: CSV[nom].replace("Daily User Installs", "Daily Installs") };
    const { lecture } = lire({ objets: OBJETS, csv });
    await expect(lecture).rejects.toMatchObject({ cas: "forme_inattendue" });
    await expect(lecture).rejects.toThrow("Daily User Installs");
    await expect(lecture).rejects.not.toThrow(PAQUET);
  });

  it("dit le bucket refusé sans le nommer", async () => {
    const { lecture } = lire({ objets: OBJETS, csv: CSV, statut: 403 });
    await expect(lecture).rejects.toMatchObject({ cas: "acces_refuse", statut: 403 });
    await expect(lecture).rejects.not.toThrow(BUCKET);
  });
});

describe("les garde-fous de l'export (revue de sécurité)", () => {
  it("s'arrête après 50 pages de la liste des objets", async () => {
    const objets = Array.from({ length: 120 }, (_, i) => `stats/installs/installs_${PAQUET}_${String(i).padStart(6, "0")}_overview.csv`);
    const { lecture, appels } = lire({ objets, csv: {}, parPage: 1 });
    const e = (await lecture.catch((x: unknown) => x)) as ErreurGoogle;
    expect(e).toBeInstanceOf(ErreurGoogle);
    expect(e.message).toBe("Google a répondu dans une forme inattendue. Plus de 50 pages : lecture arrêtée.");
    expect(appels.filter((a) => a.url.searchParams.get("prefix")?.startsWith("stats/installs/")).length).toBe(50);
  });

  it("borne la taille d'un fichier téléchargé", async () => {
    const { f } = cloudStorage({ objets: OBJETS, csv: CSV });
    const e = (await lireExport({ bucket: BUCKET, paquet: PAQUET, mois: ["202611", "202612"], jeton: async () => "j", fetch: f, tailleMax: 16 }).catch(
      (x: unknown) => x,
    )) as ErreurGoogle;
    expect(e).toBeInstanceOf(ErreurGoogle);
    expect(e.message).toBe("Google a répondu dans une forme inattendue. Un fichier de la Play Console dépasse la taille admise.");
  });
});
