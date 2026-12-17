import type { ReactNode } from "react";

/**
 * Un graphique dont la source n'a aucune valeur (lot 7 : source non branchée, aucun rapport) : sa carte garde titre et
 * sous-titre, puis le mot de l'état et sa note, comme le `Chiffre` ; ni tracé, ni axe, jamais un zéro.
 */
export function GraphiqueSansValeur({ titre, sousTitre, mot, note }: { titre: string; sousTitre: string; mot: string; note: ReactNode }) {
  return (
    <figure className="rounded-xl bg-nuit-carte p-4">
      <figcaption>
        <h3 className="font-heading text-lg font-semibold tracking-tight text-foin">{titre}</h3>
        <p className="text-sm text-brume">{sousTitre}</p>
      </figcaption>
      <p className="mt-4 text-base font-medium text-brume">{mot}</p>
      <p className="mt-1 text-sm text-brume">{note}</p>
    </figure>
  );
}
