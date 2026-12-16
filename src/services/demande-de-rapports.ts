// Couche service : la demande de rapports continue d'App Store Connect (lot 7), faite une fois par la propriétaire
// (pnpm appstore:demander), avec une clé au rôle Admin. Le demandeur réutilise une demande active ; sans accès
// configuré, l'App Store n'est pas branché. C'est une écriture dans App Store Connect, jamais dans l'app.

import type { DemandeurDeRapports } from "@/data/sources/app-store";

export type IssueDeLaDemande =
  | { etat: "non_branchee" }
  | { etat: "creee" }
  | { etat: "existante" }
  | { etat: "en_echec"; message: string };

export type ServiceDemandeDeRapports = { demander(): Promise<IssueDeLaDemande> };

export function creerServiceDemandeDeRapports({ demandeur }: { demandeur: DemandeurDeRapports | null }): ServiceDemandeDeRapports {
  return {
    async demander() {
      if (!demandeur) return { etat: "non_branchee" };
      try {
        return { etat: await demandeur.demander() };
      } catch (erreur) {
        return { etat: "en_echec", message: erreur instanceof Error ? erreur.message : String(erreur) };
      }
    },
  };
}
