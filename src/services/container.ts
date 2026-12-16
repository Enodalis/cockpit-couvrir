// Seul point de branchement entre services et données : ouvre la base, choisit les sources et l'horloge, et les
// passe aux services. Aucune règle ici.

import { type Base, ouvrirBase } from "@/data/base";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";
import { maintenantAParis } from "@/lib/horloge";
import { type ServiceAudience, creerServiceAudience } from "./audience";
import { type ServiceEvolution, creerServiceEvolution } from "./evolution";
import { type ServiceHistoriqueFictif, creerServiceHistoriqueFictif } from "./historique-fictif";
import { type ServiceMonetisation, creerServiceMonetisation } from "./monetisation";
import { type ServiceReleve, creerServiceReleve } from "./releve";

/** La graine du jeu fictif : la même graine rend toujours le même jeu. */
const GRAINE_DU_JEU_FICTIF = 2026;
/** Les jours de l'historique fictif : la plus longue période des évolutions. */
const JOURS_D_HISTORIQUE_FICTIF = 90;

let base: Promise<Base> | undefined;

/** La base de l'environnement, ouverte à la première demande. */
const ouvrir = () => (base ??= ouvrirBase());

/** Le service du relevé. Jusqu'au lot 6, la source de l'app est le jeu fictif. */
export async function getServiceReleve(): Promise<ServiceReleve> {
  return creerServiceReleve({
    depot: (await ouvrir()).releves,
    // Le même monde fictif que l'historique fictif : le relevé du jour prolonge l'historique sans saut.
    sourceApp: creerSourceAppFictive({
      graine: GRAINE_DU_JEU_FICTIF,
      maintenant: maintenantAParis,
      historique: JOURS_D_HISTORIQUE_FICTIF,
    }),
    maintenant: maintenantAParis,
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
