import type { ReactNode } from "react";
import { Chiffre } from "@/components/chiffre";
import { entier, pourcentage, uneDecimale } from "@/components/format";
import { SurTitre } from "@/components/sur-titre";
import type { VueAudience } from "@/services/audience";
import { cn } from "@/lib/utils";

/** Un groupe de chiffres sous son sur-titre : il commence une ligne, trois colonnes sur PC, une sur téléphone. */
function Groupe({ titre, premier = false, children }: { titre: string; premier?: boolean; children: ReactNode }) {
  return (
    <>
      <SurTitre className={cn("mb-2", !premier && "mt-4")}>{titre}</SurTitre>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{children}</div>
    </>
  );
}

/** Le bloc Audience et conversion (lot 1), d'après docs/designs/lot-1.html. */
export function BlocAudience({ audience }: { audience: VueAudience }) {
  const { utilisateurs, utilisateursActifs, chevaux, notificationsActivees } = audience;
  return (
    <section aria-labelledby="bloc-audience">
      <h2 id="bloc-audience" className="mt-8 mb-3 font-heading text-lg font-semibold tracking-tight text-foin">
        Audience et conversion
      </h2>
      <Groupe titre="Comptes" premier>
        <Chiffre
          libelle="Utilisateurs"
          valeur={entier(utilisateurs.valeur)}
          complement="comptes créés"
          approche={utilisateurs.approche}
        />
        <Chiffre
          libelle="Utilisateurs actifs"
          valeur={entier(utilisateursActifs.valeur)}
          complement="sur 30 jours"
          approche={utilisateursActifs.approche}
        />
        <Chiffre
          libelle="Chevaux"
          valeur={entier(chevaux.valeur)}
          complement={`${uneDecimale(audience.chevauxParUtilisateur)} par utilisateur`}
          approche={chevaux.approche}
        />
      </Groupe>
      <Groupe titre="Notifications">
        <Chiffre
          libelle="Activées"
          valeur={pourcentage(notificationsActivees.part)}
          complement={`${entier(notificationsActivees.valeur)} utilisateurs sur ${entier(utilisateurs.valeur)}`}
          approche={notificationsActivees.approche}
        />
        <Chiffre
          libelle="Envoyées"
          valeur={uneDecimale(audience.notificationsEnvoyeesParUtilisateur)}
          complement="par utilisateur, sur 30 jours"
        />
      </Groupe>
    </section>
  );
}
