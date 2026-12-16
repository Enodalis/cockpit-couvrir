// Présentation : le titre de l'onglet (lot 10), qui nomme la démonstration.
import { describe, expect, it } from "vitest";
import { titreDeLOnglet } from "@/components/libelles";

describe("le titre de l'onglet", () => {
  it("nomme la démonstration", () => {
    expect(titreDeLOnglet(true)).toBe("Cockpit · démonstration · Couvrir or not");
  });

  it("reste celui du cockpit dans la version personnelle", () => {
    expect(titreDeLOnglet(false)).toBe("Cockpit · Couvrir or not");
  });
});
