// Couche données : la configuration lue dans l'environnement (lot 10). La démonstration est le mode par défaut : un
// oubli ou une faute de frappe montre le jeu fictif, jamais une tentative de lire la vraie base.
import { describe, expect, it } from "vitest";
import { lireConfiguration } from "@/data/configuration";

describe("la configuration du cockpit", () => {
  it("est la démonstration quand COCKPIT_MODE est absent ou vide", () => {
    expect(lireConfiguration({})).toMatchObject({ mode: "demonstration" });
    expect(lireConfiguration({ COCKPIT_MODE: "" })).toMatchObject({ mode: "demonstration" });
  });

  it("n'est la version personnelle qu'avec exactement COCKPIT_MODE=personnel", () => {
    expect(lireConfiguration({ COCKPIT_MODE: "personnel" })).toMatchObject({ mode: "personnel" });
    for (const valeur of ["Personnel", "personel", " personnel", "personnel ", "demonstration", "prod"]) {
      expect(lireConfiguration({ COCKPIT_MODE: valeur })).toMatchObject({ mode: "demonstration" });
    }
  });

  it("lit l'adresse de la base de l'app dans COCKPIT_APP_DB_URL, sans valeur par défaut (lot 6)", () => {
    expect(lireConfiguration({}).appDbUrl).toBeNull();
    expect(lireConfiguration({ COCKPIT_APP_DB_URL: "" }).appDbUrl).toBeNull();
    expect(lireConfiguration({ COCKPIT_APP_DB_URL: "   " }).appDbUrl).toBeNull();
    const adresse = "postgresql://role.exemple:secret@hote.invalid:5432/postgres";
    expect(lireConfiguration({ COCKPIT_MODE: "personnel", COCKPIT_APP_DB_URL: adresse })).toMatchObject({ mode: "personnel", appDbUrl: adresse });
  });

  it("lit l'accès à App Store Connect dans les quatre variables ASC_*, toutes présentes ou aucun accès (lot 7)", () => {
    const env = {
      ASC_ISSUER_ID: "emetteur-fictif-0000",
      ASC_KEY_ID: "CLEFICTIVE",
      ASC_PRIVATE_KEY_PATH: "/chemin/fictif/cle.p8",
      ASC_APP_ID: "1000000000",
    };
    expect(lireConfiguration(env).appStore).toEqual({
      issuerId: "emetteur-fictif-0000",
      keyId: "CLEFICTIVE",
      cheminCle: "/chemin/fictif/cle.p8",
      appId: "1000000000",
    });
    expect(lireConfiguration({}).appStore).toBeNull();
    for (const manquante of Object.keys(env)) {
      expect(lireConfiguration({ ...env, [manquante]: "" }).appStore).toBeNull();
      expect(lireConfiguration({ ...env, [manquante]: "  " }).appStore).toBeNull();
    }
  });

  it("lit l'accès à Google Play dans les trois variables GOOGLE_*, toutes présentes ou aucun accès (lot 8)", () => {
    const env = {
      GOOGLE_SERVICE_ACCOUNT_PATH: "/chemin/fictif/compte.json",
      GOOGLE_PLAY_PACKAGE: "com.example.cockpit",
      // Copié de la Play Console, avec gs:// et un chemin : seul le nom du bucket est gardé.
      GOOGLE_PLAY_BUCKET: "gs://pubsite_prod_rev_exemple/stats/installs/",
    };
    expect(lireConfiguration(env).googlePlay).toEqual({
      cheminCompte: "/chemin/fictif/compte.json",
      paquet: "com.example.cockpit",
      bucket: "pubsite_prod_rev_exemple",
    });
    expect(lireConfiguration({}).googlePlay).toBeNull();
    for (const manquante of Object.keys(env)) {
      expect(lireConfiguration({ ...env, [manquante]: "" }).googlePlay).toBeNull();
      expect(lireConfiguration({ ...env, [manquante]: "  " }).googlePlay).toBeNull();
    }
    expect(lireConfiguration({ ...env, GOOGLE_PLAY_BUCKET: "gs://" }).googlePlay).toBeNull();
  });
});

describe("le reçu de la sauvegarde dans la configuration (lot 9)", () => {
  it("lit le chemin de la copie du reçu dans COCKPIT_RECU_SAUVEGARDE, sans valeur par défaut", () => {
    expect(lireConfiguration({}).recuSauvegarde).toBeNull();
    expect(lireConfiguration({ COCKPIT_RECU_SAUVEGARDE: "  " }).recuSauvegarde).toBeNull();
    expect(lireConfiguration({ COCKPIT_RECU_SAUVEGARDE: "/chemin/recu.txt" }).recuSauvegarde).toBe("/chemin/recu.txt");
  });

  it("lit le chemin de la copie de la base dans COCKPIT_COPIE_DB, sans valeur par défaut", () => {
    expect(lireConfiguration({}).copieDb).toBeNull();
    expect(lireConfiguration({ COCKPIT_COPIE_DB: "/chemin/cockpit-copie.db" }).copieDb).toBe("/chemin/cockpit-copie.db");
  });
});

describe("la configuration de sécurité (revue de sécurité)", () => {
  it("lit le chemin du certificat racine de la base de l'app dans COCKPIT_APP_DB_CA, sans valeur par défaut", () => {
    expect(lireConfiguration({}).appDbCa).toBeNull();
    expect(lireConfiguration({ COCKPIT_APP_DB_CA: "  " }).appDbCa).toBeNull();
    expect(lireConfiguration({ COCKPIT_APP_DB_CA: " /etc/cockpit-couvrir/supabase-ca.crt " }).appDbCa).toBe("/etc/cockpit-couvrir/supabase-ca.crt");
  });

  it("lit les hôtes admis par l'écran dans COCKPIT_HOTES_ADMIS (liste séparée par des virgules), vide sans elle", () => {
    expect(lireConfiguration({}).hotesAdmis).toEqual([]);
    expect(lireConfiguration({ COCKPIT_HOTES_ADMIS: " , " }).hotesAdmis).toEqual([]);
    expect(lireConfiguration({ COCKPIT_HOTES_ADMIS: "100.64.0.1:3080, Ecran.Exemple:3080" }).hotesAdmis).toEqual([
      "100.64.0.1:3080",
      "ecran.exemple:3080",
    ]);
  });
});
