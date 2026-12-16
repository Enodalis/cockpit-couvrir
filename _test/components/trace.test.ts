// Présentation : la géométrie du tracé d'évolution d'une carte de chiffre (design system, « Chiffre · Évolution »).
// L'échelle couvre au moins 10 % de la dernière valeur ; l'axe horizontal est la période, les jours connus à droite.
import { describe, expect, it } from "vitest";
import { domaineDuTrace, pointsDuTrace } from "@/components/trace";

describe("l'échelle du tracé", () => {
  it("couvre au moins 10 % de la dernière valeur, centrée sur la série", () => {
    const [bas, haut] = domaineDuTrace([100, 101, 102]);
    expect(haut - bas).toBeCloseTo(10.2);
    expect((bas + haut) / 2).toBeCloseTo(101);
  });

  it("suit la série quand elle varie plus que 10 %", () => {
    expect(domaineDuTrace([10, 22, 30])).toEqual([10, 30]);
  });

  it("ignore les jours sans relevé", () => {
    expect(domaineDuTrace([null, 5, null, 7])).toEqual([5, 7]);
  });

  it("donne une échelle à une série nulle et constante", () => {
    const [bas, haut] = domaineDuTrace([0, 0, 0]);
    expect(haut).toBeGreaterThan(bas);
    expect((bas + haut) / 2).toBe(0);
  });
});

describe("les points du tracé", () => {
  it("place les jours connus à droite de la période", () => {
    const points = Array.from({ length: 10 }, (_, i) => ({ jour: `2026-12-${String(6 + i).padStart(2, "0")}`, valeur: i }));
    const trace = pointsDuTrace(points, 30);
    expect(trace.map((p) => p.x)).toEqual([20, 21, 22, 23, 24, 25, 26, 27, 28, 29]);
    expect(trace[0]).toEqual({ x: 20, jour: "2026-12-06", valeur: 0 });
  });

  it("garde un jour sans relevé comme un trou", () => {
    const trace = pointsDuTrace(
      [
        { jour: "2026-12-13", valeur: 1 },
        { jour: "2026-12-14", valeur: null },
        { jour: "2026-12-15", valeur: 3 },
      ],
      7,
    );
    expect(trace).toEqual([
      { x: 4, jour: "2026-12-13", valeur: 1 },
      { x: 5, jour: "2026-12-14", valeur: null },
      { x: 6, jour: "2026-12-15", valeur: 3 },
    ]);
  });
});
