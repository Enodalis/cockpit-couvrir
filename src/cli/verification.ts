// Présentation : les réponses des commandes de vérification du lot 6, que la propriétaire lance sur la vraie base.
// Elles n'écrivent jamais une valeur lue : « égal » ou « différent » par chiffre, « refusée » ou « acceptée » par
// essai du rôle, avec le code de la base. Code de sortie 0 seulement si tout concorde.

import { dateEtHeure } from "@/components/format";
import type { EssaiVerifie, VerificationDuReleve, VerificationDuRole } from "@/services/verification";

type Reponse = { texte: string; code: number };

const NON_BRANCHEE = "La base de l’app n’est pas branchée : COCKPIT_MODE=personnel et COCKPIT_APP_DB_URL sont attendus.\n";

/** pnpm verifier:releve : le dernier relevé comparé à des comptes faits à la main (critère 2). */
export function texteVerificationReleve(v: VerificationDuReleve): Reponse {
  if (v.etat === "non_branchee") return { texte: NON_BRANCHEE, code: 1 };
  if (v.etat === "aucun_releve") return { texte: "Aucun relevé à vérifier : lancez d’abord pnpm releve.\n", code: 1 };
  const { date, heure } = dateEtHeure(v.faitLe);
  const lignes = [
    `Relevé du ${date} à ${heure}, comparé à des comptes faits à la main :`,
    ...v.chiffres.map((c) => `  ${c.chiffre} : ${c.egal ? "égal" : "différent"}`),
  ];
  return { texte: `${lignes.join("\n")}\n`, code: v.chiffres.every((c) => c.egal) ? 0 : 1 };
}

/** Le verdict d'un essai, en clair. */
function verdictEnClair(e: EssaiVerifie): string {
  if (e.verdict === "conforme") return "conforme";
  if (e.verdict === "non_conforme") return `NON CONFORME (attendu : ${e.attendu})`;
  return "INDÉTERMINÉ (refus attendu pour manque de droits)";
}

/**
 * pnpm verifier:role : chaque essai du rôle du cockpit et sa conformité, puis l'absence de colonne d'e-mail dans les
 * vues (critère 1). Code de sortie 0 seulement si tout est conforme : un essai indéterminé n'est pas une preuve.
 */
export function texteVerificationRole(v: VerificationDuRole): Reponse {
  if (v.etat === "non_branchee") return { texte: NON_BRANCHEE, code: 1 };
  const email = v.aucuneColonneDEmail === null ? "indéterminé" : v.aucuneColonneDEmail ? "oui" : "non";
  const lignes = [
    "Le rôle du cockpit, essai par essai :",
    ...v.essais.map((e) => `  ${e.essai} : ${e.code ? `${e.issue} (${e.code})` : e.issue}, ${verdictEnClair(e)}`),
    `Aucune colonne d’e-mail : ${email}`,
  ];
  return { texte: `${lignes.join("\n")}\n`, code: v.verdict === "conforme" ? 0 : 1 };
}
