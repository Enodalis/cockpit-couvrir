// Couche données : le lecteur de l'export de la Play Console (lot 8). Les rapports groupés vivent dans le bucket Cloud
// Storage du compte développeur (`pubsite_prod_rev_…`), en CSV mensuels UTF-16 que Google réécrit chaque jour (un jour y
// paraît 3 à 7 jours plus tard). Le relevé lit les mois qui couvrent les 90 derniers jours : l'historique est complet dès
// le premier relevé, et les corrections de Google sont toujours reprises.
//   - stats/installs/installs_<paquet>_<AAAAMM>_overview.csv : « Daily User Installs », les installations du jour ;
//   - stats/store_performance/store_performance_<paquet>_<AAAAMM>_country.csv : « Store listing visitors » et « Store
//     listing acquisitions », par pays, additionnés jour par jour (Google range les petits pays sous « Other »).
// Les colonnes se trouvent par leur nom. Aucun fichier : aucun jour, sans erreur (« Aucun rapport » pour l'écran).

import { decoderTexte, lireCsv } from "./csv";
import { ErreurGoogle, appelGoogle } from "../jeton-google";
import { DepassementDeTaille, PAGES_MAX, TAILLE_MAX_D_UN_TELECHARGEMENT, lireBorne } from "../reseau";

/** Un jour de l'export : ses installations, les visiteurs de la fiche et ceux d'entre eux qui ont installé l'app. */
export type JourDeLExport = { jour: string; installations: number; vuesFiche: number; installationsDepuisFiche: number };

/** Ce que l'export a donné, et le nombre de fichiers mensuels lus pour chaque rapport. */
export type LectureDeLExport = { jours: JourDeLExport[]; fichiers: { installations: number; fiche: number } };

const STORAGE = "https://storage.googleapis.com/storage/v1/b";

const RAPPORTS = {
  installations: { dossier: "stats/installs/installs_", suffixe: "_overview.csv" },
  fiche: { dossier: "stats/store_performance/store_performance_", suffixe: "_country.csv" },
} as const;

const COLONNES = {
  date: "Date",
  installations: "Daily User Installs",
  visiteurs: "Store listing visitors",
  acquisitions: "Store listing acquisitions",
} as const;

/** Le nom du bucket, tel que la Play Console le fait copier (« gs://pubsite_prod_rev_…/stats/… ») ou nu. */
export function normaliserBucket(valeur: string): string {
  return valeur.trim().replace(/^gs:\/\//, "").split("/")[0];
}

/** Les mois (AAAAMM) qui couvrent les `jours` derniers jours jusqu'à `aujourdhui` (AAAA-MM-JJ), du plus ancien au plus récent. */
export function moisALire(aujourdhui: string, jours = 90): string[] {
  const [a, m, j] = aujourdhui.split("-").map(Number);
  const debut = new Date(Date.UTC(a, m - 1, j - jours));
  const mois: string[] = [];
  for (let d = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth(), 1)); d <= new Date(Date.UTC(a, m - 1, 1)); d.setUTCMonth(d.getUTCMonth() + 1)) {
    mois.push(`${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return mois;
}

type Acces = { bucket: string; jeton: string; fetch: typeof fetch; tailleMax: number };

/** Une liste qui ne finit pas : la lecture s'arrête (revue de sécurité). */
export const tropDePages = () => new ErreurGoogle("forme_inattendue", undefined, `Plus de ${PAGES_MAX} pages : lecture arrêtée.`);

/** Les noms des objets qui commencent par `prefixe`, toutes pages suivies. */
async function lister({ bucket, jeton, fetch: f }: Acces, prefixe: string): Promise<string[]> {
  const noms: string[] = [];
  let page: string | undefined;
  let pages = 0;
  do {
    if (++pages > PAGES_MAX) throw tropDePages();
    const url = new URL(`${STORAGE}/${encodeURIComponent(bucket)}/o`);
    url.searchParams.set("prefix", prefixe);
    url.searchParams.set("fields", "items(name),nextPageToken");
    if (page) url.searchParams.set("pageToken", page);
    const corps = (await (await appelGoogle(f, url.href, jeton)).json()) as { items?: { name?: unknown }[]; nextPageToken?: unknown };
    for (const o of corps.items ?? []) if (typeof o.name === "string") noms.push(o.name);
    page = typeof corps.nextPageToken === "string" ? corps.nextPageToken : undefined;
  } while (page);
  return noms;
}

/** Les rangées d'un fichier, chacune en cellules nommées par les colonnes demandées. */
async function telecharger(
  { bucket, jeton, fetch: f, tailleMax }: Acces,
  nom: string,
  colonnes: readonly string[],
): Promise<Record<string, string>[]> {
  const url = `${STORAGE}/${encodeURIComponent(bucket)}/o/${encodeURIComponent(nom)}?alt=media`;
  let octets: Uint8Array;
  try {
    octets = new Uint8Array(await lireBorne(await appelGoogle(f, url, jeton), tailleMax));
  } catch (erreur) {
    if (erreur instanceof DepassementDeTaille) {
      throw new ErreurGoogle("forme_inattendue", undefined, "Un fichier de la Play Console dépasse la taille admise.");
    }
    throw erreur;
  }
  const [entete = [], ...rangees] = lireCsv(decoderTexte(octets));
  const normal = (c: string) => c.trim().toLowerCase();
  const indices = colonnes.map((colonne) => {
    const i = entete.findIndex((c) => normal(c) === normal(colonne));
    if (i < 0) throw new ErreurGoogle("forme_inattendue", undefined, `Colonne absente d'un rapport de la Play Console : « ${colonne} ».`);
    return i;
  });
  return rangees
    .filter((r) => r.some((c) => c.trim() !== ""))
    .map((r) => Object.fromEntries(colonnes.map((colonne, k) => [colonne, (r[indices[k]] ?? "").trim()])));
}

