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
  sansTitre = false,
  children,
}: {
  titre: string;
  premier?: boolean;
  /** Le sur-titre est déjà posé au-dessus d'un graphique du groupe (lot 11) : les cartes suivent, 16 dessous. */
  sansTitre?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      {sansTitre ? null : <SurTitre className={cn("mb-2", !premier && "mt-4")}>{titre}</SurTitre>}
      <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-3", sansTitre && "mt-4")}>{children}</div>
    </>
  );
}
