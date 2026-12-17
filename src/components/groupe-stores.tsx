import { Chiffre } from "@/components/chiffre";
import { entier, jourCourt, pourcentage } from "@/components/format";
import { GraphiqueParJour } from "@/components/graphique-par-jour";
import { GraphiqueSansValeur } from "@/components/graphique-sans-valeur";
import { GroupeDeChiffres } from "@/components/groupe-de-chiffres";
import { COULEURS_DES_STORES, STORES } from "@/components/libelles";
import { NoteDIncident, incidentDe, sansValeurDeLApp } from "@/components/note-d-incident";
import { cn } from "@/lib/utils";
import type { EtatDeSourceVu } from "@/services/etat-des-sources";
import { SurTitre } from "@/components/sur-titre";
import { type EtatsDesStores, TableauStores } from "@/components/tableau-stores";
import { type NomDeStore, STORES as ORDRE_DES_STORES, type VueStores } from "@/services/stores";

type Props = { vue: VueStores; etats: EtatsDesStores };

/** Un store branché : sa source a un accès, qu'elle ait répondu ou non. */
const estBranche = (etats: EtatsDesStores, store: NomDeStore) => Boolean(etats[store]) && etats[store]?.etat !== "non_branchee";
/** L'incident du premier store en échec, ou rien. */
const premierIncident = (etats: EtatsDesStores, stores: readonly NomDeStore[]) =>
  stores.map((s) => incidentDe(etats[s])).find((i) => i !== null) ?? null;
/** « App Store et Google Play » */
const enumerer = (noms: string[]) => (noms.length < 2 ? noms.join("") : `${noms.slice(0, -1).join(", ")} et ${noms[noms.length - 1]}`);

/**
 * Les installations par jour (lot 7) : un seul graphique où les stores s'additionnent, empilés aux couleurs de leur
 * plateforme ; le total de la période dans le sous-titre, celui du jour dans l'infobulle. Un store non branché garde sa
 * place dans la légende, sans carré : rien n'est empilé pour lui.
 */
function GraphiqueInstallations({ vue, etats }: Props) {
  const avecValeurs = ORDRE_DES_STORES.filter((s) => vue.stores[s] !== null);
  if (!vue.au || avecValeurs.length === 0) {
    const aucunBranche = !ORDRE_DES_STORES.some((s) => estBranche(etats, s));
    return (
      <GraphiqueSansValeur
        titre="Installations par jour"
        sousTitre={`Sur ${vue.periode} jours`}
        mot={aucunBranche ? "Non branché" : "Aucun rapport"}
        note={aucunBranche ? "Aucun store n’est relié au relevé." : "Les stores n’ont encore publié aucun rapport."}
      />
    );
  }
  const noms = avecValeurs.map((s) => STORES[s]);
  const incident = premierIncident(etats, avecValeurs);
  return (
    <GraphiqueParJour
      titre="Installations par jour"
      sousTitre={`Sur ${vue.periode} jours, jusqu’au ${jourCourt(vue.au)} · ${entier(vue.installations)} installations${
        noms.length > 1 ? `, ${enumerer(noms)} cumulés` : ""
      }`}
      note={incident ? <NoteDIncident {...incident} pluriel /> : undefined}
      series={avecValeurs.map((s) => ({ cle: s, nom: STORES[s], couleur: COULEURS_DES_STORES[s] }))}
      legende
      legendeSansCouleur={ORDRE_DES_STORES.filter((s) => vue.stores[s] === null).map(
        (s) => `${STORES[s]} ${estBranche(etats, s) ? "sans rapport" : "non branché"}`,
      )}
      nomDuTotal={{ un: "installation", plusieurs: "installations" }}
      jours={vue.parJour.map((j) => ({ jour: j.jour, valeurs: j.parStore as Record<string, number>, total: j.total }))}
    />
  );
}

/**
 * Le groupe Stores (lot 7) : le tableau par store et les installations par jour, côte à côte sur PC. Le premier groupe
 * de la section Téléchargements (lot 12).
 */
export function GroupeStores({ vue, etats, premier = false }: Props & { premier?: boolean }) {
  return (
    <>
      <SurTitre className={cn("mb-2", !premier && "mt-4")}>Stores</SurTitre>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TableauStores vue={vue} etats={etats} />
        <GraphiqueInstallations vue={vue} etats={etats} />
      </div>
    </>
  );
}

