// Présentation : la géométrie du tracé d'évolution d'une carte de chiffre (design system, « Chiffre · Évolution »).
// Du dessin seulement : aucune valeur n'est calculée ici, le service les donne.

/** L'amplitude minimale de l'échelle, en part de la dernière valeur. */
const AMPLITUDE_MINIMALE = 0.1;

/**
 * L'échelle verticale du tracé : ajustée à la série, sur au moins 10 % de la dernière valeur, centrée sur la série.
 * Un écart de 1 sur 131 reste ainsi un trait presque plat. Les jours sans relevé sont ignorés.
 */
export function domaineDuTrace(valeurs: (number | null)[]): [number, number] {
  const connues = valeurs.filter((v): v is number => v !== null);
  if (connues.length === 0) return [0, 1];
  const bas = Math.min(...connues);
  const haut = Math.max(...connues);
  const amplitude = Math.max(haut - bas, Math.abs(connues[connues.length - 1]) * AMPLITUDE_MINIMALE) || 1;
  const centre = (bas + haut) / 2;
  return [centre - amplitude / 2, centre + amplitude / 2];
}

/** Les points du tracé sur l'axe de la période : les jours connus à droite, le dernier au bord droit. */
export function pointsDuTrace(
  points: { jour: string; valeur: number | null }[],
  periode: number,
): { x: number; jour: string; valeur: number | null }[] {
  const decalage = periode - points.length;
  return points.map((p, i) => ({ x: decalage + i, jour: p.jour, valeur: p.valeur }));
}

/**
 * L'échelle verticale des courbes de comptes (lot 11) : un seul axe, depuis 0, jusqu'au premier multiple d'un pas rond
 * au-dessus de la plus grande valeur, en quatre graduations au plus.
 */
export function echelleDesComptes(valeurs: (number | null)[]): { max: number; pas: number } {
  const plusGrande = Math.max(1, ...valeurs.filter((v): v is number => v !== null));
  const pas = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((p) => Math.ceil(plusGrande / p) <= 4) ?? 10_000;
  return { max: Math.ceil(plusGrande / pas) * pas, pas };
}
