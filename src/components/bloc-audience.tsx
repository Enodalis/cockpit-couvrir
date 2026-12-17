import { Chiffre, evolutionDe } from "@/components/chiffre";
import { entier, pourcentage, uneDecimale } from "@/components/format";
import { GraphiqueCourbes } from "@/components/graphique-courbes";
import { GroupeDeChiffres } from "@/components/groupe-de-chiffres";
import { CarteTauxDInscription } from "@/components/groupe-stores";
import { type Incident, type SansValeur, notesDe } from "@/components/note-d-incident";
import { SurTitre } from "@/components/sur-titre";
import type { EtatsDesStores } from "@/components/tableau-stores";
import type { EtatDeSourceVu } from "@/services/etat-des-sources";
import type { VueAudience } from "@/services/audience";
import type { VueEvolution } from "@/services/evolution";
import type { VueStores } from "@/services/stores";

/**
 * La carte des nouveaux utilisateurs (lot 11, design system « Chiffre · valeur de la période ») : les comptes créés
 * pendant la période choisie, sa période dans le complément, ni tracé ni variation. Tant que le dernier relevé ne les a
 * pas comptés, « Dès le prochain relevé ».
 */
function NouveauxUtilisateurs({ evolution, note }: { evolution: VueEvolution; note?: ReturnType<typeof notesDe>["carte"] }) {
  const { nouveauxUtilisateurs, periode } = evolution;
  return nouveauxUtilisateurs === null ? (
    <Chiffre libelle="Nouveaux utilisateurs" absent="Dès le prochain relevé" note={note} />
  ) : (
    <Chiffre
      libelle="Nouveaux utilisateurs"
      valeur={entier(nouveauxUtilisateurs)}
      complement={`comptes créés en ${periode} jours`}
      note={note}
    />
  );
}

/** Les cartes d'un groupe quand la base de l'app n'a aucune valeur : le mot de son état et sa note (lots 5 et 12). */
function carteSansValeur({ mot, note }: SansValeur) {
  return function carte(libelle: string) {
    return <Chiffre key={libelle} libelle={libelle} absent={mot} note={note} />;
  };
}

type DeLApp = {
  audience: VueAudience | null;
  evolution?: VueEvolution | null;
  incident?: Incident | null;
  /** La base de l'app n'a aucune valeur (jamais relevée, non branchée). */
  sansValeur?: SansValeur | null;
};

/**
 * Le groupe Comptes (lot 1), d'après docs/designs/lot-1.html et lot-11.html : les courbes des comptes, puis leurs
 * trois cartes. Le premier groupe de la section Dans l'app (lot 12).
 */
export function GroupeComptes({ audience, evolution, incident, sansValeur }: DeLApp) {
  if (!audience) {
    if (!sansValeur) return null;
    const carte = carteSansValeur(sansValeur);
    return (
      <GroupeDeChiffres titre="Comptes" premier>
        {carte("Utilisateurs")}
        {carte("Utilisateurs actifs")}
        {carte("Chevaux")}
      </GroupeDeChiffres>
    );
  }
  const { utilisateurs, utilisateursActifs, chevaux } = audience;
  const { carte: note, graphique: noteGraphique } = notesDe(incident);
  return (
    <>
      {evolution ? (
        <>
          <SurTitre className="mb-2">Comptes</SurTitre>
          <GraphiqueCourbes
            titre="Évolution des comptes"
            sousTitre={`Sur ${evolution.periode} jours`}
            note={noteGraphique}
            periode={evolution.periode}
            courbes={[
              { cle: "utilisateurs", nom: "Utilisateurs", court: "Utilisateurs", couleur: "serie-1", points: evolution.chiffres.utilisateurs.points },
              {
                cle: "utilisateursActifs",
                nom: "Utilisateurs actifs",
                mention: "approché",
                court: "Actifs",
                couleur: "serie-2",
                points: evolution.chiffres.utilisateursActifs.points,
              },
              { cle: "chevaux", nom: "Chevaux", court: "Chevaux", couleur: "serie-3", points: evolution.chiffres.chevaux.points },
            ]}
          />
        </>
      ) : null}
      <GroupeDeChiffres titre="Comptes" premier sansTitre={Boolean(evolution)}>
        <Chiffre
          sansTrace
          libelle="Utilisateurs"
          valeur={entier(utilisateurs.valeur)}
          complement="comptes créés"
          approche={utilisateurs.approche}
          evolution={evolutionDe(evolution, "utilisateurs")}
          note={note}
        />
        <Chiffre
          sansTrace
          libelle="Utilisateurs actifs"
          valeur={entier(utilisateursActifs.valeur)}
          complement="sur 30 jours"
          approche={utilisateursActifs.approche}
          evolution={evolutionDe(evolution, "utilisateursActifs")}
          note={note}
        />
        <Chiffre
          sansTrace
          libelle="Chevaux"
          valeur={entier(chevaux.valeur)}
          complement={`${uneDecimale(audience.chevauxParUtilisateur)} par utilisateur`}
          approche={chevaux.approche}
          evolution={evolutionDe(evolution, "chevaux")}
          note={note}
        />
      </GroupeDeChiffres>
    </>
  );
}

