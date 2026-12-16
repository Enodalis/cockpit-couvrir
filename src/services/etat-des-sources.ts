// Couche service : l'état de chaque source, lu dans l'historique des relevés, et l'état de l'écran (lot 5). Fonctions
// pures : le moment présent, l'heure prévue du relevé et sa marge arrivent en paramètre.

import type { DepotReleves, EtatDeReleve, NomDeSource } from "@/data/depot-releves";

export type { NomDeSource };

/** Les sources, dans l'ordre où l'écran dit leur échec. */
export const SOURCES: readonly NomDeSource[] = ["app", "app_store", "google_play", "sauvegarde"];

/** L'état d'une source tel que l'écran le montre. Les moments sont ceux des relevés (AAAA-MM-JJTHH:MM:SS). */
export type EtatDeSourceVu =
  | { etat: "a_jour" }
  | { etat: "non_branchee" }
  /** `depuis` : le premier relevé de la série d'échecs ; `valeurDu` : le dernier relevé où elle a répondu. */
  | { etat: "en_echec"; depuis: string; valeurDu: string }
  | { etat: "pas_encore_relevee"; depuis: string };

/** L'état d'une source d'après son historique, du plus ancien relevé au plus récent ; null si aucun n'en parle. */
export function etatDeSource(historique: { faitLe: string; etat: EtatDeReleve }[]): EtatDeSourceVu | null {
  const dernier = historique.at(-1);
  if (!dernier) return null;
  if (dernier.etat === "relevee") return { etat: "a_jour" };
  if (dernier.etat === "non_branchee") return { etat: "non_branchee" };
  let debut = historique.length - 1;
  while (debut > 0 && historique[debut - 1].etat === "en_echec") debut--;
  const depuis = historique[debut].faitLe;
  const reussi = [...historique].reverse().find((h) => h.etat === "relevee");
  return reussi ? { etat: "en_echec", depuis, valeurDu: reussi.faitLe } : { etat: "pas_encore_relevee", depuis };
}

/** L'état de l'écran : un seul à la fois, dans l'ordre aucun relevé, relevé en retard, source en échec. */
export type EtatDeLEcran =
  | { etat: "aucun_releve" }
  | { etat: "en_retard"; dernierReleve: string }
  /** `valeurDu` est vide pour une source qui n'a encore jamais été relevée. */
  | { etat: "source_en_echec"; source: NomDeSource; depuis: string; valeurDu: string | null; autresAJour: boolean }
  | { etat: "a_jour" };

/**
 * L'heure prévue du relevé (HH:MM) et la marge, en minutes, au-delà de laquelle il est en retard. Une base fixe (la
 * démonstration, remplie une fois) ne se relève pas : elle n'est jamais en retard.
 */
export type ReglagesDuReleve = { heurePrevue: string; margeMinutes: number; baseFixe?: boolean };

const minutesDe = (heure: string) => {
  const [h, m] = heure.split(":").map(Number);
  return h * 60 + m;
};

/** Le jour (AAAA-MM-JJ) qui précède `jour`. */
function veille(jour: string): string {
  const [a, m, j] = jour.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j - 1)).toISOString().slice(0, 10);
}

export function etatDeLEcran({
  dernierReleve,
  sources,
  maintenant,
  heurePrevue,
  margeMinutes,
  baseFixe = false,
}: {
  dernierReleve: string | null;
  sources: Partial<Record<NomDeSource, EtatDeSourceVu | null>>;
  maintenant: string;
} & ReglagesDuReleve): EtatDeLEcran {
  if (!dernierReleve) return { etat: "aucun_releve" };

  // Le jour dont le relevé est attendu : aujourd'hui une fois passées l'heure prévue et sa marge, la veille avant.
  const aujourdhui = maintenant.slice(0, 10);
  const passe = minutesDe(maintenant.slice(11, 16)) >= minutesDe(heurePrevue) + margeMinutes;
  const attendu = passe ? aujourdhui : veille(aujourdhui);
  if (!baseFixe && dernierReleve.slice(0, 10) < attendu) return { etat: "en_retard", dernierReleve };

  for (const source of SOURCES) {
    const etat = sources[source];
    if (etat?.etat !== "en_echec" && etat?.etat !== "pas_encore_relevee") continue;
    const autresAJour = SOURCES.some((autre) => autre !== source && sources[autre]?.etat === "a_jour");
    return {
      etat: "source_en_echec",
      source,
      depuis: etat.depuis,
      valeurDu: etat.etat === "en_echec" ? etat.valeurDu : null,
      autresAJour,
    };
  }
  return { etat: "a_jour" };
}

/** Ce que l'écran sait des relevés : la date du dernier, son état, et l'état de chaque source. */
export type VueEcran = {
  dernierReleve: string | null;
  etat: EtatDeLEcran;
  sources: Partial<Record<NomDeSource, EtatDeSourceVu | null>>;
};

export type ServiceEcran = { lire(): Promise<VueEcran> };

export function creerServiceEcran(
  depot: DepotReleves,
  reglages: { maintenant: () => string } & ReglagesDuReleve,
): ServiceEcran {
  return {
    async lire() {
      const [dernier, etats] = await Promise.all([depot.dernierReleve(), depot.etats()]);
      const sources = Object.fromEntries(
        SOURCES.map((source) => [
          source,
          etatDeSource(etats.filter((e) => e.source === source).map((e) => ({ faitLe: e.releve.faitLe, etat: e.etat }))),
        ]),
      ) as Record<NomDeSource, EtatDeSourceVu | null>;
      const dernierReleve = dernier?.faitLe ?? null;
      return {
        dernierReleve,
        etat: etatDeLEcran({
          dernierReleve,
          sources,
          maintenant: reglages.maintenant(),
          heurePrevue: reglages.heurePrevue,
          margeMinutes: reglages.margeMinutes,
          baseFixe: reglages.baseFixe,
        }),
        sources,
      };
    },
  };
}