/**
 * Le taux d'inscription (lot 7, `Chiffre` · valeur de la période, approché) : les comptes créés sur les installations,
 * sur les mêmes jours. Sans installation, il dit pourquoi, jamais 0.
 */
export function CarteTauxDInscription({ vue, etats, app = null }: Props & { app?: EtatDeSourceVu | null }) {
  const libelle = "Taux d’inscription";
  const taux = vue.tauxDInscription;
  // Lot 12 : sans la base de l'app, ce sont les comptes créés qui manquent, pas les rapports des stores.
  const sansComptes = sansValeurDeLApp(app);
  if (!taux) {
    const aucunBranche = !ORDRE_DES_STORES.some((s) => estBranche(etats, s));
    if (!aucunBranche && sansComptes) {
      const raison = app?.etat === "non_branchee" ? "la base de l’app n’est pas reliée au relevé" : "la base de l’app n’a jamais répondu";
      return <Chiffre libelle={libelle} approche absent={sansComptes.mot} note={`Il lui faut les comptes créés : ${raison}.`} />;
    }
    return (
      <Chiffre
        libelle={libelle}
        approche
        absent={aucunBranche ? "Non branché" : "Aucun rapport"}
        note={
          aucunBranche
            ? "Il lui faut des installations : aucun store n’est relié au relevé."
            : "Il lui faut des installations : aucun store n’en a encore publié."
        }
      />
    );
  }
  const incident = premierIncident(etats, taux.stores);
  const absents = ORDRE_DES_STORES.filter((s) => !taux.stores.includes(s)).map(
    (s) => ` · sans ${STORES[s]}, ${estBranche(etats, s) ? "sans rapport" : "non branché"}`,
  );
  return (
    <Chiffre
      libelle={libelle}
      approche
      valeur={pourcentage(taux.taux)}
      complement={`${entier(taux.comptes)} comptes pour ${entier(taux.installations)} installations`}
      note={incident ? <NoteDIncident {...incident} /> : `Du ${jourCourt(taux.du)} au ${jourCourt(taux.au)}${absents.join("")}`}
    />
  );
}

/**
 * Le groupe Plantages (lot 7, santé technique) : les plantages iOS des jours qu'Apple a publiés, et combien de jours ;
 * Android et ses blocages attendent le lot 8. Sans jour publié, « Aucun rapport », jamais 0.
 */
export function GroupePlantages({ vue, etats }: Props) {
  const etat = etats.app_store;
  const p = vue.plantages.app_store;
  const incident = incidentDe(etat);
  const android = (libelle: string) => <Chiffre libelle={libelle} absent="Non branché" note="La Play Console n’est pas reliée au relevé." />;
  let ios;
  if (!etat || etat.etat === "non_branchee") {
    ios = <Chiffre libelle="Plantages iOS" absent="Non branché" note="La clé App Store Connect n’est pas configurée." />;
  } else if (!p) {
    ios = <Chiffre libelle="Plantages iOS" absent="Aucun rapport" note="Apple publie les premiers rapports 1 à 2 jours après la demande." />;
  } else if (p.joursPublies === 0) {
    ios = <Chiffre libelle="Plantages iOS" absent="Aucun rapport" note="Apple ne publie pas un jour où moins de 5 utilisateurs sont concernés." />;
  } else {
    ios = (
      <Chiffre
        libelle="Plantages iOS"
        valeur={entier(p.plantages)}
        complement={`sur ${p.jours} jours, jusqu’au ${jourCourt(p.au)}`}
        note={
          incident ? (
            <NoteDIncident {...incident} />
          ) : (
            <>
              <span className="text-foin">{entier(p.joursPublies)}</span> {p.joursPublies > 1 ? "jours publiés" : "jour publié"} sur{" "}
              {p.jours} · seuil d’Apple : 5 utilisateurs
            </>
          )
        }
      />
    );
  }
  return (
    <GroupeDeChiffres titre="Plantages">
      {ios}
      {android("Plantages Android")}
      {android("Blocages Android")}
    </GroupeDeChiffres>
  );
}
