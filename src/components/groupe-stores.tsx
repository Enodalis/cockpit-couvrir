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
/**
 * L'incident du premier store en échec, ou rien. Quand le chiffre mêle plusieurs stores, la note nomme celui qui est en
 * échec (lot 8).
 */
function premierIncident(etats: EtatsDesStores, stores: readonly NomDeStore[]) {
  const enEchec = stores.find((s) => incidentDe(etats[s]) !== null);
  if (!enEchec) return null;
  return { ...incidentDe(etats[enEchec])!, ...(stores.length > 1 ? { source: STORES[enEchec] } : {}) };
}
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
        (s) => `${STORES[s]} ${estBranche(etats, s) ? "aucun rapport" : "non branché"}`,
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
    (s) => ` · sans ${STORES[s]}, ${estBranche(etats, s) ? "aucun rapport" : "non branché"}`,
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

/** « 1 jour », « 5 jours » */
const jours = (n: number) => `${entier(n)} ${n > 1 ? "jours" : "jour"}`;

/**
 * Une carte Android vitals (lot 8) : le nombre de rapports de plantage, ou de blocage (ANR), sur ses 30 jours. Android
 * vitals dit quels jours il couvre : un jour couvert sans rapport est un vrai zéro. Sans aucun jour couvert, « Aucun
 * rapport » ; sans accès configuré, « Non branché » ; en échec, la dernière valeur et sa note.
 */
function CarteAndroid({ sorte, vue, etats }: Props & { sorte: "plantages" | "blocages" }) {
  const libelle = sorte === "plantages" ? "Plantages Android" : "Blocages Android";
  const etat = etats.google_play;
  const p = vue.plantages.google_play;
  if (!etat || etat.etat === "non_branchee") return <Chiffre libelle={libelle} absent="Non branché" note="Le compte de service Google n’est pas configuré." />;
  const nombre = sorte === "plantages" ? p?.plantages : p?.blocages;
  const avec = sorte === "plantages" ? p?.joursAvecPlantages : p?.joursAvecBlocages;
  if (!p || nombre === null || nombre === undefined) {
    return <Chiffre libelle={libelle} absent="Aucun rapport" note="Android vitals n’a encore publié aucun jour pour l’app." />;
  }
  const incident = incidentDe(etat);
  const couverts = p.joursPublies >= p.jours ? `les ${p.jours} jours` : `${jours(p.joursPublies)} sur ${p.jours}`;
  let note;
  if (incident) note = <NoteDIncident {...incident} />;
  else if (nombre === 0) note = `Android vitals couvre ${couverts} : aucun ${sorte === "plantages" ? "plantage" : "blocage"}.`;
  else {
    note =
      sorte === "plantages" ? (
        <>
          <span className="text-foin">{entier(avec ?? 0)}</span> {(avec ?? 0) > 1 ? "jours" : "jour"} avec un plantage sur {p.jours}
        </>
      ) : (
        <>
          <span className="text-foin">{entier(avec ?? 0)}</span> {(avec ?? 0) > 1 ? "jours" : "jour"} sur {p.jours} où l’app ne répondait plus (ANR)
        </>
      );
  }
  return <Chiffre libelle={libelle} valeur={entier(nombre)} complement={`sur ${p.jours} jours, jusqu’au ${jourCourt(p.au)}`} note={note} />;
}

/**
 * Le groupe Plantages (lot 7, santé technique) : les plantages iOS des jours qu'Apple a publiés, et combien de jours ;
 * puis les plantages et les blocages Android (lot 8, Android vitals). Sans jour publié, « Aucun rapport », jamais 0.
 */
export function GroupePlantages({ vue, etats }: Props) {
  const etat = etats.app_store;
  const p = vue.plantages.app_store;
  const incident = incidentDe(etat);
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
      <CarteAndroid sorte="plantages" vue={vue} etats={etats} />
      <CarteAndroid sorte="blocages" vue={vue} etats={etats} />
    </GroupeDeChiffres>
  );
}
