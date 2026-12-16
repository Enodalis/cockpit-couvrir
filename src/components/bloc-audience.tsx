import { Chiffre, evolutionDe } from "@/components/chiffre";
import { entier, pourcentage, uneDecimale } from "@/components/format";
import { GraphiqueCourbes } from "@/components/graphique-courbes";
import { GroupeDeChiffres } from "@/components/groupe-de-chiffres";
import { CarteTauxDInscription, GroupeStores } from "@/components/groupe-stores";
import { type Incident, notePasEncoreReleve, notesDe } from "@/components/note-d-incident";
import { SurTitre } from "@/components/sur-titre";
import type { EtatsDesStores } from "@/components/tableau-stores";
import type { VueAudience } from "@/services/audience";
import type { VueEvolution } from "@/services/evolution";
import type { VueStores } from "@/services/stores";

const TITRE = (
  <h2 id="bloc-audience" className="mt-8 mb-3 font-heading text-lg font-semibold tracking-tight text-foin">
    Audience et conversion
  </h2>
);

/** Le bloc quand la base de l'app n'a jamais répondu : ses cartes, sans valeur (lot 5). */
function AudiencePasEncoreRelevee({ depuis }: { depuis: string }) {
  const carte = (libelle: string) => (
    <Chiffre libelle={libelle} absent="Pas encore relevé" note={notePasEncoreReleve(depuis)} />
  );
  return (
    <section aria-labelledby="bloc-audience">
      {TITRE}
      <GroupeDeChiffres titre="Comptes" premier>
        {carte("Utilisateurs")}
        {carte("Utilisateurs actifs")}
        {carte("Chevaux")}
      </GroupeDeChiffres>
      <GroupeDeChiffres titre="Inscriptions">{carte("Nouveaux utilisateurs")}</GroupeDeChiffres>
      <GroupeDeChiffres titre="Notifications">
        {carte("Activées")}
        {carte("Envoyées")}
      </GroupeDeChiffres>
    </section>
  );
}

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

/**
 * Le bloc Audience et conversion (lot 1), d'après docs/designs/lot-1.html ; l'évolution de chaque chiffre (lot 4) ;
 * la note d'incident quand la base de l'app est en échec, et ses cartes sans valeur quand elle n'a jamais répondu
 * (lot 5) ; les stores entre Comptes et Inscriptions, et le taux d'inscription à côté des nouveaux utilisateurs (lot 7).
 */
export function BlocAudience({
  audience,
  evolution,
  incident,
  jamaisReleveeDepuis,
  stores = null,
  etatsDesStores = {},
}: {
  audience: VueAudience | null;
  evolution?: VueEvolution | null;
  incident?: Incident | null;
  /** La base de l'app n'a jamais répondu : depuis quand. */
  jamaisReleveeDepuis?: string | null;
  /** Les stores (lot 7) et l'état de chacun. */
  stores?: VueStores | null;
  etatsDesStores?: EtatsDesStores;
}) {
  if (!audience) return jamaisReleveeDepuis ? <AudiencePasEncoreRelevee depuis={jamaisReleveeDepuis} /> : null;
  const { utilisateurs, utilisateursActifs, chevaux, notificationsActivees } = audience;
  const { carte: note, graphique: noteGraphique } = notesDe(incident);
  return (
    <section aria-labelledby="bloc-audience">
      {TITRE}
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
      {stores ? <GroupeStores vue={stores} etats={etatsDesStores} /> : null}
      {evolution || stores ? (
        <GroupeDeChiffres titre="Inscriptions">
          {evolution ? <NouveauxUtilisateurs evolution={evolution} note={note} /> : null}
          {stores ? <CarteTauxDInscription vue={stores} etats={etatsDesStores} /> : null}
        </GroupeDeChiffres>
      ) : null}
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
    </section>
  );
}
