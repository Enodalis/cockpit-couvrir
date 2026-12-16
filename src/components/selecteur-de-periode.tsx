"use client";

import { useRouter } from "next/navigation";
import { jourCourt } from "@/components/format";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { OptionDePeriode } from "@/services/evolution";

/**
 * Le sélecteur de période des évolutions (lot 4, revu au lot 10), d'après docs/designs/lot-10.html : aligné à droite,
 * « Évolutions sur » puis trois segments côte à côte, la période choisie pressée. Quand l'historique commence après le
 * début de la période choisie, une ligne le dit une fois. La période se garde dans l'adresse.
 */
export function SelecteurDePeriode({
  periode,
  options,
  depuis,
}: {
  periode: number;
  options: OptionDePeriode[];
  /** Le premier jour de l'historique, s'il commence après le début de la période choisie. */
  depuis: string | null;
}) {
  const router = useRouter();
  const choisir = (valeurs: unknown[]) => {
    const choisie = valeurs[0];
    // Presser de nouveau la période choisie ne la retire pas : il y a toujours une période.
    if (typeof choisie === "string" && choisie !== String(periode)) router.replace(`?periode=${choisie}`, { scroll: false });
  };
  return (
    <div className="mt-6 flex flex-col items-end">
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
        <span aria-hidden="true" className="text-sm text-brume">
          Évolutions sur
        </span>
        <ToggleGroup aria-label="Période des évolutions" spacing={1} value={[String(periode)]} onValueChange={choisir}>
          {options.map((o) => (
            <ToggleGroupItem key={o.periode} value={String(o.periode)}>
              {`${o.periode} jours`}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {depuis ? (
        <p className="mt-1 text-right text-sm text-brume">
          L’historique commence le <span className="text-foin">{jourCourt(depuis)}</span>
        </p>
      ) : null}
    </div>
  );
}
