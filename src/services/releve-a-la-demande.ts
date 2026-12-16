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

/**
 * Un minuteur : `echeance` se résout au bout de `ms` millisecondes, `arreter` l'annule. Injecté par container.ts (un
 * vrai minuteur) ; les tests le tiennent à la main.
 */
export type Minuteur = (ms: number) => { echeance: Promise<void>; arreter(): void };

/**
 * Le délai global d'un relevé à la demande : au-delà, l'écran dit « impossible » et le verrou est libéré, même si le
 * relevé ne s'est pas arrêté (chaque requête a aussi son délai, posé par la base).
 */
export const DELAI_DU_RELEVE_MS = 120_000;

export function creerReleveALaDemande({
  releve,
  demonstration,
  minuteur,
}: {
  /** Le service du relevé, construit à la demande : la démonstration ne le construit jamais. */
  releve: () => Promise<ServiceReleve>;
  demonstration: boolean;
  minuteur: Minuteur;
}): ServiceReleveALaDemande {
  let enCours: Promise<IssueDuReleve> | null = null;

  async function releverSansDelai(): Promise<IssueDuReleve> {
    try {
      const { faitLe, sources } = await (await releve()).relever();
      const app = sources.find((s) => s.nom === "app");
      return app?.etat === "relevée" ? { issue: "releve", faitLe } : { issue: "sans_app", faitLe };
    } catch {
      return { issue: "impossible" };
    }
  }

  /** Le relevé, borné par le délai global : le premier des deux qui finit donne l'issue. */
  async function releverUneFois(): Promise<IssueDuReleve> {
    const delai = minuteur(DELAI_DU_RELEVE_MS);
    try {
      return await Promise.race([releverSansDelai(), delai.echeance.then((): IssueDuReleve => ({ issue: "impossible" }))]);
    } finally {
      delai.arreter();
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
