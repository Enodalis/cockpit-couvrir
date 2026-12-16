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
    expect(lireConfiguration({ COCKPIT_MODE: "personnel", COCKPIT_APP_DB_URL: adresse })).toEqual({ mode: "personnel", appDbUrl: adresse });
  });
});
