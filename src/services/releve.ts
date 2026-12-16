// Couche service : l'orchestration du relevé. Sans React, sans base, sans réseau : le dépôt, les sources et l'heure
// arrivent en paramètre.

import type { DepotReleves } from "@/data/depot-releves";

/** Une source du relevé, telle que le service la connaît. Les lecteurs arrivent avec les lots. */
export type SourceDuReleve = { readonly nom: string };

export type EtatDeSource = { nom: string; etat: "non branchée" };

export type ResultatDuReleve = { sources: EtatDeSource[] };

export type DependancesDuReleve = {
  depot: DepotReleves;
  sources: readonly SourceDuReleve[];
  /** Le moment présent, au format AAAA-MM-JJTHH:MM:SS. */
  maintenant: () => string;
};

export type ServiceReleve = { relever(): Promise<ResultatDuReleve> };

export function creerServiceReleve(dependances: DependancesDuReleve): ServiceReleve {
  return {
    async relever() {
      // Socle : aucune source n'a encore de lecteur, rien n'est lu ni écrit. Le lot 1 branche le jeu fictif et
      // écrit le premier relevé daté.
      return { sources: dependances.sources.map((source) => ({ nom: source.nom, etat: "non branchée" })) };
    },
  };
}
