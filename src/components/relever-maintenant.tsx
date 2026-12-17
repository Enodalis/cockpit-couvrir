"use client";

import { type ReactNode, useEffect, useState, useTransition } from "react";
import { dateEtHeure } from "@/components/format";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { IssueDuReleve } from "@/services/releve-a-la-demande";

/** Au-delà de ce délai, la phrase d'attente dit que la base de l'app répond lentement (design system, `Button`). */
const ATTENTE_LONGUE_MS = 10_000;

/** La ligne de retour : sa phrase, et si elle dit un échec (en foin) ou non (en brume). */
function Retour({ enCours, lent, issue }: { enCours: boolean; lent: boolean; issue: IssueDuReleve | null }) {
  if (enCours) return <>{lent ? "Toujours en cours. La base de l’app répond lentement." : "Relevé en cours : lecture de la base de l’app."}</>;
  if (!issue) return null;
  switch (issue.issue) {
    case "releve":
      return (
        <>
          Relevé à <span className="text-foin">{dateEtHeure(issue.faitLe).heure}</span> : les chiffres de l’app sont à jour.
        </>
      );
    case "sans_app":
      return <>Relevé à {dateEtHeure(issue.faitLe).heure}, sans la base de l’app.</>;
    case "en_cours":
      return <>Un relevé est en cours. Rechargez la page dans quelques minutes pour voir ses chiffres.</>;
    default:
      return <>Le relevé n’a pas pu tourner. Réessayez dans un moment.</>;
  }
}

/**
 * « Relever maintenant » (lot 6), d'après docs/designs/lot-6.html : un Button calme à droite de la date du dernier
 * relevé (dessous sur le téléphone), et 8 dessous, une ligne qui dit l'attente puis le retour du geste. Le bouton reste
 * à sa place, ne change pas de libellé et n'est plus pressable pendant le relevé ; les chiffres changent au retour,
 * quand l'action rafraîchit l'écran. Version personnelle seulement.
 */
export function ReleverMaintenant({ action, children }: { action: () => Promise<IssueDuReleve>; children?: ReactNode }) {
  const [enCours, demarrer] = useTransition();
  const [issue, setIssue] = useState<IssueDuReleve | null>(null);
  const [lent, setLent] = useState(false);

  useEffect(() => {
    if (!enCours) return;
    const minuterie = setTimeout(() => setLent(true), ATTENTE_LONGUE_MS);
    return () => clearTimeout(minuterie);
  }, [enCours]);

  const presser = () => {
    setIssue(null);
    setLent(false);
    demarrer(async () => {
      let rendue: IssueDuReleve;
      try {
        rendue = await action();
      } catch {
        rendue = { issue: "impossible" };
      }
      setIssue(rendue);
    });
  };

  const echec = !enCours && issue !== null && issue.issue !== "releve" && issue.issue !== "en_cours";
  return (
    <div className="flex flex-col items-start sm:items-end">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
        {children}
        <Button
          variant="outline"
          disabled={enCours}
          onClick={presser}
          className="h-11 bg-nuit-carte px-4 font-heading text-base font-semibold tracking-tight text-foin disabled:opacity-40"
        >
          Relever maintenant
        </Button>
      </div>
      <p role="status" aria-live="polite" className={cn("mt-2 text-sm sm:text-right", echec ? "text-foin" : "text-brume")}>
        <Retour enCours={enCours} lent={lent} issue={issue} />
      </p>
    </div>
  );
}
