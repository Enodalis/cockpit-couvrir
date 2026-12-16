// Couche service : l'orchestration du relevé. Sans React, sans base, sans réseau : le dépôt, la source et l'heure
// arrivent en paramètre. Les lignes lues restent en mémoire le temps du calcul ; seuls l'audience et la
// monétisation agrégées sont écrites.

import type { DepotReleves } from "@/data/depot-releves";
import type { SourceApp } from "@/data/sources/app";
import { calculerAudience } from "./audience";
import { calculerMonetisation } from "./monetisation";

export type EtatDeSource = { nom: string; etat: "relevée" };

export type ResultatDuReleve = { faitLe: string; sources: EtatDeSource[] };

export type DependancesDuReleve = {
  depot: DepotReleves;
  sourceApp: SourceApp;
  /** Le moment présent, au format AAAA-MM-JJTHH:MM:SS. */
  maintenant: () => string;
};

export type ServiceReleve = { relever(): Promise<ResultatDuReleve> };

export function creerServiceReleve({ depot, sourceApp, maintenant }: DependancesDuReleve): ServiceReleve {
  return {
    async relever() {
      const faitLe = maintenant();
      const lignes = await sourceApp.lire();
      await depot.enregistrer(faitLe, {
        audience: calculerAudience(lignes, faitLe),
        monetisation: calculerMonetisation(lignes, faitLe),
      });
      return { faitLe, sources: [{ nom: sourceApp.nom, etat: "relevée" }] };
    },
  };
}
