// Couche service : le mode du cockpit (lot 10). La démonstration ne lit que le jeu fictif, sur une base fixe ; la
// version personnelle lira la vraie base de l'app dès le lot 6.
import { describe, expect, it, vi } from "vitest";
import { reglagesDuMode, sourceDeLAppDuMode } from "@/services/mode";

describe("le mode du cockpit", () => {
  it("en démonstration, branche le jeu fictif et ne construit jamais la vraie source", () => {
    const fictive = vi.fn(() => "fictive");
    const reelle = vi.fn(() => "reelle");
    expect(sourceDeLAppDuMode("demonstration", { fictive, reelle })).toBe("fictive");
    expect(reelle).not.toHaveBeenCalled();
  });

  it("en version personnelle, branche la vraie source quand elle existe, sans construire le jeu fictif", () => {
    const fictive = vi.fn(() => "fictive");
    const reelle = vi.fn(() => "reelle");
    expect(sourceDeLAppDuMode("personnel", { fictive, reelle })).toBe("reelle");
    expect(fictive).not.toHaveBeenCalled();
  });

  it("en version personnelle, garde le jeu fictif tant que la vraie source n'est pas branchée (lot 6)", () => {
    expect(sourceDeLAppDuMode("personnel", { fictive: () => "fictive" })).toBe("fictive");
  });

  it("en démonstration, la base est fixe et l'écran porte la mention ; la version personnelle, non", () => {
    expect(reglagesDuMode("demonstration")).toEqual({ demonstration: true, baseFixe: true });
    expect(reglagesDuMode("personnel")).toEqual({ demonstration: false, baseFixe: false });
  });
});
