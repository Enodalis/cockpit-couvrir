import { Chiffre, evolutionDe } from "@/components/chiffre";
import { entier, pourcentage, uneDecimale } from "@/components/format";
import { GroupeDeChiffres } from "@/components/groupe-de-chiffres";
import { type Incident, notePasEncoreReleve, notesDe } from "@/components/note-d-incident";
import type { VueAudience } from "@/services/audience";
import type { VueEvolution } from "@/services/evolution";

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
      <GroupeDeChiffres titre="Notifications">
        {carte("Activées")}
        {carte("Envoyées")}
      </GroupeDeChiffres>
    </section>
  );
}

/**
 * Le bloc Audience et conversion (lot 1), d'après docs/designs/lot-1.html ; l'évolution de chaque chiffre (lot 4) ;
 * la note d'incident quand la base de l'app est en échec, et ses cartes sans valeur quand elle n'a jamais répondu
 * (lot 5).
 */
export function BlocAudience({
  audience,
  evolution,
  incident,
  jamaisReleveeDepuis,
}: {
  audience: VueAudience | null;
  evolution?: VueEvolution | null;
  incident?: Incident | null;
  /** La base de l'app n'a jamais répondu : depuis quand. */
  jamaisReleveeDepuis?: string | null;
}) {
  if (!audience) return jamaisReleveeDepuis ? <AudiencePasEncoreRelevee depuis={jamaisReleveeDepuis} /> : null;
  const { utilisateurs, utilisateursActifs, chevaux, notificationsActivees } = audience;
  const note = notesDe(incident).carte;
  return (
    <section aria-labelledby="bloc-audience">
      {TITRE}
      <GroupeDeChiffres titre="Comptes" premier>
        <Chiffre
          libelle="Utilisateurs"
          valeur={entier(utilisateurs.valeur)}
          complement="comptes créés"
          approche={utilisateurs.approche}
          evolution={evolutionDe(evolution, "utilisateurs")}
          note={note}
        />
        <Chiffre
          libelle="Utilisateurs actifs"
          valeur={entier(utilisateursActifs.valeur)}
          complement="sur 30 jours"
          approche={utilisateursActifs.approche}
          evolution={evolutionDe(evolution, "utilisateursActifs")}
          note={note}
        />
        <Chiffre
          libelle="Chevaux"
          valeur={entier(chevaux.valeur)}
          complement={`${uneDecimale(audience.chevauxParUtilisateur)} par utilisateur`}
          approche={chevaux.approche}
          evolution={evolutionDe(evolution, "chevaux")}
          note={note}
        />
      </GroupeDeChiffres>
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
