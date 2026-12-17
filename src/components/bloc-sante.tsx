import type { ReactNode } from "react";
import { CarteSauvegarde } from "@/components/carte-sauvegarde";
import { Chiffre } from "@/components/chiffre";
import { dateEtHeure, entier, jourCourt, megaoctets, pourcentage } from "@/components/format";
import { GraphiqueBarres } from "@/components/graphique-barres";
import { GraphiqueParJour } from "@/components/graphique-par-jour";
import { GroupeDeChiffres } from "@/components/groupe-de-chiffres";
import { GroupePlantages } from "@/components/groupe-stores";
import {
  COULEURS_DES_MOTIFS_METEO,
  COULEURS_DES_PLATEFORMES,
  MOTIFS_D_ECHEC_METEO,
  ORIGINES_D_ERREUR,
  PLATEFORMES,
  couleur,
} from "@/components/libelles";
import { incidentDe, notePasEncoreReleve, notesDe } from "@/components/note-d-incident";
import { TableauTaches } from "@/components/tableau-taches";
import type { EtatsDesStores } from "@/components/tableau-stores";
import type { EtatDeSourceVu } from "@/services/etat-des-sources";
import type { VueSante } from "@/services/sante";
import type { VueSauvegarde } from "@/services/sauvegarde";
import type { VueStores } from "@/services/stores";

type Props = {
  sante: VueSante | null;
  /** L'état de la base de l'app, d'où viennent les chiffres du bloc. */
  app: EtatDeSourceVu | null;
  /** L'état de la sauvegarde : branchée au lot 9, sur le VPS. */
  sauvegarde: EtatDeSourceVu | null;
  /** La date de la dernière sauvegarde sur le NAS (lot 9), ou rien tant qu'aucun reçu n'a été lu. */
  derniereSauvegarde?: VueSauvegarde | null;
  /** Les stores (lot 7), pour les plantages, et l'état de chacun. */
  stores?: VueStores | null;
  etatsDesStores?: EtatsDesStores;
};

const TITRE = (
  <h2 id="bloc-sante" className="mt-8 mb-3 font-heading text-lg font-semibold tracking-tight text-foin">
    Santé technique
  </h2>
);

/** Les cartes d'une source qui n'a encore jamais répondu : aucune valeur, la raison et la date en note. */
function PasEncoreReleve({ depuis, sauvegarde }: { depuis: string; sauvegarde: ReactNode }) {
  const carte = (libelle: string) => (
    <Chiffre
      libelle={libelle}
      absent="Pas encore relevé"
      note={notePasEncoreReleve(depuis)}
    />
  );
  return (
    <section aria-labelledby="bloc-sante">
      {TITRE}
      <GroupeDeChiffres titre="Météo" premier>
        {carte("Réceptions en échec")}
        {carte("Dernier échec")}
      </GroupeDeChiffres>
      <GroupeDeChiffres titre="Erreurs de l’app">
        {carte("Erreurs remontées")}
        {carte("Erreurs hier")}
      </GroupeDeChiffres>
      <GroupeDeChiffres titre="Tâches planifiées">
        {carte("En échec")}
        {carte("Échecs")}
      </GroupeDeChiffres>
      <GroupeDeChiffres titre="Base et sauvegarde">
        {carte("Taille de la base")}
        {sauvegarde}
      </GroupeDeChiffres>
    </section>
  );
}

/**
 * Le bloc Santé technique, d'après docs/designs/lot-5.html et lot-11.html : la météo d'abord, puis les erreurs de l'app
 * (comptées à part : ce sont deux sources), les tâches planifiées, la base et sa sauvegarde. Quand la base de l'app est en échec, chaque carte et chaque graphique qui en vient porte la
 * date de ses valeurs.
 */
