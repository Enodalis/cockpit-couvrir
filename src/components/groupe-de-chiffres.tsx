import type { ReactNode } from "react";
import { SurTitre } from "@/components/sur-titre";
import { cn } from "@/lib/utils";

/**
 * Un groupe de chiffres sous son sur-titre (design system, « Grille ») : il commence une ligne, trois colonnes sur PC,
 * une sur téléphone ; un groupe incomplet laisse sa place vide.
 */
export function GroupeDeChiffres({
  titre,
  premier = false,
  children,
}: {
  titre: string;
  premier?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <SurTitre className={cn("mb-2", !premier && "mt-4")}>{titre}</SurTitre>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{children}</div>
    </>
  );
}
