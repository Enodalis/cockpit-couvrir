import { BlocAudience } from "@/components/bloc-audience";
import { BlocMonetisation } from "@/components/bloc-monetisation";
import { BlocSante } from "@/components/bloc-sante";
import { ChoixDePeriode } from "@/components/choix-de-periode";
import { EtatDegrade } from "@/components/etat-degrade";
import { dateEtHeure } from "@/components/format";
import { SOURCES } from "@/components/libelles";
import { incidentDe, jamaisReleveeDepuis } from "@/components/note-d-incident";
import { SurTitre } from "@/components/sur-titre";
import type { VueAudience } from "@/services/audience";
import type { EtatDeLEcran, VueEcran } from "@/services/etat-des-sources";
import type { VueEvolution } from "@/services/evolution";
import type { VueMonetisation } from "@/services/monetisation";
import type { VueSante } from "@/services/sante";

/** La date du dernier relevé, dans l'en-tête : elle vaut pour tous les chiffres de l'écran. */
function DernierReleve({ faitLe }: { faitLe: string }) {
  const { date, heure } = dateEtHeure(faitLe);
  return (
    <p className="text-sm text-brume">
      Dernier relevé le {date} à <span className="text-foin">{heure}</span>
    </p>
  );
}

/** « 14 déc. à 06:00 », l'heure en foin. */
function DateDuReleve({ moment }: { moment: string }) {
  const { date, heure } = dateEtHeure(moment);
  return (
    <>
      {date} à <span className="text-foin">{heure}</span>
    </>
  );
}

/** L'état de l'écran, sous l'en-tête : un seul EtatDegrade à la fois (design system, « L'écran du cockpit »). */
function EtatDeLEcranVu({ etat }: { etat: EtatDeLEcran }) {
  switch (etat.etat) {
    case "aucun_releve":
      return (
        <EtatDegrade titre="Aucun relevé pour l’instant.">
          Lancez <span className="text-foin">pnpm releve</span> pour faire le premier.
        </EtatDegrade>
      );
    case "en_retard":
      return (
        <EtatDegrade titre="Le relevé du jour n’a pas tourné.">
          Dernier relevé le <DateDuReleve moment={etat.dernierReleve} />.
        </EtatDegrade>
      );
    case "source_en_echec":
      return (
        <EtatDegrade titre={`${SOURCES[etat.source]} n’a pas répondu.`}>
          {etat.valeurDu ? (
            <>
              Ses chiffres datent du <DateDuReleve moment={etat.valeurDu} />
              {etat.autresAJour ? " ; les autres sources sont à jour." : "."}
            </>
          ) : (
            "Elle n’a encore jamais été relevée."
          )}
        </EtatDegrade>
      );
    default:
      return null;
  }
}

/**
 * L'écran du cockpit, d'après docs/designs/lot-1.html à lot-5.html : l'en-tête et la date du dernier relevé, l'état
 * de l'écran, le choix de période, puis les blocs dans un ordre fixe. Sans relevé : un seul EtatDegrade, aucun chiffre.
 */
export function EcranCockpit({
  audience,
  monetisation,
  evolution = null,
  sante = null,
  ecran,
}: {
  audience: VueAudience | null;
  monetisation: VueMonetisation | null;
  /** L'évolution des chiffres sur la période choisie (lot 4). */
  evolution?: VueEvolution | null;
  sante?: VueSante | null;
  /** La date du dernier relevé et l'état des sources ; sans elle, l'écran se fie à l'audience. */
  ecran?: VueEcran;
}) {
  const dernierReleve = ecran ? ecran.dernierReleve : (audience?.faitLe ?? null);
  const etat: EtatDeLEcran = ecran ? ecran.etat : audience ? { etat: "a_jour" } : { etat: "aucun_releve" };
  // Les chiffres des blocs viennent de la base de l'app : son incident est écrit sur chacun.
  const incident = incidentDe(ecran?.sources.app);
  const jamais = jamaisReleveeDepuis(ecran?.sources.app);
  return (
    <main className="mx-auto w-full max-w-ecran px-4 py-6 sm:px-8 sm:py-8">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <SurTitre>Couvrir or not</SurTitre>
          <h1 className="font-heading text-titre font-bold tracking-tight text-foin">Cockpit</h1>
        </div>
        {dernierReleve ? <DernierReleve faitLe={dernierReleve} /> : null}
      </header>
      {etat.etat === "a_jour" ? null : (
        <div className="mt-8">
          <EtatDeLEcranVu etat={etat} />
        </div>
      )}
      {etat.etat === "aucun_releve" ? null : (
        <>
          {evolution ? (
            <div className="mt-6 sm:w-[calc((100%-2rem)/3)]">
              <ChoixDePeriode periode={evolution.periode} options={evolution.options} />
            </div>
          ) : null}
          <BlocAudience audience={audience} evolution={evolution} incident={incident} jamaisReleveeDepuis={jamais} />
          <BlocMonetisation
            monetisation={monetisation}
            evolution={evolution}
            incident={incident}
            jamaisReleveeDepuis={jamais}
          />
          <BlocSante sante={sante} app={ecran?.sources.app ?? null} sauvegarde={ecran?.sources.sauvegarde ?? null} />
        </>
      )}
    </main>
  );
}
