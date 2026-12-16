// Couche service : « Relever maintenant » (lot 6). Le bouton relance le relevé complet, le même que `pnpm releve`.
// Un seul relevé à la fois dans le processus : une seconde demande attend celui en cours. La démonstration, base fixe,
// refuse : même appelée sans le bouton, l'action ne relève jamais. L'issue dit à l'écran ce qui s'est passé, sans
// message technique.

import type { ServiceReleve } from "./releve";

export type IssueDuReleve =
  /** Le relevé a tourné et la base de l'app a répondu. */
  | { issue: "releve"; faitLe: string }
  /** Le relevé a tourné sans la base de l'app (en échec, ou non branchée). */
  | { issue: "sans_app"; faitLe: string }
  /** Le relevé n'a pas pu tourner : rien n'a été écrit. */
  | { issue: "impossible" }
  /** La démonstration ne se relève pas. */
  | { issue: "refuse" };

export type ServiceReleveALaDemande = { relever(): Promise<IssueDuReleve> };

export function creerReleveALaDemande({
  releve,
  demonstration,
}: {
  /** Le service du relevé, construit à la demande : la démonstration ne le construit jamais. */
  releve: () => Promise<ServiceReleve>;
  demonstration: boolean;
}): ServiceReleveALaDemande {
  let enCours: Promise<IssueDuReleve> | null = null;

  async function releverUneFois(): Promise<IssueDuReleve> {
    try {
      const { faitLe, sources } = await (await releve()).relever();
      const app = sources.find((s) => s.nom === "app");
      return app?.etat === "relevée" ? { issue: "releve", faitLe } : { issue: "sans_app", faitLe };
    } catch {
      return { issue: "impossible" };
    }
  }

  return {
    relever() {
      if (demonstration) return Promise.resolve({ issue: "refuse" });
      enCours ??= releverUneFois().finally(() => {
        enCours = null;
      });
      return enCours;
    },
  };
}
