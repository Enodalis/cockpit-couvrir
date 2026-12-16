// Couche service : le mode du cockpit (lot 10). La démonstration ne lit que le jeu fictif, sur une base fixe ; la
// version personnelle lit la vraie base de l'app (lot 6), ou rien : jamais le jeu fictif.
import { describe, expect, it, vi } from "vitest";
import { reglagesDuMode, sourceDeLAppDuMode, sourceReelleDuMode } from "@/services/mode";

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

  it("en version personnelle sans accès à la vraie base, la source n'est pas branchée : jamais le jeu fictif (lot 6)", () => {
    const fictive = vi.fn(() => "fictive");
    expect(sourceDeLAppDuMode("personnel", { fictive })).toBeNull();
    expect(fictive).not.toHaveBeenCalled();
  });

  it("en démonstration, la base est fixe et l'écran porte la mention ; la version personnelle, non", () => {
    expect(reglagesDuMode("demonstration")).toEqual({ demonstration: true, baseFixe: true });
    expect(reglagesDuMode("personnel")).toEqual({ demonstration: false, baseFixe: false });
  });
});

describe("une source qui n'existe que sur le VPS (lot 9)", () => {
  it("n'est branchée qu'en version personnelle, avec son accès configuré", () => {
    const reelle = vi.fn(() => "reelle");
    expect(sourceReelleDuMode("personnel", reelle)).toBe("reelle");
    expect(sourceReelleDuMode("personnel", undefined)).toBeNull();
  });

  it("n'est jamais construite en démonstration, même avec un accès configuré", () => {
    const reelle = vi.fn(() => "reelle");
    expect(sourceReelleDuMode("demonstration", reelle)).toBeNull();
    expect(reelle).not.toHaveBeenCalled();
  });
});
