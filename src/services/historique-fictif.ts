// Couche service : l'historique fictif, pour la démonstration et la vérification visuelle de l'évolution (lot 4). Un
// relevé par jour à 06:00, calculé par les mêmes règles que le relevé, sur le monde fictif tel qu'il était ce
// jour-là ; le dernier au moment présent. Il ne s'écrit que dans une base vide, et jamais en version personnelle
// (lot 9) : jamais de doublon, jamais un mélange avec des relevés réels.

import type { DepotReleves } from "@/data/depot-releves";
import type { SourceApp } from "@/data/sources/app";
import type { SourceAppStore } from "@/data/sources/app-store";
import type { SourceGooglePlay } from "@/data/sources/google-play";
import { ErreurAffichable, creerServiceReleve, sourceDeLApp, sourceNonBranchee } from "./releve";
import { sourceDeGooglePlay, sourceDeLAppStore } from "./stores";

/** Une source qui sait dire le monde tel qu'il était à un moment passé (le jeu fictif). */
export type SourceDatee = { aLaDate(moment: string): SourceApp };

export type DependancesDeLHistorique = {
  depot: DepotReleves;
  source: SourceDatee;
  /** L'App Store fictif, tel qu'il était publié à un moment passé (lot 7) ; sans lui, l'App Store n'est pas branché. */
  appStore?: { aLaDate(moment: string): SourceAppStore };
  /** Google Play fictif, tel qu'il était publié à un moment passé (lot 8) ; sans lui, Google Play n'est pas branché. */
  googlePlay?: { aLaDate(moment: string): SourceGooglePlay };
  /** Le moment présent, au format AAAA-MM-JJTHH:MM:SS, à l'heure de Paris. */
  maintenant: () => string;
  /** Le nombre de jours d'historique, aujourd'hui compris. */
  jours: number;
  /** La version personnelle (le VPS) : l'historique fictif y est refusé, même dans une base vide (lot 9). */
  personnel?: boolean;
};

export type ReponseDeLHistorique = { jours: number; du: string; au: string };

export type ServiceHistoriqueFictif = { remplir(): Promise<ReponseDeLHistorique> };

/** L'heure des relevés passés de l'historique fictif. */
const HEURE_DU_RELEVE = "06:00:00";

function decaler(jour: string, decalage: number): string {
  return new Date(Date.parse(`${jour}T00:00:00Z`) + decalage * 86_400_000).toISOString().slice(0, 10);
}

export function creerServiceHistoriqueFictif({
  depot,
  source,
  appStore,
  googlePlay,
  maintenant,
  jours,
  personnel = false,
}: DependancesDeLHistorique): ServiceHistoriqueFictif {
  return {
    async remplir() {
      if (personnel) {
        throw new ErreurAffichable(
          "En version personnelle, l'historique fictif est refusé : il mêlerait des chiffres inventés aux vrais relevés.",
        );
      }
      if (await depot.dernierReleve()) {
        throw new ErreurAffichable("La base contient déjà des relevés : l'historique fictif ne s'écrit que dans une base vide.");
      }
      const present = maintenant();
      const aujourdhui = present.slice(0, 10);
      const moments = Array.from({ length: jours }, (_, i) => {
        const decalage = i - (jours - 1);
        return decalage === 0 ? present : `${decaler(aujourdhui, decalage)}T${HEURE_DU_RELEVE}`;
      });
      // Chaque jour est un relevé comme les autres, fait à ce moment-là : mêmes sources, mêmes règles, même écriture
      // (états des sources et santé technique compris). La sauvegarde n'y est pas plus branchée qu'au relevé du jour.
      for (const moment of moments) {
        await creerServiceReleve({
          depot,
          sources: [
            sourceDeLApp(source.aLaDate(moment)),
            appStore ? sourceDeLAppStore(appStore.aLaDate(moment), depot) : sourceNonBranchee("app_store"),
            googlePlay ? sourceDeGooglePlay(googlePlay.aLaDate(moment)) : sourceNonBranchee("google_play"),
            sourceNonBranchee("sauvegarde"),
          ],
          maintenant: () => moment,
        }).relever();
      }
      return { jours, du: moments[0].slice(0, 10), au: aujourdhui };
    },
  };
}
