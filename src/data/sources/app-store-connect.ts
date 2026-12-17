// Couche données : le lecteur d'App Store Connect (lot 7), par l'API des rapports d'analyse d'Apple. Il signe un jeton
// JWT ES256 avec la clé d'équipe (.p8, lue au moment de signer), trouve la demande de rapports continue de l'app, puis,
// pour chacun des trois rapports Standard, ses instances quotidiennes, leurs segments, et lit les fichiers (gzip, un
// tableau par colonnes nommées). Il rend les lignes telles qu'Apple les publie : les compter est une règle de service.
//
// Apple corrige un jour publié pendant quelques jours : une instance plus récente remplace les lignes d'un jour qu'une
// instance plus ancienne avait déjà publié. Le lecteur ne fait que des GET, sauf `demander()`, qui crée une fois la
// demande continue (pnpm appstore:demander) : une écriture dans App Store Connect, jamais dans l'app.
//
// Aucun message d'erreur ne contient la clé, son chemin ni le jeton.

import { hash, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { AccesAppStore } from "../configuration";
import type {
  DemandeurDeRapports,
  EtatDeLaDemande,
  InspectionAppStore,
  LigneDeDecouverte,
  LigneDePlantages,
  LigneDeTelechargement,
  LignesAppStore,
  RapportLu,
} from "./app-store";

const API = "https://api.appstoreconnect.apple.com";
/** La durée de vie du jeton : Apple refuse un jeton qui expire plus de 20 minutes après sa création. */
const DUREE_DU_JETON_S = 15 * 60;

/** Les rapports lus, par le début de leur nom ; la version « Standard » seulement (ni Detailed, ni Expanded). */
const RAPPORTS: Record<RapportLu, { nom: string; exclus: RegExp }> = {
  decouverte: { nom: "app store discovery and engagement", exclus: /detailed/ },
  telechargements: { nom: "app store downloads", exclus: /detailed/ },
  plantages: { nom: "app crashes", exclus: /expanded|detailed/ },
};

const base64url = (texte: string | Buffer) => Buffer.from(texte).toString("base64url");

/** Le jeton d'une clé d'équipe : en-tête ES256 et identifiant de clé, émetteur, audience d'App Store Connect. */
export function jetonAppStore(acces: Pick<AccesAppStore, "issuerId" | "keyId">, clePrivee: string, instant: number): string {
  const iat = Math.floor(instant / 1000);
  const tete = base64url(JSON.stringify({ alg: "ES256", kid: acces.keyId, typ: "JWT" }));
  const charge = base64url(JSON.stringify({ iss: acces.issuerId, iat, exp: iat + DUREE_DU_JETON_S, aud: "appstoreconnect-v1" }));
  const signature = sign("sha256", Buffer.from(`${tete}.${charge}`), { key: clePrivee, dsaEncoding: "ieee-p1363" });
  return `${tete}.${charge}.${base64url(signature)}`;
}

/**
 * Un tableau de rapport : la première ligne nomme les colonnes (en minuscules), séparées par des tabulations ou, à
 * défaut, des virgules. Apple demande de lire les colonnes par leur nom, jamais par leur position.
 */
export function lireTableau(texte: string): Record<string, string>[] {
  const lignes = texte.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lignes.length === 0) return [];
  const separateur = lignes[0].includes("\t") ? "\t" : ",";
  const colonnes = lignes[0].split(separateur).map((c) => c.trim().toLowerCase());
  return lignes.slice(1).map((ligne) => {
    const cases = ligne.split(separateur);
    return Object.fromEntries(colonnes.map((c, i) => [c, (cases[i] ?? "").trim()]));
  });
}

/** Une date de rapport en AAAA-MM-JJ (Apple peut l'écrire MM/JJ/AAAA). */
function jourIso(date: string): string {
  const us = date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return us ? `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}` : date.slice(0, 10);
}

/** La case d'une colonne, ou une erreur qui la nomme : le format d'Apple a changé. */
function colonne(ligne: Record<string, string>, nom: string, rapport: string): string {
  const v = ligne[nom.toLowerCase()];
  if (v === undefined) throw new Error(`Le rapport « ${rapport} » n’a pas la colonne « ${nom} ».`);
  return v;
}
const nombre = (texte: string) => Number(texte.replace(/[\s,]/g, "")) || 0;

type Ressource = { id: string; attributes: Record<string, unknown> };