/** Le groupe Notifications (lot 1) : la part des utilisateurs qui les ont activées, et les envoyées par utilisateur. */
export function GroupeNotifications({ audience, evolution, incident, sansValeur }: DeLApp) {
  if (!audience) {
    if (!sansValeur) return null;
    const carte = carteSansValeur(sansValeur);
    return (
      <GroupeDeChiffres titre="Notifications">
        {carte("Activées")}
        {carte("Envoyées")}
      </GroupeDeChiffres>
    );
  }
  const { utilisateurs, notificationsActivees } = audience;
  const { carte: note } = notesDe(incident);
  return (
    <GroupeDeChiffres titre="Notifications">
      <Chiffre
        libelle="Activées"
        valeur={pourcentage(notificationsActivees.part)}
        complement={`${entier(notificationsActivees.valeur)} utilisateurs sur ${entier(utilisateurs.valeur)}`}
        approche={notificationsActivees.approche}
        evolution={evolutionDe(evolution, "notificationsActivees")}
        note={note}
      />
      <Chiffre
        libelle="Envoyées"
        valeur={uneDecimale(audience.notificationsEnvoyeesParUtilisateur)}
        complement="par utilisateur, sur 30 jours"
        evolution={evolutionDe(evolution, "notificationsEnvoyees")}
        note={note}
      />
    </GroupeDeChiffres>
  );
}

/**
 * Le groupe Inscriptions (lots 7 et 11) : les nouveaux utilisateurs de la période (la base de l'app) et le taux
 * d'inscription (les stores et la base de l'app). Dans la section Téléchargements, après les stores (lot 12) ; chaque
 * carte suit sa propre source.
 */
export function GroupeInscriptions({
  evolution,
  incident,
  sansValeur,
  app = null,
  stores = null,
  etatsDesStores = {},
}: Omit<DeLApp, "audience"> & { app?: EtatDeSourceVu | null; stores?: VueStores | null; etatsDesStores?: EtatsDesStores }) {
  const { carte: note } = notesDe(incident);
  // Sans comptes créés comptés par le dernier relevé, et sans la base de l'app : son état, pas « Dès le prochain relevé ».
  const nouveaux =
    sansValeur && (!evolution || evolution.nouveauxUtilisateurs === null) ? (
      carteSansValeur(sansValeur)("Nouveaux utilisateurs")
    ) : evolution ? (
      <NouveauxUtilisateurs evolution={evolution} note={note} />
    ) : null;
  if (!nouveaux && !stores) return null;
  return (
    <GroupeDeChiffres titre="Inscriptions">
      {nouveaux}
      {stores ? <CarteTauxDInscription vue={stores} etats={etatsDesStores} app={app} /> : null}
    </GroupeDeChiffres>
  );
}
