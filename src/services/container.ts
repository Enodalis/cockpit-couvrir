// Seul point de branchement entre services et données : ouvre la base, choisit les sources et l'horloge, et les
// passe aux services. Aucune règle ici.

import { type Base, ouvrirBase } from "@/data/base";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";
import { maintenantLocal } from "@/lib/horloge";
import { type ServiceAudience, creerServiceAudience } from "./audience";
import { type ServiceMonetisation, creerServiceMonetisation } from "./monetisation";
import { type ServiceReleve, creerServiceReleve } from "./releve";

/** La graine du jeu fictif : la même graine rend toujours le même jeu. */
const GRAINE_DU_JEU_FICTIF = 2026;

let base: Promise<Base> | undefined;

/** La base de l'environnement, ouverte à la première demande. */
const ouvrir = () => (base ??= ouvrirBase());

/** Le service du relevé. Jusqu'au lot 6, la source de l'app est le jeu fictif. */
export async function getServiceReleve(): Promise<ServiceReleve> {
  return creerServiceReleve({
    depot: (await ouvrir()).releves,
    sourceApp: creerSourceAppFictive({ graine: GRAINE_DU_JEU_FICTIF, maintenant: maintenantLocal }),
    maintenant: maintenantLocal,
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
