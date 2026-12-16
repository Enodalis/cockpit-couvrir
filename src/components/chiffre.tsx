import type { ReactNode } from "react";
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
  /** La valeur déjà mise en forme (« 248 », « 72 % »). Absente quand `absent` dit pourquoi. */
  valeur?: string;
  complement?: string;
  /** Un chiffre approché porte le mot « approché » après son libellé. */
  approche?: boolean;
  /** Une mention qui remplace « approché » quand le chiffre en demande une plus précise. */
  mention?: string;
  /** L'évolution sur la période choisie (lot 4) : le tracé à droite de la valeur, la variation en note. */
  evolution?: EvolutionDuChiffre;
  /** À la place de la valeur, jamais « 0 » : « Non branché », « Pas encore relevé ». Ni tracé ni variation. */
  absent?: string;
  /**
   * La note d'incident (« Valeur du 13 déc. à 06:00 · en échec depuis le 14 déc. ») : elle passe avant la variation,
   * qui ne s'écrit pas.
   */
  note?: ReactNode;
  /**
   * Sans tracé, la variation gardée : la courbe du chiffre est dans un graphique du même groupe (lot 11 : les trois
   * cartes de comptes, sous l'« Évolution des comptes »).
   */
  sansTrace?: boolean;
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
 * complément facultatif, et en bas sa note : l'incident de sa source s'il y en a un, sinon la variation sur la
 * période. Ses états se disent par des mots, jamais par une couleur.
 */
export function Chiffre({
  libelle,
  valeur,
  complement,
  approche = false,
  mention,
  evolution,
  absent,
  note,
  sansTrace = false,
}: Props) {
  const suite = mention ?? (approche ? "approché" : undefined);
  return (
    // Au survol, le fond passe à nuit-survol, sans déplacement ni ombre (lot 11) ; une carte ne se focalise pas.
    <Card className="h-42 gap-0 rounded-xl bg-nuit-carte p-4 transition-colors duration-120 hover:bg-nuit-survol motion-reduce:transition-none">
      <p className="text-sm font-medium text-brume">{suite ? `${libelle} · ${suite}` : libelle}</p>
      {absent ? (
        <p className="mt-3 text-base font-medium text-brume">{absent}</p>
      ) : (
        <>
          <div className="mt-2 flex items-end justify-between gap-3">
            <p className="font-chiffre text-chiffre leading-tight font-bold tracking-tight whitespace-nowrap text-foin tabular-nums">
              {valeur}
            </p>
            {evolution && !sansTrace ? (
              <TraceEvolution evolution={evolution.evolution} periode={evolution.periode} nom={libelle} />
            ) : null}
          </div>
          {complement ? <p className="mt-1 text-sm text-brume">{complement}</p> : null}
        </>
      )}
      {note ? (
        <p className="mt-auto pt-2 text-sm leading-snug text-brume">{note}</p>
      ) : evolution && !absent ? (
        <Variation {...evolution} />
      ) : null}
    </Card>
  );
}
