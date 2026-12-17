import { GroupeComptes, GroupeInscriptions, GroupeNotifications } from "@/components/bloc-audience";
import { BlocMonetisation } from "@/components/bloc-monetisation";
import { BlocSante } from "@/components/bloc-sante";
import { EtatDegrade } from "@/components/etat-degrade";
import { dateEtHeure } from "@/components/format";
import { GroupeStores } from "@/components/groupe-stores";
import { JAMAIS_RELEVEE, SOURCES } from "@/components/libelles";
import { NavigationLaterale } from "@/components/menu-des-sections";
import { MenuTelephone } from "@/components/menu-telephone";
import { incidentDe, sansValeurDeLApp } from "@/components/note-d-incident";
import { ReleverMaintenant } from "@/components/relever-maintenant";
import { SelecteurDePeriode } from "@/components/selecteur-de-periode";
import { SurTitre } from "@/components/sur-titre";
import { SidebarProvider } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { VueAudience } from "@/services/audience";
import type { EtatDeLEcran, VueEcran } from "@/services/etat-des-sources";
import type { VueEvolution } from "@/services/evolution";
import type { VueMonetisation } from "@/services/monetisation";
import type { IssueDuReleve } from "@/services/releve-a-la-demande";
import type { VueSante } from "@/services/sante";
import type { VueSauvegarde } from "@/services/sauvegarde";
import { type CleDeSection, type VueDuMenu, sectionDe } from "@/services/sections";
import type { VueStores } from "@/services/stores";

/** La date du dernier relevé, dans l'en-tête : elle vaut pour tous les chiffres de la section. */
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

/** La mention de la démonstration, sous le titre : elle vaut pour tous les chiffres, comme la date du relevé. */
function MentionDeDemonstration() {
  return (
    <p className="mt-2 text-sm text-brume">
      <span className="text-foin">Données fictives</span> : les chiffres sont générés.
    </p>
  );
}

/** L'état de l'écran, sous l'en-tête : un seul EtatDegrade à la fois (design system, « L'écran du cockpit »). */
function EtatDeLEcranVu({
  etat,
  demonstration,
  avecBouton,
}: {
  etat: EtatDeLEcran;
  demonstration: boolean;
  /** « Relever maintenant » est dans l'en-tête (lot 6) : l'état « aucun relevé » le nomme. */
  avecBouton: boolean;
}) {
  switch (etat.etat) {
    case "aucun_releve":
      // La démonstration est une base fixe : un visiteur ne peut pas lancer le relevé, la phrase dit ce qui manque.
      if (demonstration) {
        return <EtatDegrade titre="Aucun relevé pour l’instant.">La base de démonstration n’a pas encore été remplie.</EtatDegrade>;
      }
      return avecBouton ? (
        <EtatDegrade titre="Aucun relevé pour l’instant.">
          <span className="text-foin">Relever maintenant</span> fait le premier.
        </EtatDegrade>
      ) : (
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
            JAMAIS_RELEVEE[etat.source]
          )}
        </EtatDegrade>
      );
    default:
      return null;
  }
}

type Props = {
  /** La section montrée (lot 12) : Téléchargements, Dans l'app ou Monitoring. */
  section: CleDeSection;
  /** Le menu des sections ; sans lui, la section s'affiche seule. */
  menu?: VueDuMenu;
  audience?: VueAudience | null;
  monetisation?: VueMonetisation | null;
  /** L'évolution des chiffres sur la période choisie (lot 4). */
  evolution?: VueEvolution | null;
  sante?: VueSante | null;
  /** La date de la dernière sauvegarde sur le NAS (lot 9, version personnelle). */
  sauvegarde?: VueSauvegarde | null;
  /** Les stores (lot 7) : installations, conversion, taux d'inscription, plantages. */
  stores?: VueStores | null;
  /** La date du dernier relevé et l'état des sources ; sans elle, l'écran se fie à l'audience. */
  ecran?: VueEcran;
  /** La démonstration en ligne : le jeu fictif, sur une base fixe (lot 10). */
  demonstration?: boolean;
  /** « Relever maintenant » (lot 6), version personnelle seulement : jamais affiché en démonstration. */
  releverMaintenant?: () => Promise<IssueDuReleve>;
};