export function creerAppStoreConnect({
  acces,
  fetch = globalThis.fetch,
  lireCle = (chemin) => readFileSync(chemin, "utf8"),
  instant = () => Date.now(),
}: {
  acces: AccesAppStore;
  fetch?: typeof globalThis.fetch;
  lireCle?: (chemin: string) => string;
  instant?: () => number;
}): InspectionAppStore & DemandeurDeRapports {
  let jeton: { valeur: string; jusquA: number } | undefined;
  /** Un jeton valable au moins une minute encore, signé à la demande. */
  const jetonValable = () => {
    const maintenant = instant();
    if (!jeton || jeton.jusquA - maintenant < 60_000) {
      let cle: string;
      try {
        cle = lireCle(acces.cheminCle);
      } catch {
        throw new Error("La clé App Store Connect est illisible : vérifiez ASC_PRIVATE_KEY_PATH.");
      }
      try {
        jeton = { valeur: jetonAppStore(acces, cle, maintenant), jusquA: maintenant + DUREE_DU_JETON_S * 1000 };
      } catch {
        throw new Error("La clé App Store Connect est illisible : ce n’est pas une clé .p8 valide.");
      }
    }
    return jeton.valeur;
  };

  /** Un appel à l'API, signé ; une réponse en erreur devient un message sans clé ni jeton. */
  async function appeler(chemin: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
    const url = chemin.startsWith("http") ? chemin : `${API}${chemin}`;
    const reponse = await fetch(url, {
      ...init,
      headers: { authorization: `Bearer ${jetonValable()}`, "content-type": "application/json" },
    });
    if (!reponse.ok) {
      const corps = (await reponse.json().catch(() => null)) as { errors?: { code?: string }[] } | null;
      const code = corps?.errors?.[0]?.code;
      throw new Error(`App Store Connect a répondu ${reponse.status}${code ? ` (${code})` : ""}.`);
    }
    return (await reponse.json()) as Record<string, unknown>;
  }

  /** Toutes les ressources d'une liste, page après page (`links.next`). */
  async function lister(chemin: string): Promise<Ressource[]> {
    const ressources: Ressource[] = [];
    let suivante: string | undefined = chemin;
    while (suivante) {
      const page: Record<string, unknown> = await appeler(suivante);
      ressources.push(...((page.data as Ressource[]) ?? []));
      suivante = (page.links as { next?: string } | undefined)?.next;
    }
    return ressources;
  }

  const demandesContinues = async () =>
    (await lister(`/v1/apps/${encodeURIComponent(acces.appId)}/analyticsReportRequests?filter[accessType]=ONGOING`)).filter(
      (d) => d.attributes.accessType === "ONGOING",
    );

  /** La demande continue active, ou une erreur qui dit quoi faire. */
  async function demandeActive(): Promise<Ressource> {
    const demandes = await demandesContinues();
    const active = demandes.find((d) => d.attributes.stoppedDueToInactivity !== true);
    if (active) return active;
    if (demandes.length > 0) {
      throw new Error("La demande de rapports continue a été arrêtée par Apple faute de lecture : relancez pnpm appstore:demander.");
    }
    throw new Error("Aucune demande de rapports continue : lancez pnpm appstore:demander.");
  }

  /** Les trois rapports Standard de la demande, par leur rôle. */
  async function rapportsDe(demande: Ressource): Promise<Partial<Record<RapportLu, Ressource>>> {
    const rapports = await lister(`/v1/analyticsReportRequests/${encodeURIComponent(demande.id)}/reports?limit=200`);
    const trouves: Partial<Record<RapportLu, Ressource>> = {};
    for (const [role, { nom, exclus }] of Object.entries(RAPPORTS) as [RapportLu, (typeof RAPPORTS)[RapportLu]][]) {
      trouves[role] = rapports.find((r) => {
        const n = String(r.attributes.name ?? "").toLowerCase();
        return n.startsWith(nom) && !exclus.test(n);
      });
    }
    return trouves;
  }

  /** Le texte d'un segment, après vérification de sa somme de contrôle (md5, du fichier ou de son contenu). */
  async function telecharger(segment: Ressource): Promise<string> {
    const { url, checksum } = segment.attributes as { url: string; checksum?: string };
    // Le lien est présigné : il ne reçoit jamais le jeton.
    const reponse = await fetch(url);
    if (!reponse.ok) throw new Error(`Le téléchargement d’un rapport d’Apple a répondu ${reponse.status}.`);
    const octets = Buffer.from(await reponse.arrayBuffer());
    const contenu = octets[0] === 0x1f && octets[1] === 0x8b ? gunzipSync(octets) : octets;
    const md5 = (b: Buffer) => hash("md5", b, "hex");
    if (checksum && checksum.toLowerCase() !== md5(octets) && checksum.toLowerCase() !== md5(contenu)) {
      throw new Error("Un rapport d’Apple n’a pas la bonne somme de contrôle : téléchargement incomplet.");
    }
    return contenu.toString("utf8");
  }

  /**
   * Les lignes d'un rapport pour les jours à partir de `depuis` : les instances quotidiennes traitées depuis ce jour,
   * de la plus ancienne à la plus récente ; un jour publié par une instance remplace celui d'une instance plus ancienne.
   */
  async function lignesDuRapport(rapport: Ressource, depuis: string): Promise<Record<string, string>[]> {
    const instances = (
      await lister(`/v1/analyticsReports/${encodeURIComponent(rapport.id)}/instances?filter[granularity]=DAILY&limit=200`)
    )
      .filter((i) => String(i.attributes.processingDate ?? "") >= depuis)
      .sort((a, b) => String(a.attributes.processingDate).localeCompare(String(b.attributes.processingDate)));
    const parJour = new Map<string, Record<string, string>[]>();
    for (const instance of instances) {
      const segments = await lister(`/v1/analyticsReportInstances/${encodeURIComponent(instance.id)}/segments`);
      const lignes = (await Promise.all(segments.map(telecharger))).flatMap(lireTableau);
      const deLInstance = new Map<string, Record<string, string>[]>();
      for (const l of lignes) {
        const jour = jourIso(colonne(l, "Date", String(rapport.attributes.name)));
        deLInstance.set(jour, [...(deLInstance.get(jour) ?? []), { ...l, date: jour }]);
      }
      for (const [jour, l] of deLInstance) parJour.set(jour, l);
    }
    return [...parJour.entries()]
      .filter(([jour]) => jour >= depuis)
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([, l]) => l);
  }

  return {
    nom: "app_store",

    async lire(depuis): Promise<LignesAppStore> {
      const rapports = await rapportsDe(await demandeActive());
      const lu = async (role: RapportLu) => {
        const rapport = rapports[role];
        if (!rapport) throw new Error(`La demande de rapports ne publie pas encore le rapport « ${RAPPORTS[role].nom} ».`);
        return { nom: String(rapport.attributes.name), lignes: await lignesDuRapport(rapport, depuis) };
      };
      const [decouverte, telechargements, plantages] = [await lu("decouverte"), await lu("telechargements"), await lu("plantages")];
      return {
        decouverte: decouverte.lignes.map(
          (l): LigneDeDecouverte => ({
            date: l.date,
            evenement: colonne(l, "Event", decouverte.nom),
            typeDePage: colonne(l, "Page Type", decouverte.nom),
            comptes: nombre(colonne(l, "Counts", decouverte.nom)),
            comptesUniques: nombre(colonne(l, "Unique Counts", decouverte.nom)),
          }),
        ),
        telechargements: telechargements.lignes.map(
          (l): LigneDeTelechargement => ({
            date: l.date,
            typeDeTelechargement: colonne(l, "Download Type", telechargements.nom),
            typeDePage: colonne(l, "Page Type", telechargements.nom),
            comptes: nombre(colonne(l, "Counts", telechargements.nom)),
          }),
        ),
        plantages: plantages.lignes.map(
          (l): LigneDePlantages => ({
            date: l.date,
            version: colonne(l, "App Version", plantages.nom),
            plantages: nombre(colonne(l, "Crashes", plantages.nom)),
          }),
        ),
      };
    },

    async inspecter(): Promise<EtatDeLaDemande> {
      const demandes = await demandesContinues();
      const active = demandes.find((d) => d.attributes.stoppedDueToInactivity !== true);
      const aucun = { decouverte: false, telechargements: false, plantages: false };
      if (!active) return { demande: demandes.length > 0 ? "arretee" : "absente", rapports: aucun };
      const rapports = await rapportsDe(active);
      return {
        demande: "active",
        rapports: { decouverte: Boolean(rapports.decouverte), telechargements: Boolean(rapports.telechargements), plantages: Boolean(rapports.plantages) },
      };
    },

    async demander() {
      const demandes = await demandesContinues();
      if (demandes.some((d) => d.attributes.stoppedDueToInactivity !== true)) return "existante";
      await appeler("/v1/analyticsReportRequests", {
        method: "POST",
        body: JSON.stringify({
          data: {
            type: "analyticsReportRequests",
            attributes: { accessType: "ONGOING" },
            relationships: { app: { data: { type: "apps", id: acces.appId } } },
          },
        }),
      });
      return "creee";
    },
  };
}
