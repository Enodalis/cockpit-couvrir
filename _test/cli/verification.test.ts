// Présentation : les commandes de vérification du lot 6, lancées par la propriétaire sur la vraie base.
// `pnpm verifier:releve` (critère 2) et `pnpm verifier:role` (critère 1) n'écrivent jamais une valeur lue : seulement
// « égal » ou « différent », « refusée » ou « acceptée », et le code de la base.
import { describe, expect, it } from "vitest";
import {
  texteDemandeDeRapports,
  texteTls,
  texteVerificationAppStore,
  texteVerificationGooglePlay,
  texteVerificationReleve,
  texteVerificationRole,
} from "@/cli/verification";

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
  it("dit chaque essai, son issue, son code et s'il est conforme, puis l'absence de colonne d'e-mail", () => {
    const { texte, code } = texteVerificationRole({
      etat: "verifie",
      verdict: "conforme",
      aucuneColonneDEmail: true,
      essais: [
        { essai: "Écriture dans cockpit.users", attendu: "refusée", issue: "refusée", code: "42501", verdict: "conforme" },
        { essai: "Lecture de cockpit.users", attendu: "acceptée", issue: "acceptée", code: null, verdict: "conforme" },
      ],
    });
    expect(texte).toBe(
      [
        "Le rôle du cockpit, essai par essai :",
        "  Écriture dans cockpit.users : refusée (42501), conforme",
        "  Lecture de cockpit.users : acceptée, conforme",
        "Aucune colonne d’e-mail : oui",
        "",
      ].join("\n"),
    );
    expect(code).toBe(0);
  });

  it("sort en erreur et dit l'essai non conforme, ou une colonne d'e-mail", () => {
    const { texte, code } = texteVerificationRole({
      etat: "verifie",
      verdict: "non_conforme",
      aucuneColonneDEmail: false,
      essais: [{ essai: "Lecture de auth.users.email", attendu: "refusée", issue: "acceptée", code: null, verdict: "non_conforme" }],
    });
    expect(texte).toContain("  Lecture de auth.users.email : acceptée, NON CONFORME (attendu : refusée)");
    expect(texte).toContain("Aucune colonne d’e-mail : non");
    expect(code).toBe(1);
  });

  it("sort en erreur sur un refus d'un autre code que celui attendu : indéterminé", () => {
    const { texte, code } = texteVerificationRole({
      etat: "verifie",
      verdict: "indetermine",
      aucuneColonneDEmail: null,
      essais: [{ essai: "Écriture dans cockpit.users", attendu: "refusée", issue: "refusée", code: "25006", verdict: "indetermine" }],
    });
    expect(texte).toContain("  Écriture dans cockpit.users : refusée (25006), INDÉTERMINÉ (refus attendu pour manque de droits)");
    expect(texte).toContain("Aucune colonne d’e-mail : indéterminé");
    expect(code).toBe(1);
  });
});

// Lot 7 · pnpm verifier:appstore et pnpm appstore:demander : l'état et la forme, jamais une valeur, un identifiant ni une clé.
describe("la réponse de pnpm verifier:appstore", () => {
  const conforme = {
    etat: "verifie" as const,
    demande: "active" as const,
    rapports: { decouverte: true, telechargements: true, plantages: true },
    jours: 12,
    du: "2026-12-03",
    au: "2026-12-14",
    vues: true,
    installations: true,
    joursDePlantages: 0,
    conforme: true,
  };

  it("dit le jeton accepté, la demande, les rapports, les jours lus et ce qu'ils contiennent, et sort sans erreur", () => {
    const { texte, code } = texteVerificationAppStore(conforme);
    expect(texte).toBe(
      [
        "App Store Connect : jeton accepté.",
        "Demande de rapports continue : active.",
        "Rapports : Discovery and Engagement oui · Downloads oui · App Crashes oui",
        "Jours lus : 12 (du 3 déc. au 14 déc.)",
        "Vues de la fiche présentes : oui · Premiers téléchargements présents : oui · Plantages : 0 jour publié",
        "",
      ].join("\n"),
    );
    expect(code).toBe(0);
  });

  it("dit quoi faire sans demande, après un arrêt par Apple, ou avant le premier rapport, et sort en erreur", () => {
    const absente = texteVerificationAppStore({ ...conforme, demande: "absente", jours: 0, du: null, au: null, vues: false, installations: false, conforme: false });
    expect(absente.texte).toContain("Demande de rapports continue : aucune. Lancez pnpm appstore:demander.");
    expect(absente.code).toBe(1);
    const arretee = texteVerificationAppStore({ ...conforme, demande: "arretee", jours: 0, du: null, au: null, conforme: false });
    expect(arretee.texte).toContain("arrêtée par Apple faute de lecture. Relancez pnpm appstore:demander.");
    const neuve = texteVerificationAppStore({ ...conforme, jours: 0, du: null, au: null, vues: false, installations: false, conforme: false });
    expect(neuve.texte).toContain("Jours lus : 0 (Apple publie les premiers rapports 1 à 2 jours après la demande)");
    expect(neuve.code).toBe(1);
  });

  it("dit l'App Store non branché, ou l'échec de la lecture, et sort en erreur", () => {
    expect(texteVerificationAppStore({ etat: "non_branchee" })).toEqual({
      texte: "L’App Store n’est pas branché : COCKPIT_MODE=personnel et les quatre variables ASC_* sont attendus.\n",
      code: 1,
    });
    expect(texteVerificationAppStore({ etat: "en_echec", message: "App Store Connect a répondu 401." })).toEqual({
      texte: "App Store Connect n’a pas pu être lu : App Store Connect a répondu 401.\n",
      code: 1,
    });
  });
});

