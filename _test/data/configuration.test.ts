// Couche données : la configuration lue dans l'environnement (lot 10). La démonstration est le mode par défaut : un
// oubli ou une faute de frappe montre le jeu fictif, jamais une tentative de lire la vraie base.
import { describe, expect, it } from "vitest";
import { lireConfiguration } from "@/data/configuration";

describe("la configuration du cockpit", () => {
  it("est la démonstration quand COCKPIT_MODE est absent ou vide", () => {
    expect(lireConfiguration({})).toEqual({ mode: "demonstration" });
    expect(lireConfiguration({ COCKPIT_MODE: "" })).toEqual({ mode: "demonstration" });
  });

  it("n'est la version personnelle qu'avec exactement COCKPIT_MODE=personnel", () => {
    expect(lireConfiguration({ COCKPIT_MODE: "personnel" })).toEqual({ mode: "personnel" });
    for (const valeur of ["Personnel", "personel", " personnel", "personnel ", "demonstration", "prod"]) {
      expect(lireConfiguration({ COCKPIT_MODE: valeur })).toEqual({ mode: "demonstration" });
    }
  });
});
