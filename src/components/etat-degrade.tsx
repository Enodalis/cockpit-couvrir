import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/**
 * EtatDegrade du design system : deux phrases sur nuit-haute, ce qui manque en foin, la suite en brume. Ni icône,
 * ni rouge, ni bouton de fermeture.
 */
export function EtatDegrade({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <Alert role="status" className="gap-1 rounded-xl border-0 bg-nuit-haute px-4 py-3">
      <AlertTitle className="text-base font-normal text-foin">{titre}</AlertTitle>
      <AlertDescription className="text-sm text-brume">{children}</AlertDescription>
    </Alert>
  );
}
