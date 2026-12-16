import { BlocAudience } from "@/components/bloc-audience";
import { BlocMonetisation } from "@/components/bloc-monetisation";
import { EtatDegrade } from "@/components/etat-degrade";
import { dateEtHeure } from "@/components/format";
import { SurTitre } from "@/components/sur-titre";
import type { VueAudience } from "@/services/audience";
import type { VueMonetisation } from "@/services/monetisation";

/** La date du dernier relevé, dans l'en-tête : elle vaut pour tous les chiffres de l'écran. */
function DernierReleve({ faitLe }: { faitLe: string }) {
  const { date, heure } = dateEtHeure(faitLe);
  return (
    <p className="text-sm text-brume">
      Dernier relevé le {date} à <span className="text-foin">{heure}</span>
    </p>
  );
}

/**
 * L'écran du cockpit, d'après docs/designs/lot-1.html et lot-2.html : les blocs dans un ordre fixe. Sans relevé : un
 * seul EtatDegrade, aucun chiffre.
 */
export function EcranCockpit({
  audience,
  monetisation,
}: {
  audience: VueAudience | null;
  monetisation: VueMonetisation | null;
}) {
  return (
    <main className="mx-auto w-full max-w-ecran px-4 py-6 sm:px-8 sm:py-8">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <SurTitre>Couvrir or not</SurTitre>
          <h1 className="font-heading text-titre font-bold tracking-tight text-foin">Cockpit</h1>
        </div>
        {audience ? <DernierReleve faitLe={audience.faitLe} /> : null}
      </header>
      {audience ? (
        <>
          <BlocAudience audience={audience} />
          {monetisation ? <BlocMonetisation monetisation={monetisation} /> : null}
        </>
      ) : (
        <div className="mt-8">
          <EtatDegrade titre="Aucun relevé pour l’instant.">
            Lancez <span className="text-foin">pnpm releve</span> pour faire le premier.
          </EtatDegrade>
        </div>
      )}
    </main>
  );
}
