"use client";

import { useRouter } from "next/navigation";
import { ChoixVisible } from "@/components/choix-visible";
import { jourCourt, periodeEnClair } from "@/components/format";
import type { OptionDePeriode } from "@/services/evolution";

/**
 * Le choix de période des évolutions (lot 4), d'après docs/designs/lot-4.html : 7, 30 ou 90 jours, chacun avec ses
 * dates, ou le jour où commence l'historique s'il commence après. La période se garde dans l'adresse.
 */
export function ChoixDePeriode({ periode, options }: { periode: number; options: OptionDePeriode[] }) {
  const router = useRouter();
  return (
    <ChoixVisible
      libelle="Période des évolutions"
      valeur={String(periode)}
      options={options.map((o) => ({
        valeur: String(o.periode),
        libelle: `${o.periode} jours`,
        aide: o.historiqueCommenceLe ? (
          <>
            l’historique commence le <span className="text-foin">{jourCourt(o.historiqueCommenceLe)}</span>
          </>
        ) : (
          periodeEnClair(o.du, o.au)
        ),
      }))}
      onChange={(valeur) => router.replace(`?periode=${valeur}`, { scroll: false })}
    />
  );
}
