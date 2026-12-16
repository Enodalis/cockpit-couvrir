// Couche service : le mode du cockpit (lot 10). La démonstration ne lit que le jeu fictif, sur une base fixe remplie une
// fois : ni relevé en retard, ni relevé à la demande. La version personnelle lit la vraie base de l'app dès le lot 6 ;
// d'ici là, elle garde le jeu fictif.

import type { ModeDuCockpit } from "@/data/configuration";

export type { ModeDuCockpit };

/**
 * La source de l'app selon le mode. Les fabriques ne sont appelées qu'au besoin : la démonstration ne construit
 * jamais la vraie source.
 */
export function sourceDeLAppDuMode<S>(mode: ModeDuCockpit, fabriques: { fictive: () => S; reelle?: () => S }): S {
  if (mode === "personnel" && fabriques.reelle) return fabriques.reelle();
  return fabriques.fictive();
}

/** Ce que le mode change à l'écran : la mention de démonstration, et la base fixe (jamais de relevé en retard). */
export function reglagesDuMode(mode: ModeDuCockpit): { demonstration: boolean; baseFixe: boolean } {
  const demonstration = mode === "demonstration";
  return { demonstration, baseFixe: demonstration };
}
