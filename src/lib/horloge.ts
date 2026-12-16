// L'heure, lue une seule fois ici. Les services la reçoivent en paramètre (container.ts) et ne lisent jamais
// l'horloge eux-mêmes : c'est ce qui rend leurs règles testables.

/** Le moment présent, à l'heure locale du serveur, au format AAAA-MM-JJTHH:MM:SS. */
export function maintenantLocal(): string {
  // Le format suédois écrit les dates en AAAA-MM-JJ HH:MM:SS.
  return new Date().toLocaleString("sv-SE").replace(" ", "T");
}
