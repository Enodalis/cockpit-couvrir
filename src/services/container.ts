// Seul point de branchement entre services et données : ouvre la base, choisit les sources et l'horloge, et les
// passe aux services. Aucune règle ici.

import { ouvrirBase } from "@/data/base";
import { maintenantLocal } from "@/lib/horloge";
import { type ServiceReleve, creerServiceReleve } from "./releve";

let serviceReleve: Promise<ServiceReleve> | undefined;

/** Le service du relevé, branché sur la base de l'environnement. La base n'est ouverte qu'à la première demande. */
export function getServiceReleve(): Promise<ServiceReleve> {
  serviceReleve ??= ouvrirBase().then((base) =>
    creerServiceReleve({ depot: base.releves, sources: [], maintenant: maintenantLocal }),
  );
  return serviceReleve;
}
