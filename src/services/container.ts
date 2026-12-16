// Seul point de branchement entre services et données : lit la configuration, ouvre la base, choisit les sources et
// l'horloge, et les passe aux services. Aucune règle ici.

import { type Base, ouvrirBase } from "@/data/base";
import { lireConfiguration } from "@/data/configuration";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";
import { maintenantAParis } from "@/lib/horloge";
import { type ServiceAudience, creerServiceAudience } from "./audience";
import { type ServiceEvolution, creerServiceEvolution } from "./evolution";
import { type ServiceHistoriqueFictif, creerServiceHistoriqueFictif } from "./historique-fictif";
import { type ServiceMonetisation, creerServiceMonetisation } from "./monetisation";
import { type ServiceEcran, creerServiceEcran } from "./etat-des-sources";
import { reglagesDuMode, sourceDeLAppDuMode } from "./mode";
import { type ServiceReleve, creerServiceReleve, sourceDeLApp, sourceNonBranchee } from "./releve";
import { type ServiceSante, creerServiceSante } from "./sante";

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
 * Le service du relevé. La démonstration ne lit que le jeu fictif ; jusqu'au lot 6, la version personnelle aussi. La
 * sauvegarde ne se lit que sur le VPS, au lot 9.
 */
export async function getServiceReleve(): Promise<ServiceReleve> {
  return creerServiceReleve({
    depot: (await ouvrir()).releves,
    sources: [
      // Le même monde fictif que l'historique fictif : le relevé du jour prolonge l'historique sans saut.
      sourceDeLApp(
        sourceDeLAppDuMode(mode(), {
          fictive: () =>
            creerSourceAppFictive({
              graine: GRAINE_DU_JEU_FICTIF,
              maintenant: maintenantAParis,
              historique: JOURS_D_HISTORIQUE_FICTIF,
            }),
        }),
      ),
      sourceNonBranchee("sauvegarde"),
    ],
    maintenant: maintenantAParis,
  });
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
 * vide. Branché sur le jeu fictif seulement : il n'a pas de sens sur les vraies sources.
 */
export async function getServiceHistoriqueFictif(): Promise<ServiceHistoriqueFictif> {
  return creerServiceHistoriqueFictif({
    depot: (await ouvrir()).releves,
    source: creerSourceAppFictive({
      graine: GRAINE_DU_JEU_FICTIF,
      maintenant: maintenantAParis,
      historique: JOURS_D_HISTORIQUE_FICTIF,
    }),
    maintenant: maintenantAParis,
    jours: JOURS_D_HISTORIQUE_FICTIF,
  });
}
