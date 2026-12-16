import { ecrireVariation } from "@/components/format";
import { TraceEvolution } from "@/components/trace-evolution";
import { Card } from "@/components/ui/card";
import type { CleDeChiffre, Evolution, VueEvolution } from "@/services/evolution";

/** L'évolution d'un chiffre sur la période choisie, telle que la carte la montre. */
export type EvolutionDuChiffre = { evolution: Evolution; periode: number; depuis: string | null };

/** L'évolution d'un chiffre dans la vue du service, ou rien tant que l'écran n'en a pas. */
export function evolutionDe(vue: VueEvolution | null | undefined, cle: CleDeChiffre): EvolutionDuChiffre | undefined {
  return vue ? { evolution: vue.chiffres[cle], periode: vue.periode, depuis: vue.depuis } : undefined;
}

type Props = {
  libelle: string;
  /** La valeur déjà mise en forme (« 248 », « 72 % »). */
  valeur: string;
  complement?: string;
  /** Un chiffre approché porte le mot « approché » après son libellé. */
  approche?: boolean;
  /** Une mention qui remplace « approché » quand le chiffre en demande une plus précise. */
  mention?: string;
  /** L'évolution sur la période choisie (lot 4) : le tracé à droite de la valeur, la variation en note. */
  evolution?: EvolutionDuChiffre;
};

/** La note de la carte : la variation, le nombre en foin, la suite en brume. */
function Variation({ evolution, periode, depuis }: EvolutionDuChiffre) {
  const { chiffre, suite } = ecrireVariation(evolution, periode, depuis);
  return (
    <p className="mt-auto text-sm text-brume">
      {chiffre ? <span className="text-foin">{chiffre}</span> : null}
      {chiffre ? " " : null}
      {suite}
    </p>
  );
}

/**
 * Chiffre du design system : une carte de taille unique (168), le libellé, la valeur en Archivo tabulaire, un
 * complément facultatif, et son évolution quand l'écran en a une. Ses états se disent par des mots, jamais par une
 * couleur.
 */
export function Chiffre({ libelle, valeur, complement, approche = false, mention, evolution }: Props) {
  const suite = mention ?? (approche ? "approché" : undefined);
  return (
    <Card className="h-42 gap-0 rounded-xl bg-nuit-carte p-4">
      <p className="text-sm font-medium text-brume">{suite ? `${libelle} · ${suite}` : libelle}</p>
      <div className="mt-2 flex items-end justify-between gap-3">
        <p className="font-chiffre text-chiffre leading-tight font-bold tracking-tight whitespace-nowrap text-foin tabular-nums">
          {valeur}
        </p>
        {evolution ? <TraceEvolution evolution={evolution.evolution} periode={evolution.periode} nom={libelle} /> : null}
      </div>
      {complement ? <p className="mt-1 text-sm text-brume">{complement}</p> : null}
      {evolution ? <Variation {...evolution} /> : null}
    </Card>
  );
}
