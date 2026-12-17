// Seul point de branchement entre services et données : lit la configuration, ouvre la base, choisit les sources et
// l'horloge, et les passe aux services. Aucune règle ici.

import { type Base, ouvrirBase } from "@/data/base";
import { lireConfiguration } from "@/data/configuration";
import { creerControleDesComptes } from "@/data/controle-des-comptes";
import { creerControleDuRole } from "@/data/controle-du-role";
import { creerSourceAppStoreFictive } from "@/data/fictif/app-store-fictive";
import { creerSourceGooglePlayFictive } from "@/data/fictif/google-play-fictive";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";
import type { SourceAppStore } from "@/data/sources/app-store";
import { creerAppStoreConnect } from "@/data/sources/app-store-connect";
import { type SourceGooglePlay, creerGooglePlay } from "@/data/sources/google-play";
import { creerSourceAppPostgres } from "@/data/sources/app-postgres";
import { connexionPostgres, etatTls } from "@/data/sources/connexion-postgres";
import { creerSourceSauvegardeFichier } from "@/data/sources/sauvegarde";
import { maintenantAParis, minuteur } from "@/lib/horloge";
import { type ServiceAudience, creerServiceAudience } from "./audience";
import { type ServiceEvolution, creerServiceEvolution } from "./evolution";
import { type ServiceHistoriqueFictif, creerServiceHistoriqueFictif } from "./historique-fictif";
import { type ServiceDemandeDeRapports, creerServiceDemandeDeRapports } from "./demande-de-rapports";
import { type ServiceMonetisation, creerServiceMonetisation } from "./monetisation";
import { type ServiceEcran, creerServiceEcran } from "./etat-des-sources";
import { reglagesDuMode, sourceDuMode, sourceReelleDuMode } from "./mode";
import { type ServiceReleve, creerServiceReleve, sourceDeLApp, sourceNonBranchee } from "./releve";
import { type ServiceReleveALaDemande, creerReleveALaDemande } from "./releve-a-la-demande";
import { type ServiceSante, creerServiceSante } from "./sante";
import { type ServiceSections, creerServiceSections } from "./sections";
import { type ServiceStores, creerServiceStores, sourceDeGooglePlay, sourceDeLAppStore } from "./stores";
import { type ServiceSauvegarde, creerServiceSauvegarde, sourceDeLaSauvegarde } from "./sauvegarde";
import { hoteAdmis } from "./hotes";
import { type ServiceVerification, creerServiceVerification } from "./verification";

/** La graine du jeu fictif : la même graine rend toujours le même jeu. */
const GRAINE_DU_JEU_FICTIF = 2026;
/** Les jours de l'historique fictif : la plus longue période des évolutions. */
const JOURS_D_HISTORIQUE_FICTIF = 90;

let base: Promise<Base> | undefined;

/** La base de l'environnement, ouverte à la première demande. */
const ouvrir = () => (base ??= ouvrirBase());

/** Le mode du cockpit (COCKPIT_MODE) : la démonstration par défaut, la version personnelle seulement si on la nomme. */
const mode = () => lireConfiguration().mode;

/** Ce que le mode change à l'écran : la mention de démonstration, la base fixe. */
export function getReglagesDuMode(): { demonstration: boolean; baseFixe: boolean } {
  return reglagesDuMode(mode());
}

/** L'heure prévue du relevé quotidien, et la marge au-delà de laquelle l'écran le dit en retard. */
const RELEVE_QUOTIDIEN = { heurePrevue: "06:00", margeMinutes: 60 };

/** La limite de taille de la base de l'app dans l'offre gratuite de Supabase : 500 Mo, comptés en mébioctets. */
const LIMITE_BASE_OFFRE_GRATUITE_OCTETS = 500 * 1024 * 1024;

/**
 * La connexion à la vraie base de l'app (COCKPIT_APP_DB_URL), seulement en version personnelle ; sinon rien. TLS
 * toujours : vérifié avec le certificat racine de COCKPIT_APP_DB_CA, chiffré sans lui.
 */
function connexionALApp() {
  const { mode, appDbUrl, appDbCa } = lireConfiguration();
  return mode === "personnel" && appDbUrl ? () => connexionPostgres(appDbUrl, { cheminCa: appDbCa }) : null;
}

/** L'état de TLS vers la vraie base de l'app, pour les vérifications ; rien sans accès. */
function tlsDeLApp() {
  const { mode, appDbUrl, appDbCa } = lireConfiguration();
  return mode === "personnel" && appDbUrl ? etatTls(appDbUrl, appDbCa) : null;
}

/**
 * Le contrôle de l'en-tête Host (src/proxy.ts, revue de sécurité) : en version personnelle, seuls les hôtes de
 * COCKPIT_HOTES_ADMIS (ou la boucle locale sans elle) ; en démonstration, tous.
 */