export function BlocSante({ sante, app, sauvegarde, derniereSauvegarde = null, stores = null, etatsDesStores = {} }: Props) {
  // La sauvegarde est une autre source : sa carte ne porte jamais l'incident de la base de l'app.
  const carteSauvegarde = <CarteSauvegarde etat={sauvegarde} vue={derniereSauvegarde} />;
  if (!sante) {
    return app?.etat === "pas_encore_relevee" ? <PasEncoreReleve depuis={app.depuis} sauvegarde={carteSauvegarde} /> : null;
  }

  const { carte: note, graphique: noteGraphique } = notesDe(incidentDe(app));

  const { erreurs, taches, meteo, base } = sante;
  const plateformes = (["ios", "android", "web"] as const).filter((p) => erreurs.parPlateforme[p] > 0);
  // Une plateforme garde sa couleur dans chaque graphique, qu'une autre ait des erreurs ou non (lot 11).
  const series = (plateformes.length > 0 ? plateformes : (["ios"] as const)).map((p) => ({
    cle: p,
    nom: PLATEFORMES[p],
    couleur: COULEURS_DES_PLATEFORMES[p],
  }));
  const repartitionParPlateforme = plateformes.map((p) => `${PLATEFORMES[p]} ${entier(erreurs.parPlateforme[p])}`);
  const dernierEchec = meteo.dernierEchec ? dateEtHeure(meteo.dernierEchec.le) : null;

  return (
    <section aria-labelledby="bloc-sante">
      {TITRE}

      <GroupeDeChiffres titre="Météo" premier>
        <Chiffre
          libelle="Réceptions en échec"
          valeur={entier(meteo.echecs)}
          complement={`sur 30 jours, sur ${entier(meteo.tentatives)} tentatives`}
          note={note}
        />
        <Chiffre
          libelle="Dernier échec"
          valeur={dernierEchec ? dernierEchec.date : "Aucun"}
          complement={
            dernierEchec && meteo.dernierEchec
              ? `à ${dernierEchec.heure} · ${MOTIFS_D_ECHEC_METEO[meteo.dernierEchec.motif].long}`
              : "sur 30 jours"
          }
          note={note}
        />
      </GroupeDeChiffres>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <GraphiqueParJour
          titre="Échecs de réception par jour"
          sousTitre="Sur 30 jours · planifiées et à la demande"
          note={noteGraphique}
          series={[{ cle: "echecs", nom: "Échecs", couleur: "serie-1" }]}
          jours={meteo.parJour.map((j) => ({ jour: j.jour, valeurs: { echecs: j.echecs } }))}
        />
        <GraphiqueBarres
          titre="Par motif"
          sousTitre="Sur 30 jours"
          note={noteGraphique}
          donnees={meteo.parMotif.map((m) => ({
            libelle: MOTIFS_D_ECHEC_METEO[m.motif].court,
            valeur: m.nombre,
            couleur: couleur(COULEURS_DES_MOTIFS_METEO[m.motif]),
          }))}
          nomDeLaValeur="Échecs"
          valeursEcrites
        />
      </div>

      <GroupeDeChiffres titre="Erreurs de l’app">
        <Chiffre libelle="Erreurs remontées" valeur={entier(erreurs.total)} complement="sur 30 jours" note={note} />
        <Chiffre
          libelle="Erreurs hier"
          valeur={entier(erreurs.hier.nombre)}
          complement={`reçues le ${jourCourt(erreurs.hier.jour)}`}
          note={note}
        />
      </GroupeDeChiffres>
      <div className="mt-4 grid grid-cols-1 gap-4">
        <GraphiqueParJour
          titre="Erreurs par jour"
          sousTitre={
            erreurs.total > 0
              ? `Sur 30 jours · ${entier(erreurs.total)} erreurs, ${repartitionParPlateforme.join(" et ")}`
              : "Sur 30 jours · aucune erreur"
          }
          note={noteGraphique}
          series={series}
          legende
          jours={erreurs.parJour.map((j) => ({ jour: j.jour, valeurs: j.parPlateforme }))}
        />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <GraphiqueBarres
          titre="Par version"
          sousTitre="Sur 30 jours · production seulement"
          note={noteGraphique}
          donnees={erreurs.parVersion.map((v) => ({ libelle: v.version, valeur: v.nombre, valeurs: v.parPlateforme }))}
          nomDeLaValeur="Erreurs"
          valeursEcrites
          series={series}
        />
        <GraphiqueBarres
          titre="Par origine"
          sousTitre="Sur 30 jours · où l’erreur est survenue dans l’app"
          note={noteGraphique}
          donnees={erreurs.parOrigine.map((o) => ({
            libelle: ORIGINES_D_ERREUR[o.origine],
            valeur: o.nombre,
            valeurs: o.parPlateforme,
          }))}
          nomDeLaValeur="Erreurs"
          valeursEcrites
          series={series}
        />
      </div>

      {stores ? <GroupePlantages vue={stores} etats={etatsDesStores} /> : null}

      <GroupeDeChiffres titre="Tâches planifiées">
        <Chiffre
          libelle="En échec"
          valeur={entier(taches.enEchec)}
          complement={`sur ${entier(taches.total)} tâches, à leur dernier passage`}
          note={note}
        />
        <Chiffre
          libelle="Échecs"
          valeur={entier(taches.echecs)}
          complement={`sur 30 jours, pour ${entier(taches.passages)} passages`}
          note={note}
        />
      </GroupeDeChiffres>
      <div className="mt-4 grid grid-cols-1 gap-4">
        <TableauTaches taches={taches.liste} note={noteGraphique} />
      </div>

      <GroupeDeChiffres titre="Base et sauvegarde">
        <Chiffre
          libelle="Taille de la base"
          valeur={megaoctets(base.tailleOctets)}
          complement={`${pourcentage(base.part)} des ${megaoctets(base.limiteOctets)} de l’offre gratuite`}
          note={note}
        />
        {carteSauvegarde}
      </GroupeDeChiffres>
    </section>
  );
}
