// Couche service : le mode du cockpit (lot 10). La démonstration ne lit que le jeu fictif, sur une base fixe remplie une
// fois : ni relevé en retard, ni relevé à la demande. La version personnelle lit la vraie base de l'app (lot 6) ; sans
// accès configuré, sa source n'est pas branchée : jamais le jeu fictif, qu'on prendrait pour de vrais chiffres.

import type { ModeDuCockpit } from "@/data/configuration";

export type { ModeDuCockpit };

/**
 * Une source selon le mode, ou rien quand elle n'est pas branchée. Les fabriques ne sont appelées qu'au besoin : la
 * démonstration ne construit jamais la vraie source, la version personnelle jamais le jeu fictif. La même règle vaut
 * pour la base de l'app (lot 6) et pour les stores (lot 7).
 */
export function sourceDuMode<S>(mode: ModeDuCockpit, fabriques: { fictive: () => S; reelle?: () => S }): S | null {
  if (mode === "personnel") return fabriques.reelle ? fabriques.reelle() : null;
  return fabriques.fictive();
}

/** La source de l'app selon le mode (lot 6) : la règle commune à toutes les sources. */
export const sourceDeLAppDuMode = sourceDuMode;

/** Ce que le mode change à l'écran : la mention de démonstration, et la base fixe (jamais de relevé en retard). */
export function reglagesDuMode(mode: ModeDuCockpit): { demonstration: boolean; baseFixe: boolean } {
  const demonstration = mode === "demonstration";
  return { demonstration, baseFixe: demonstration };
}

/**
 * Une source qui n'existe que sur le VPS (lot 9 : le reçu de la sauvegarde) : branchée en version personnelle avec son
 * accès configuré, jamais en démonstration, où elle reste « non branchée ». La fabrique n'est appelée qu'au besoin.
 */
export function sourceReelleDuMode<S>(mode: ModeDuCockpit, reelle?: () => S): S | null {
  return mode === "personnel" && reelle ? reelle() : null;
}