/** Le contenu d'une section : chaque groupe suit sa propre source (lot 12). */
function ContenuDeLaSection({ section, audience = null, monetisation = null, evolution = null, sante = null, sauvegarde = null, stores = null, ecran }: Props) {
  const app = ecran?.sources.app ?? null;
  // Les chiffres de la base de l'app : son incident est écrit sur chacun ; sans valeur, le mot de son état.
  const incident = incidentDe(app);
  const sansValeur = sansValeurDeLApp(app);
  const etatsDesStores = { app_store: ecran?.sources.app_store ?? null, google_play: ecran?.sources.google_play ?? null };
  switch (section) {
    case "telechargements":
      return (
        <>
          {stores ? <GroupeStores vue={stores} etats={etatsDesStores} premier /> : null}
          <GroupeInscriptions
            evolution={evolution}
            incident={incident}
            sansValeur={sansValeur}
            app={app}
            stores={stores}
            etatsDesStores={etatsDesStores}
          />
        </>
      );
    case "app":
      return (
        <>
          <GroupeComptes audience={audience} evolution={evolution} incident={incident} sansValeur={sansValeur} />
          <GroupeNotifications audience={audience} evolution={evolution} incident={incident} sansValeur={sansValeur} />
          <BlocMonetisation monetisation={monetisation} evolution={evolution} incident={incident} sansValeur={sansValeur} />
        </>
      );
    default:
      return (
        <BlocSante
          sante={sante}
          app={app}
          sauvegarde={ecran?.sources.sauvegarde ?? null}
          derniereSauvegarde={sauvegarde}
          stores={stores}
          etatsDesStores={etatsDesStores}
        />
      );
  }
}

/**
 * L'écran d'une section (lot 12), d'après docs/designs/lot-7.html (section 6) et docs/designs/lot-12.html : le menu
 * (sur PC à gauche, au téléphone dépliant depuis l'en-tête), puis l'en-tête de la section (son titre, la date du dernier
 * relevé ; en démonstration, la mention « données fictives » ; en version personnelle, « Relever maintenant », lot 6),
 * l'état de l'écran, le sélecteur de période là où une évolution en dépend, et le contenu. Sans relevé : un seul
 * EtatDegrade, aucun chiffre.
 */
export function EcranDeSection(props: Props) {
  const { section, menu, audience = null, evolution = null, ecran, demonstration = false, releverMaintenant } = props;
  const { titre, avecPeriode } = sectionDe(section);
  const dernierReleve = ecran ? ecran.dernierReleve : (audience?.faitLe ?? null);
  const etat: EtatDeLEcran = ecran ? ecran.etat : audience ? { etat: "a_jour" } : { etat: "aucun_releve" };
  const date = dernierReleve ? <DernierReleve faitLe={dernierReleve} /> : null;
  // La démonstration est une base fixe : jamais de bouton, même si une action est passée.
  const bouton = !demonstration && releverMaintenant ? releverMaintenant : null;
  return (
    <SidebarProvider>
      {menu ? <NavigationLaterale menu={menu} demonstration={demonstration} /> : null}
      <main className="mx-auto w-full min-w-0 max-w-ecran px-4 py-6 sm:px-8 sm:py-8">
        <header>
          {menu ? (
            <div className="mb-4">
              <MenuTelephone menu={menu} demonstration={demonstration} />
            </div>
          ) : null}
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <div>
              {/* Sur PC, le nom du produit est en tête du menu. */}
              <SurTitre className={cn(menu && "sm:hidden")}>{demonstration ? "Couvrir or not · démonstration" : "Couvrir or not"}</SurTitre>
              <h1 className="font-heading text-titre font-bold tracking-tight text-foin">{titre}</h1>
              {demonstration ? <MentionDeDemonstration /> : null}
            </div>
            {bouton ? <ReleverMaintenant action={bouton}>{date}</ReleverMaintenant> : date}
          </div>
        </header>
        {etat.etat === "a_jour" ? null : (
          <div className="mt-8">
            <EtatDeLEcranVu etat={etat} demonstration={demonstration} avecBouton={bouton !== null} />
          </div>
        )}
        {etat.etat === "aucun_releve" ? null : (
          <>
            {avecPeriode && evolution ? (
              <SelecteurDePeriode periode={evolution.periode} options={evolution.options} depuis={evolution.depuis} />
            ) : null}
            <div className="mt-6">
              <ContenuDeLaSection {...props} />
            </div>
          </>
        )}
      </main>
    </SidebarProvider>
  );
}