function jourDe(cellule: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cellule)) throw new ErreurGoogle("forme_inattendue", undefined, "Une date d'un rapport de la Play Console est illisible.");
  return cellule;
}

function nombreDe(cellule: string): number {
  if (cellule === "") return 0;
  const n = Number(cellule);
  if (!Number.isFinite(n)) throw new ErreurGoogle("forme_inattendue", undefined, "Un nombre d'un rapport de la Play Console est illisible.");
  return n;
}

/** Lit l'export des mois demandés : les installations, puis la fiche, réunies jour par jour. */
export async function lireExport({
  bucket,
  paquet,
  mois,
  jeton,
  fetch: f,
  tailleMax = TAILLE_MAX_D_UN_TELECHARGEMENT,
}: {
  bucket: string;
  paquet: string;
  /** Les mois à lire (AAAAMM), voir moisALire. */
  mois: readonly string[];
  jeton: () => Promise<string>;
  fetch: typeof fetch;
  /** La plus grande taille d'un fichier mensuel, en octets. */
  tailleMax?: number;
}): Promise<LectureDeLExport> {
  const acces: Acces = { bucket, jeton: await jeton(), fetch: f, tailleMax };
  const fichiersDe = async ({ dossier, suffixe }: (typeof RAPPORTS)[keyof typeof RAPPORTS]) => {
    const voulus = new Set(mois.map((m) => `${dossier}${paquet}_${m}${suffixe}`));
    return (await lister(acces, `${dossier}${paquet}_`)).filter((nom) => voulus.has(nom)).sort();
  };
  const [installations, fiche] = await Promise.all([fichiersDe(RAPPORTS.installations), fichiersDe(RAPPORTS.fiche)]);

  const jours = new Map<string, JourDeLExport>();
  const jourVide = (jour: string) => {
    if (!jours.has(jour)) jours.set(jour, { jour, installations: 0, vuesFiche: 0, installationsDepuisFiche: 0 });
    return jours.get(jour)!;
  };
  for (const nom of installations) {
    for (const r of await telecharger(acces, nom, [COLONNES.date, COLONNES.installations])) {
      jourVide(jourDe(r[COLONNES.date])).installations = nombreDe(r[COLONNES.installations]);
    }
  }
  for (const nom of fiche) {
    for (const r of await telecharger(acces, nom, [COLONNES.date, COLONNES.visiteurs, COLONNES.acquisitions])) {
      const j = jourVide(jourDe(r[COLONNES.date]));
      j.vuesFiche += nombreDe(r[COLONNES.visiteurs]);
      j.installationsDepuisFiche += nombreDe(r[COLONNES.acquisitions]);
    }
  }
  return {
    jours: [...jours.values()].sort((a, b) => a.jour.localeCompare(b.jour)),
    fichiers: { installations: installations.length, fiche: fiche.length },
  };
}
