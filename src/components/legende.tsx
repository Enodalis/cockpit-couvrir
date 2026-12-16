import type { JetonDeGraphique } from "@/components/libelles";
import { cn } from "@/lib/utils";

/** Le carré d'un jeton de graphique : écrit en entier pour que Tailwind le génère. */
export const CARRES: Record<JetonDeGraphique, string> = {
  "serie-1": "bg-serie-1",
  "serie-2": "bg-serie-2",
  "serie-3": "bg-serie-3",
  "serie-4": "bg-serie-4",
  "rampe-1": "bg-rampe-1",
  "rampe-2": "bg-rampe-2",
  "rampe-3": "bg-rampe-3",
  "rampe-4": "bg-rampe-4",
  "rampe-5": "bg-rampe-5",
  brume: "bg-brume",
};

/** Une série nommée dans une légende ou une infobulle, avec sa couleur. */
export type SerieDeLegende = { cle: string; nom: string; couleur: JetonDeGraphique };

/**
 * La légende d'un graphique (design system, « Graphiques ») : au-dessus du tracé, un carré de 10 arrondi 2 et le nom en
 * Inter 14 brume. Masquée au lecteur d'écran : la liste des valeurs du graphique nomme déjà chaque série. Avec
 * `surSurvol`, survoler un nom le passe en foin et met sa série en avant (lot 11).
 */
export function Legende({
  series,
  enAvant = null,
  surSurvol,
  sansCouleur = [],
}: {
  series: SerieDeLegende[];
  enAvant?: string | null;
  surSurvol?: (cle: string | null) => void;
  /** Des noms écrits sans carré : une série qui garde sa place sans rien tracer (un store non branché, lot 7). */
  sansCouleur?: string[];
}) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-brume" aria-hidden="true">
      {series.map((s) => (
        <li
          key={s.cle}
          className={cn(
            "flex items-center gap-1.5 transition-colors duration-120 motion-reduce:transition-none",
            surSurvol && "hover:text-foin",
            enAvant === s.cle && "text-foin",
          )}
          onMouseEnter={surSurvol ? () => surSurvol(s.cle) : undefined}
          onMouseLeave={surSurvol ? () => surSurvol(null) : undefined}
        >
          <span className={cn("size-2.5 rounded-xs", CARRES[s.couleur])} />
          {s.nom}
        </li>
      ))}
      {sansCouleur.map((nom) => (
        <li key={nom}>{nom}</li>
      ))}
    </ul>
  );
}
