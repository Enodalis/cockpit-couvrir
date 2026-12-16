import { Card } from "@/components/ui/card";

type Props = {
  libelle: string;
  /** La valeur déjà mise en forme (« 248 », « 72 % »). */
  valeur: string;
  complement?: string;
  /** Un chiffre approché porte le mot « approché » après son libellé. */
  approche?: boolean;
  /** Une mention qui remplace « approché » quand le chiffre en demande une plus précise. */
  mention?: string;
};

/**
 * Chiffre du design system : une carte de taille unique (168), le libellé, la valeur en Archivo tabulaire, un
 * complément facultatif. Ses états se disent par des mots, jamais par une couleur.
 */
export function Chiffre({ libelle, valeur, complement, approche = false, mention }: Props) {
  const suite = mention ?? (approche ? "approché" : undefined);
  return (
    <Card className="h-42 gap-0 rounded-xl bg-nuit-carte p-4">
      <p className="text-sm font-medium text-brume">{suite ? `${libelle} · ${suite}` : libelle}</p>
      <p className="mt-2 font-chiffre text-chiffre leading-tight font-bold tracking-tight text-foin tabular-nums">
        {valeur}
      </p>
      {complement ? <p className="mt-1 text-sm text-brume">{complement}</p> : null}
    </Card>
  );
}
