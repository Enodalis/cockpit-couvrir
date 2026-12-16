// Présentation : les commandes de vérification du lot 6, lancées par la propriétaire sur la vraie base.
// `pnpm verifier:releve` (critère 2) et `pnpm verifier:role` (critère 1) n'écrivent jamais une valeur lue : seulement
// « égal » ou « différent », « refusée » ou « acceptée », et le code de la base.
import { describe, expect, it } from "vitest";
import { texteVerificationReleve, texteVerificationRole } from "@/cli/verification";

describe("la réponse de pnpm verifier:releve", () => {
  it("dit le relevé vérifié, puis égal ou différent par chiffre, et sort en erreur si un chiffre diffère", () => {
    const { texte, code } = texteVerificationReleve({
      etat: "verifie",
      faitLe: "2026-12-16T14:32:00",
      chiffres: [
        { chiffre: "Utilisateurs", egal: true },
        { chiffre: "Chevaux", egal: false },
      ],
    });
    expect(texte).toBe(
      ["Relevé du 16 déc. à 14:32, comparé à des comptes faits à la main :", "  Utilisateurs : égal", "  Chevaux : différent", ""].join("\n"),
    );
    expect(code).toBe(1);
    expect(texteVerificationReleve({ etat: "verifie", faitLe: "2026-12-16T14:32:00", chiffres: [{ chiffre: "Utilisateurs", egal: true }] }).code).toBe(0);
  });

  it("dit pourquoi rien n'est vérifié : aucun relevé, base non branchée", () => {
    expect(texteVerificationReleve({ etat: "aucun_releve" })).toEqual({ texte: "Aucun relevé à vérifier : lancez d’abord pnpm releve.\n", code: 1 });
    expect(texteVerificationReleve({ etat: "non_branchee" })).toEqual({
      texte: "La base de l’app n’est pas branchée : COCKPIT_MODE=personnel et COCKPIT_APP_DB_URL sont attendus.\n",
      code: 1,
    });
  });
});

describe("la réponse de pnpm verifier:role", () => {
  it("dit chaque essai, son issue, son code et s'il est conforme", () => {
    const { texte, code } = texteVerificationRole({
      etat: "verifie",
      conforme: true,
      essais: [
        { essai: "Écriture dans cockpit.users", attendu: "refusée", issue: "refusée", code: "42501", conforme: true },
        { essai: "Lecture de cockpit.users", attendu: "acceptée", issue: "acceptée", code: null, conforme: true },
      ],
    });
    expect(texte).toBe(
      [
        "Le rôle du cockpit, essai par essai :",
        "  Écriture dans cockpit.users : refusée (42501), conforme",
        "  Lecture de cockpit.users : acceptée, conforme",
        "",
      ].join("\n"),
    );
    expect(code).toBe(0);
  });

  it("sort en erreur et dit l'essai non conforme", () => {
    const { texte, code } = texteVerificationRole({
      etat: "verifie",
      conforme: false,
      essais: [{ essai: "Lecture de auth.users.email", attendu: "refusée", issue: "acceptée", code: null, conforme: false }],
    });
    expect(texte).toContain("  Lecture de auth.users.email : acceptée, NON CONFORME (attendu : refusée)");
    expect(code).toBe(1);
  });
});
