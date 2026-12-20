// Des réponses d'App Store Connect écrites à la main, à la forme de celles que décrit la documentation d'Apple (API des
// rapports d'analyse) : jamais collées d'une vraie réponse. Identifiants, noms et chiffres sont fictifs.
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

/** Un accès fictif : aucun de ces identifiants n'existe. */
export const ACCES = {
  issuerId: "emetteur-fictif-0000",
  keyId: "CLEFICTIVE",
  appId: "1000000000",
  cheminCle: "/chemin/fictif/AuthKey_FICTIVE.p8",
};

const API = "https://api.appstoreconnect.apple.com";
const TELECHARGEMENT = "https://telechargement.invalid";

const tsv = (lignes: string[][]) => lignes.map((l) => l.join("\t")).join("\n") + "\n";
const APPLI = ["Appli fictive", "1000000000"];

const TETE_DECOUVERTE = ["Date", "App Name", "App Apple Identifier", "Event", "Page Type", "Source Type", "Engagement Type", "Device", "Platform Version", "Territory", "Counts", "Unique Counts"];
const TETE_TELECHARGEMENTS = ["Date", "App Name", "App Apple Identifier", "Download Type", "App Version", "Device", "Platform Version", "Source Type", "Page Type", "Pre-Order", "Territory", "Counts"];
const TETE_PLANTAGES = ["Date", "App Name", "App Apple Identifier", "App Version", "Device", "Platform Version", "Crashes", "Unique Devices"];

/** Les fichiers des instances quotidiennes. Le 13 déc. est publié deux fois : la seconde instance le corrige. */
export const FICHIERS: Record<string, string> = {
  "inst-d1": tsv([
    TETE_DECOUVERTE,
    ["2026-12-12", ...APPLI, "Page view", "Product page", "App Store search", "", "iPhone", "iOS 18.2", "FR", "40", "31"],
    ["2026-12-12", ...APPLI, "Impression", "Search", "App Store search", "", "iPhone", "iOS 18.2", "FR", "300", "220"],
    ["2026-12-13", ...APPLI, "Page view", "Product page", "App Store browse", "", "iPhone", "iOS 18.2", "FR", "10", "9"],
  ]),
  "inst-d2": tsv([
    TETE_DECOUVERTE,
    ["2026-12-13", ...APPLI, "Page view", "Product page", "App Store browse", "", "iPhone", "iOS 18.2", "FR", "44", "35"],
    ["2026-12-14", ...APPLI, "Page view", "Product page", "Web referrer", "", "iPad", "iPadOS 18.1", "BE", "25", "20"],
  ]),
  "inst-d0": tsv([TETE_DECOUVERTE, ["2026-10-31", ...APPLI, "Page view", "Product page", "Web referrer", "", "iPhone", "iOS 18.0", "FR", "5", "5"]]),
  "inst-t1": tsv([
    TETE_TELECHARGEMENTS,
    ["2026-12-13", ...APPLI, "First-time download", "1.5.1", "iPhone", "iOS 18.2", "App Store search", "Product page", "No", "FR", "9"],
    ["2026-12-13", ...APPLI, "First-time download", "1.5.1", "iPhone", "iOS 18.2", "App Store search", "Search", "No", "FR", "3"],
    ["2026-12-14", ...APPLI, "Redownload", "1.5.1", "iPhone", "iOS 18.2", "App Store browse", "Product page", "No", "FR", "2"],
  ]),
  // Les dates d'un fichier peuvent aussi s'écrire MM/JJ/AAAA.
  "inst-p1": tsv([TETE_PLANTAGES, ["12/13/2026", ...APPLI, "1.5.1", "iPhone", "iOS 18.2", "6", "5"]]),
};

const md5 = (octets: Buffer) => createHash("md5").update(octets).digest("hex");
const gz = (id: string) => gzipSync(Buffer.from(FICHIERS[id], "utf8"));

type Rapport = { id: string; name: string; category: string };
/**
 * Les rapports de la demande, sous les noms qu'Apple publie (relevés sur App Store Connect le 20/12/2026) : chacun
 * existe aussi en « Detailed » ou « Expanded ».
 */
