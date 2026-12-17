// Couche données : la source Google Play (lot 8), une source, deux lectures avec un seul jeton : l'export de la Play
// Console (installations et fiche du store, dans le bucket des rapports groupés) et Android vitals (plantages et
// blocages). Ce qu'elle rend reste des lignes par jour, aucune ne désigne un utilisateur ; les compter est une règle de
// service (src/services/stores.ts).
//
// Deux implémentations : le jeu fictif (src/data/fictif/google-play-fictive.ts) et la vraie source, ici. Une erreur
// sort toujours en ErreurGoogle, une phrase du cockpit : ni le chemin du compte de service, ni le bucket, ni le paquet.

import { type CompteDeService, chargerCompteDeService } from "../compte-de-service-google";
import type { AccesGooglePlay } from "../configuration";
import { ErreurGoogle, PORTEES_GOOGLE_PLAY, obtenirJeton } from "../jeton-google";
import { DELAI_D_UN_APPEL_MS, avecDelai } from "../reseau";
import { type JourDeLExport, type LectureDeLExport, lireExport, moisALire } from "./google-play-export";
import { type JourAndroidVitals, lireAndroidVitals } from "./google-play-vitals";

export type { JourAndroidVitals, JourDeLExport };

/** Ce que le relevé demande : l'export de `depuis` à `jusquAu` (AAAA-MM-JJ), et les derniers jours d'Android vitals. */
export type DemandeGooglePlay = { depuis: string; jusquAu: string; joursAndroidVitals: number };

/** Les jours de l'export, et ceux qu'Android vitals couvre ; un jour non publié n'a aucune ligne. */
export type LignesGooglePlay = { export: JourDeLExport[]; androidVitals: JourAndroidVitals[] };

export interface SourceGooglePlay {
  readonly nom: "google_play";
  lire(demande: DemandeGooglePlay): Promise<LignesGooglePlay>;
}

/** Une étape de la lecture : réussie (avec ce qu'elle a lu), ou en échec avec sa phrase et son code HTTP. */
export type EtapeLue<T = object> = ({ ok: true } & T) | { ok: false; message: string; statut: number | null };

/** Ce que la vérification de la propriétaire lit (pnpm verifier:googleplay) : chaque étape ; null si une étape avant a échoué. */
export type InspectionDeGooglePlay = {
  compte: EtapeLue;
  jeton: EtapeLue | null;
  export: EtapeLue<LectureDeLExport> | null;
  androidVitals: EtapeLue<{ jours: JourAndroidVitals[] }> | null;
};

export interface InspectionGooglePlay extends SourceGooglePlay {
  inspecter(demande: DemandeGooglePlay): Promise<InspectionDeGooglePlay>;
}

const JOUR = 86_400_000;
const ecartEnJours = (du: string, au: string) => Math.round((Date.parse(`${au}T00:00:00Z`) - Date.parse(`${du}T00:00:00Z`)) / JOUR);

/** Toute erreur devient une ErreurGoogle : son message est alors une phrase du cockpit. */
const enErreurGoogle = (erreur: unknown, cas: "fichier_illisible" | "forme_inattendue" = "forme_inattendue") =>
  erreur instanceof ErreurGoogle ? erreur : new ErreurGoogle(cas);

async function etape<T extends object>(lecture: () => Promise<T>): Promise<EtapeLue<T>> {
  try {
    return { ok: true, ...(await lecture()) };
  } catch (erreur) {
    const e = enErreurGoogle(erreur);
    return { ok: false, message: e.message, statut: e.statut ?? null };
  }
}

export function creerGooglePlay({
  acces,
  fetch: sansDelai = fetch,
  maintenant = Date.now,
  chargerCompte = () => chargerCompteDeService(acces.cheminCompte),
  delaiMs = DELAI_D_UN_APPEL_MS,
}: {
  acces: AccesGooglePlay;
  fetch?: typeof fetch;
  /** Le délai de chaque appel à Google (le jeton, le bucket, Android vitals), en millisecondes. */
  delaiMs?: number;
  /** Le moment présent, en millisecondes : il date l'assertion du jeton. */
  maintenant?: () => number;
  chargerCompte?: () => Promise<CompteDeService>;
}): InspectionGooglePlay {
  const f = avecDelai(sansDelai, delaiMs);
  const compte = async () => {
    try {
      return await chargerCompte();
    } catch (erreur) {
      throw enErreurGoogle(erreur, "fichier_illisible");
    }
  };
  const jeton = (c: CompteDeService) => obtenirJeton({ compte: c, portees: PORTEES_GOOGLE_PLAY, fetch: f, maintenant });
  const lireLExport = (j: string, d: DemandeGooglePlay) =>
    lireExport({ bucket: acces.bucket, paquet: acces.paquet, mois: moisALire(d.jusquAu, ecartEnJours(d.depuis, d.jusquAu)), jeton: async () => j, fetch: f });
  const lireVitals = (j: string, d: DemandeGooglePlay) =>
    lireAndroidVitals({ paquet: acces.paquet, jeton: async () => j, fetch: f, jours: d.joursAndroidVitals });

  return {
    nom: "google_play",
    async lire(demande) {
      try {
        const j = await jeton(await compte());
        const [lecture, vitals] = await Promise.all([lireLExport(j, demande), lireVitals(j, demande)]);
        return { export: lecture.jours, androidVitals: vitals.jours };
      } catch (erreur) {
        throw enErreurGoogle(erreur);
      }
    },
    async inspecter(demande) {
      let lu: CompteDeService | null = null;
      const etapeCompte = await etape(async () => {
        lu = await compte();
        return {};
      });
      if (!lu) return { compte: etapeCompte, jeton: null, export: null, androidVitals: null };
      let j: string | null = null;
      const compteLu: CompteDeService = lu;
      const etapeJeton = await etape(async () => {
        j = await jeton(compteLu);
        return {};
      });
      if (!j) return { compte: etapeCompte, jeton: etapeJeton, export: null, androidVitals: null };
      const jetonLu: string = j;
      const [exportLu, vitals] = await Promise.all([etape(() => lireLExport(jetonLu, demande)), etape(() => lireVitals(jetonLu, demande))]);
      return { compte: etapeCompte, jeton: etapeJeton, export: exportLu, androidVitals: vitals };
    },
  };
}
