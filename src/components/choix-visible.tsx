"use client";

import { type ReactNode, useId } from "react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

type Option = { valeur: string; libelle: string; aide: ReactNode };

/**
 * ChoixVisible du design system : un choix fermé à 2 ou 3 valeurs, toutes visibles, une par ligne (disque, libellé,
 * aide dessous). Toute la ligne est la cible, 52 de haut au moins ; le groupe est annoncé avec son libellé.
 */
export function ChoixVisible({
  libelle,
  valeur,
  options,
  onChange,
  className,
}: {
  libelle: string;
  valeur: string;
  options: Option[];
  onChange: (valeur: string) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <p id={id} className="mb-1 text-sm font-medium text-foin">
        {libelle}
      </p>
      <RadioGroup aria-labelledby={id} value={valeur} onValueChange={(v) => onChange(String(v))}>
        {options.map((option) => (
          <label
            key={option.valeur}
            className={cn(
              "flex min-h-13 cursor-pointer items-start gap-2 py-3 active:opacity-70",
              "has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brume",
            )}
          >
            <RadioGroupItem value={option.valeur} className="mt-0.5" />
            <span>
              <span className="block text-base leading-normal font-medium text-foin">{option.libelle}</span>
              <span className="mt-1 block text-sm text-brume">{option.aide}</span>
            </span>
          </label>
        ))}
      </RadioGroup>
    </div>
  );
}
