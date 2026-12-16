// Présentation : la projection de la carte de France (contour et points dans le même repère).
import { describe, expect, it } from "vitest";
import { HAUTEUR, LARGEUR, placer, tracerContour } from "@/components/carte/projection";

describe("la projection de la carte", () => {
  it("place un point en pourcentage de la carte, l'ouest à gauche et le nord en haut", () => {
    const brest = placer(48.39, -4.486);
    const strasbourg = placer(48.573, 7.752);
    const perpignan = placer(42.699, 2.895);
    expect(brest.x).toBeLessThan(strasbourg.x);
    expect(perpignan.y).toBeGreaterThan(brest.y);
    for (const p of [brest, strasbourg, perpignan]) {
      for (const v of [p.x, p.y]) {
        expect(v).toBeGreaterThan(0);
        expect(v).toBeLessThan(100);
      }
    }
  });

  it("trace le contour de la France dans le même repère que les points", () => {
    const contour = tracerContour();
    expect(contour.startsWith("M")).toBe(true);
    // Toutes les coordonnées du tracé tiennent dans la carte.
    const nombres = contour.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    expect(nombres.length).toBeGreaterThan(1000);
    for (let i = 0; i < nombres.length; i += 2) {
      expect(nombres[i]).toBeGreaterThanOrEqual(0);
      expect(nombres[i]).toBeLessThanOrEqual(LARGEUR);
      expect(nombres[i + 1]).toBeGreaterThanOrEqual(0);
      expect(nombres[i + 1]).toBeLessThanOrEqual(HAUTEUR);
    }
  });
});