const RAPPORTS: Rapport[] = [
  { id: "r-decouverte", name: "App Store Discovery and Engagement Standard", category: "APP_STORE_ENGAGEMENT" },
  { id: "r-decouverte-detail", name: "App Store Discovery and Engagement Detailed", category: "APP_STORE_ENGAGEMENT" },
  { id: "r-telechargements-detail", name: "App Downloads Detailed", category: "COMMERCE" },
  { id: "r-telechargements", name: "App Downloads Standard", category: "COMMERCE" },
  { id: "r-plantages", name: "App Crashes", category: "APP_USAGE" },
  { id: "r-plantages-etendu", name: "App Crashes Expanded", category: "PERFORMANCE" },
];
const INSTANCES: Record<string, { id: string; processingDate: string }[]> = {
  "r-decouverte": [
    { id: "inst-d2", processingDate: "2026-12-14" },
    { id: "inst-d0", processingDate: "2026-11-01" },
    { id: "inst-d1", processingDate: "2026-12-13" },
  ],
  "r-telechargements": [{ id: "inst-t1", processingDate: "2026-12-14" }],
  "r-plantages": [{ id: "inst-p1", processingDate: "2026-12-14" }],
};

export type Appel = { url: string; methode: string; autorisation: string | null; corps: string | null };

/**
 * Une API factice. `demandes` : les demandes de rapports continues de l'app ; `fausseSomme` : un segment dont la somme
 * de contrôle ne correspond pas ; `statut` : un code d'erreur rendu à chaque appel de l'API.
 */
export function apiFactice(
  options: { demandes?: { id: string; arretee: boolean }[]; fausseSomme?: boolean; statut?: number } = {},
) {
  const appels: Appel[] = [];
  const demandes = options.demandes ?? [{ id: "demande-1", arretee: false }];
  const json = (corps: unknown, statut = 200) =>
    new Response(JSON.stringify(corps), { status: statut, headers: { "content-type": "application/json" } });

  const repondre = (url: URL, methode: string): Response => {
    if (url.origin === TELECHARGEMENT) {
      const id = url.pathname.slice(1).replace(".csv.gz", "");
      return new Response(new Uint8Array(gz(id)), { status: 200 });
    }
    if (options.statut) {
      return json({ errors: [{ status: String(options.statut), code: "NOT_AUTHORIZED", title: "Authentication credentials are missing or invalid." }] }, options.statut);
    }
    const p = url.pathname;
    if (p === `/v1/apps/${ACCES.appId}/analyticsReportRequests` && methode === "GET") {
      return json({
        data: demandes.map((d) => ({
          type: "analyticsReportRequests",
          id: d.id,
          attributes: { accessType: "ONGOING", stoppedDueToInactivity: d.arretee },
        })),
        links: { self: url.href },
      });
    }
    if (p === "/v1/analyticsReportRequests" && methode === "POST") {
      return json({ data: { type: "analyticsReportRequests", id: "demande-neuve", attributes: { accessType: "ONGOING", stoppedDueToInactivity: false } } }, 201);
    }
    const rapports = p.match(/^\/v1\/analyticsReportRequests\/([^/]+)\/reports$/);
    if (rapports) {
      // Deux pages : la seconde se suit par `links.next`.
      const page = url.searchParams.get("cursor") === "2" ? 2 : 1;
      const morceau = page === 1 ? RAPPORTS.slice(0, 3) : RAPPORTS.slice(3);
      return json({
        data: morceau.map((r) => ({ type: "analyticsReports", id: r.id, attributes: { name: r.name, category: r.category } })),
        links: { self: url.href, ...(page === 1 ? { next: `${API}${p}?cursor=2` } : {}) },
      });
    }
    const instances = p.match(/^\/v1\/analyticsReports\/([^/]+)\/instances$/);
    if (instances) {
      return json({
        data: (INSTANCES[instances[1]] ?? []).map((i) => ({
          type: "analyticsReportInstances",
          id: i.id,
          attributes: { granularity: url.searchParams.get("filter[granularity]"), processingDate: i.processingDate },
        })),
        links: { self: url.href },
      });
    }
    const segments = p.match(/^\/v1\/analyticsReportInstances\/([^/]+)\/segments$/);
    if (segments) {
      const id = segments[1];
      const octets = gz(id);
      return json({
        data: [
          {
            type: "analyticsReportSegments",
            id: `seg-${id}`,
            attributes: {
              url: `${TELECHARGEMENT}/${id}.csv.gz`,
              checksum: options.fausseSomme ? "0".repeat(32) : md5(octets),
              sizeInBytes: octets.length,
            },
          },
        ],
        links: { self: url.href },
      });
    }
    return json({ errors: [{ status: "404", code: "NOT_FOUND" }] }, 404);
  };

  const fetch = async (entree: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(entree));
    const methode = init?.method ?? "GET";
    const entetes = new Headers(init?.headers);
    appels.push({ url: url.href, methode, autorisation: entetes.get("authorization"), corps: init?.body ? String(init.body) : null });
    return repondre(url, methode);
  };
  return { fetch: fetch as typeof globalThis.fetch, appels };
}
