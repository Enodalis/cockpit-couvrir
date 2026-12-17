// L'heure, lue une seule fois ici. Les services la reçoivent en paramètre (container.ts) et ne lisent jamais
// l'horloge eux-mêmes : c'est ce qui rend leurs règles testables.

/**
 * Le moment présent à l'heure de Paris, au format AAAA-MM-JJTHH:MM:SS, quel que soit le fuseau du serveur (le VPS
 * comme Vercel peuvent tourner en UTC). Le jour d'un relevé se lit dans ce moment : c'est le jour à Paris.
 */
export function maintenantAParis(): string {
  // Le format suédois écrit les dates en AAAA-MM-JJ HH:MM:SS.
  return new Date().toLocaleString("sv-SE", { timeZone: "Europe/Paris" }).replace(" ", "T");
}

/**
 * Un minuteur réel : `echeance` se résout au bout de `ms` millisecondes, `arreter` l'annule. Les services le reçoivent
 * de container.ts, comme l'heure.
 */
export function minuteur(ms: number): { echeance: Promise<void>; arreter(): void } {
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  const echeance = new Promise<void>((resoudre) => {
    minuterie = setTimeout(resoudre, ms);
  });
  return { echeance, arreter: () => clearTimeout(minuterie) };
}

/**
 * Un instant UTC (AAAA-MM-JJTHH:MM:SSZ) à l'heure de Paris, au format des relevés (AAAA-MM-JJTHH:MM:SS) : le reçu de la
 * sauvegarde est horodaté en UTC (lot 9). Fonction pure : elle ne lit pas l'horloge.
 */
export function aParis(instant: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(instant)) throw new Error(`Instant UTC attendu : ${instant}`);
  return new Date(instant).toLocaleString("sv-SE", { timeZone: "Europe/Paris" }).replace(" ", "T");
}