describe("la réponse de pnpm appstore:demander", () => {
  it("dit la demande créée ou déjà là, et quand attendre les premiers rapports", () => {
    expect(texteDemandeDeRapports({ etat: "creee" })).toEqual({
      texte: "Demande de rapports continue créée. Apple publie les premiers rapports en 1 à 2 jours : lancez alors pnpm verifier:appstore.\n",
      code: 0,
    });
    expect(texteDemandeDeRapports({ etat: "existante" })).toEqual({
      texte: "Une demande de rapports continue est déjà active : rien n’a été créé.\n",
      code: 0,
    });
  });

  it("dit pourquoi rien n'a été fait, et sort en erreur", () => {
    expect(texteDemandeDeRapports({ etat: "non_branchee" }).code).toBe(1);
    expect(texteDemandeDeRapports({ etat: "en_echec", message: "App Store Connect a répondu 403." })).toEqual({
      texte: "La demande n’a pas pu être faite : App Store Connect a répondu 403. La clé doit avoir le rôle Admin.\n",
      code: 1,
    });
  });
});


describe("la réponse de pnpm verifier:googleplay (lot 8)", () => {
  const conforme = {
    etat: "verifie" as const,
    compte: { ok: true as const },
    jeton: { ok: true as const },
    export: { ok: true as const, fichiers: { installations: 4, fiche: 4 }, jours: 87, du: "2026-09-17", au: "2026-12-12", installations: true, vues: true },
    androidVitals: { ok: true as const, jours: 30, du: "2026-11-15", au: "2026-12-14" },
    conforme: true,
  };

  it("dit chaque étape lue et sa forme, jamais une valeur, et sort sans erreur", () => {
    const { texte, code } = texteVerificationGooglePlay(conforme);
    expect(texte).toBe(
      [
        "Google Play : l’état et la forme de la lecture, jamais une clé, un identifiant ni une valeur.",
        "Compte de service : fichier lu.",
        "Jeton : accepté (rapports groupés, Android vitals).",
        "Export de la Play Console : bucket lisible.",
        "  Fichiers mensuels lus : 4 d’installations · 4 de la fiche du store",
        "  Jours lus : 87 (du 17 sept. au 12 déc.)",
        "  Installations présentes : oui · Vues de la fiche présentes : oui",
        "Android vitals : accessible.",
        "  Jours couverts : 30 (du 15 nov. au 14 déc.)",
        "Tout est lisible.",
        "",
      ].join("\n"),
    );
    expect(code).toBe(0);
  });

  it("dit l'étape qui échoue avec la phrase du cockpit et son code, et quand attendre le premier export", () => {
    const refus = { ok: false as const, statut: 403, message: "Google refuse la lecture." };
    const v = texteVerificationGooglePlay({ ...conforme, export: refus, androidVitals: { ok: true as const, jours: 0, du: null, au: null }, conforme: false });
    expect(v.texte).toContain("Export de la Play Console : Google refuse la lecture. (HTTP 403)");
    expect(v.texte).toContain("Jours couverts : 0 (Android vitals n’a encore publié aucun jour pour l’app)");
    expect(v.code).toBe(1);
    const neuf = texteVerificationGooglePlay({
      ...conforme,
      export: { ok: true as const, fichiers: { installations: 0, fiche: 0 }, jours: 0, du: null, au: null, installations: false, vues: false },
      conforme: false,
    });
    expect(neuf.texte).toContain("Jours lus : 0 (la Play Console dépose le premier export 3 à 7 jours après les premières installations)");
  });

  it("s'arrête au jeton refusé ou au fichier illisible, et sort en erreur", () => {
    const sansJeton = texteVerificationGooglePlay({
      ...conforme,
      jeton: { ok: false as const, statut: 400, message: "Google refuse le jeton." },
      export: null,
      androidVitals: null,
      conforme: false,
    });
    expect(sansJeton.texte).toContain("Jeton : Google refuse le jeton. (HTTP 400)");
    expect(sansJeton.texte).not.toContain("Export");
    expect(sansJeton.code).toBe(1);
  });

  it("dit Google Play non branché, et sort en erreur", () => {
    expect(texteVerificationGooglePlay({ etat: "non_branchee" })).toEqual({
      texte: "Google Play n’est pas branché : COCKPIT_MODE=personnel et les trois variables GOOGLE_* sont attendus.\n",
      code: 1,
    });
  });
});

describe("l'état de TLS dans pnpm verifier:role et verifier:releve (revue de sécurité)", () => {
  it("le dit en mots, jamais une valeur", () => {
    expect(texteTls("verifie")).toBe("TLS vers la base de l’app : vérifié (certificat racine et nom d’hôte).\n");
    expect(texteTls("chiffre_non_verifie")).toBe("TLS vers la base de l’app : chiffré, certificat non vérifié : posez COCKPIT_APP_DB_CA.\n");
    expect(texteTls("refuse")).toBe("TLS vers la base de l’app : refusé, l’adresse demande une connexion en clair (sslmode).\n");
    expect(texteTls(null)).toBe("");
  });
});
