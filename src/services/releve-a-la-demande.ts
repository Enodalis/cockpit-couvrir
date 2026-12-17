// Couche service : « Relever maintenant » (lot 6). Le bouton relance le relevé complet, le même que `pnpm releve`.
// Un seul relevé à la fois dans le processus : le verrou est tenu jusqu'à la vraie fin du relevé, et une seconde demande
// reçoit « en cours » (revue de sécurité : le délai de l'écran ne libère plus le verrou). La démonstration, base fixe,
// refuse : même appelée sans le bouton, l'action ne relève jamais. L'issue dit à l'écran ce qui s'est passé, sans
// message technique.

import type { Minuteur, ServiceReleve } from "./releve";

export type { Minuteur };

export type IssueDuReleve =
  /** Le relevé a tourné et la base de l'app a répondu. */
  | { issue: "releve"; faitLe: string }
  /** Le relevé a tourné sans la base de l'app (en échec, ou non branchée). */
  | { issue: "sans_app"; faitLe: string }
  /** Le relevé n'a pas pu tourner : rien n'a été écrit. */
  | { issue: "impossible" }
  /** La démonstration ne se relève pas. */
  | { issue: "refuse" }
  /** Un relevé est déjà en cours, ou dure plus que le délai de l'écran : il continue, rien n'est encore écrit. */
  | { issue: "en_cours" };

export type ServiceReleveALaDemande = { relever(): Promise<IssueDuReleve> };

/**
 * Le délai de l'écran : au-delà, l'écran dit « en cours » ; le relevé continue et garde le verrou jusqu'à sa fin
 * (chaque source a son propre délai, et chaque requête le sien, posé par la base).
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

  /** La réponse à l'écran : l'issue du relevé, ou « en cours » passé le délai de l'écran. */
  async function repondre(releve: Promise<IssueDuReleve>): Promise<IssueDuReleve> {
    const delai = minuteur(DELAI_DU_RELEVE_MS);
    try {
      return await Promise.race([releve, delai.echeance.then((): IssueDuReleve => ({ issue: "en_cours" }))]);
    } finally {
      delai.arreter();
    }
  }

  return {
    relever() {
      if (demonstration) return Promise.resolve({ issue: "refuse" });
      if (enCours) return Promise.resolve({ issue: "en_cours" });
      // Le verrou suit le relevé lui-même, jamais le délai de l'écran.
      const releve = releverSansDelai().finally(() => {
        enCours = null;
      });
      enCours = releve;
      return repondre(releve);
    },
  };
}