export function requeteAdmise(hote: string | null): boolean {
  const { mode, hotesAdmis } = lireConfiguration();
  return hoteAdmis(hote, { personnel: mode === "personnel", hotesAdmis });
}

/** L'accès à App Store Connect (les quatre variables ASC_*), seulement en version personnelle ; sinon rien. */
function accesALAppStore() {
  const { mode, appStore } = lireConfiguration();
  return mode === "personnel" ? appStore : null;
}

/** L'accès à Google Play (les trois variables GOOGLE_*), seulement en version personnelle ; sinon rien (lot 8). */
function accesAGooglePlay() {
  const { mode, googlePlay } = lireConfiguration();
  return mode === "personnel" ? googlePlay : null;
}

/** Le monde fictif de l'app, le même que celui de l'historique fictif : le relevé du jour le prolonge sans saut. */
const appFictive = () =>
  creerSourceAppFictive({ graine: GRAINE_DU_JEU_FICTIF, maintenant: maintenantAParis, historique: JOURS_D_HISTORIQUE_FICTIF });

/** L'App Store fictif, adossé aux comptes du monde fictif de l'app. */
const appStoreFictif = () => creerSourceAppStoreFictive({ graine: GRAINE_DU_JEU_FICTIF, app: appFictive(), maintenant: maintenantAParis });
/** Google Play fictif, adossé aux comptes du monde fictif de l'app, sur son propre flux de hasard (lot 8). */
const googlePlayFictif = () =>
  creerSourceGooglePlayFictive({ graine: GRAINE_DU_JEU_FICTIF, app: appFictive(), maintenant: maintenantAParis });

/**
 * Le service du relevé. La démonstration ne lit que le jeu fictif ; la version personnelle lit la vraie base de l'app
 * (lot 6), App Store Connect (lot 7) et Google Play (lot 8), ou les dit non branchées sans leurs variables. La
 * sauvegarde ne se lit que sur le VPS (lot 9), dans la copie du reçu (COCKPIT_RECU_SAUVEGARDE) ; en démonstration, ou
 * sans ce chemin, elle n'est pas branchée.
 */
export async function getServiceReleve(): Promise<ServiceReleve> {
  const connexion = connexionALApp();
  const acces = accesALAppStore();
  const accesGP = accesAGooglePlay();
  const depot = (await ouvrir()).releves;
  const app = sourceDuMode(mode(), {
    fictive: appFictive,
    ...(connexion ? { reelle: () => creerSourceAppPostgres({ connexion, maintenant: maintenantAParis }) } : {}),
  });
  const appStore = sourceDuMode<SourceAppStore>(mode(), {
    fictive: appStoreFictif,
    ...(acces ? { reelle: () => creerAppStoreConnect({ acces }) } : {}),
  });
  const googlePlay = sourceDuMode<SourceGooglePlay>(mode(), {
    fictive: googlePlayFictif,
    ...(accesGP ? { reelle: () => creerGooglePlay({ acces: accesGP }) } : {}),
  });
  const { recuSauvegarde } = lireConfiguration();
  const sauvegarde = sourceReelleDuMode(
    mode(),
    recuSauvegarde ? () => creerSourceSauvegardeFichier({ chemin: recuSauvegarde }) : undefined,
  );
  return creerServiceReleve({
    depot,
    sources: [
      app ? sourceDeLApp(app) : sourceNonBranchee("app"),
      appStore ? sourceDeLAppStore(appStore, depot) : sourceNonBranchee("app_store"),
      googlePlay ? sourceDeGooglePlay(googlePlay) : sourceNonBranchee("google_play"),
      sauvegarde ? sourceDeLaSauvegarde(sauvegarde) : sourceNonBranchee("sauvegarde"),
    ],
    maintenant: maintenantAParis,
    // Chaque source a son délai : une source lente passe en échec, les autres s'écrivent.
    minuteur,
  });
}

let releveALaDemande: ServiceReleveALaDemande | undefined;

/**
 * « Relever maintenant » (lot 6) : un seul service pour le processus, qui fait attendre une seconde demande pendant
 * un relevé. La démonstration refuse, sans construire le relevé.
 */
export async function getServiceReleveALaDemande(): Promise<ServiceReleveALaDemande> {
  return (releveALaDemande ??= creerReleveALaDemande({
    releve: getServiceReleve,
    demonstration: reglagesDuMode(mode()).demonstration,
    minuteur,
  }));
}

/**
 * Les vérifications du lot 6 (pnpm verifier:releve, pnpm verifier:role), sur la vraie base de l'app par le rôle du
 * cockpit. Sans accès, ou en démonstration, elles disent la base non branchée.
 */
export async function getServiceVerification(): Promise<ServiceVerification> {
  const connexion = connexionALApp();
  const acces = accesALAppStore();
  const accesGP = accesAGooglePlay();
  return creerServiceVerification({
    depot: (await ouvrir()).releves,
    controleDesComptes: connexion ? creerControleDesComptes(connexion) : null,
    controleDuRole: connexion ? creerControleDuRole(connexion) : null,
    // Lot 7 · pnpm verifier:appstore : App Store Connect, en version personnelle seulement.
    appStore: acces ? creerAppStoreConnect({ acces }) : null,
    // Lot 8 · pnpm verifier:googleplay : Google Play, en version personnelle seulement.
    googlePlay: accesGP ? creerGooglePlay({ acces: accesGP }) : null,
    maintenant: maintenantAParis,
    tls: tlsDeLApp(),
  });
}

/**
 * La demande de rapports continue d'App Store Connect (lot 7, pnpm appstore:demander), en version personnelle
 * seulement : la démonstration ne construit jamais la vraie source.
 */
export function getServiceDemandeDeRapports(): ServiceDemandeDeRapports {
  const acces = accesALAppStore();
  return creerServiceDemandeDeRapports({ demandeur: acces ? creerAppStoreConnect({ acces }) : null });
}

/** Le service que lit l'écran : les stores (lot 7), sur la période choisie. */
export async function getServiceStores(): Promise<ServiceStores> {
  return creerServiceStores((await ouvrir()).releves);
}

/** Le service que lit l'écran : la santé technique du dernier relevé qui l'a lue. */
export async function getServiceSante(): Promise<ServiceSante> {
  return creerServiceSante((await ouvrir()).releves, { limiteBaseOctets: LIMITE_BASE_OFFRE_GRATUITE_OCTETS });
}

/**
 * Le service que lit l'écran : la date du dernier relevé, l'état de chaque source et l'état de l'écran. La
 * démonstration est une base fixe : jamais en retard.
 */
export async function getServiceEcran(): Promise<ServiceEcran> {
  return creerServiceEcran((await ouvrir()).releves, {
    maintenant: maintenantAParis,
    ...RELEVE_QUOTIDIEN,
    baseFixe: reglagesDuMode(mode()).baseFixe,
  });
}

/**
 * Le service que lit chaque section (lot 12) : l'écran (date du dernier relevé, état, sources) et le menu des trois
 * sections, avec leurs sources en échec.
 */
export async function getServiceSections(): Promise<ServiceSections> {
  return creerServiceSections(await getServiceEcran());
}

/** Le service que lit l'écran : la date de la dernière sauvegarde sur le NAS (lot 9). */
export async function getServiceSauvegarde(): Promise<ServiceSauvegarde> {
  return creerServiceSauvegarde((await ouvrir()).releves);
}

/**
 * La copie de la base après le relevé (pnpm base:copier, lot 9) : dans COCKPIT_COPIE_DB, que l'archive hebdomadaire du
 * VPS emporte. Rien sans ce chemin.
 */
export async function copierLaBase(): Promise<{ vers: string } | null> {
  const { copieDb } = lireConfiguration();
  if (!copieDb) return null;
  await (await ouvrir()).copier(copieDb);
  return { vers: copieDb };
}

/** Le service que lit l'écran : l'audience du dernier relevé. */
export async function getServiceAudience(): Promise<ServiceAudience> {
  return creerServiceAudience((await ouvrir()).releves);
}

/** Le service que lit l'écran : la monétisation du dernier relevé. */
export async function getServiceMonetisation(): Promise<ServiceMonetisation> {
  return creerServiceMonetisation((await ouvrir()).releves);
}

/** Le service que lit l'écran : l'évolution des chiffres sur la période choisie (lot 4). */
export async function getServiceEvolution(): Promise<ServiceEvolution> {
  return creerServiceEvolution((await ouvrir()).releves);
}

/**
 * Le service de l'historique fictif (pnpm releve:historique) : 90 jours de relevés tirés du jeu fictif, dans une base
 * vide. Branché sur le jeu fictif seulement : il n'a pas de sens sur les vraies sources, et la version personnelle le
 * refuse (lot 9).
 */
export async function getServiceHistoriqueFictif(): Promise<ServiceHistoriqueFictif> {
  return creerServiceHistoriqueFictif({
    depot: (await ouvrir()).releves,
    source: appFictive(),
    appStore: appStoreFictif(),
    googlePlay: googlePlayFictif(),
    maintenant: maintenantAParis,
    jours: JOURS_D_HISTORIQUE_FICTIF,
    personnel: mode() === "personnel",
  });
}
