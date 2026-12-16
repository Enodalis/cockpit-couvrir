// Présentation : la mise en forme de l'évolution (lot 4). La variation s'écrit toujours en chiffre, avec la précision
// utile : un entier pour un compte, une décimale pour une part (en points) et pour un rapport.
import { describe, expect, it } from "vitest";
import { ecrireVariation, jourCourt, periodeEnClair } from "@/components/format";

/** Espaces insécables ramenés à des espaces ordinaires. */
const net = (s: string | null) => (s ?? "").replace(/[\u00a0\u202f]/g, " ");
const ecrire = (variation: number | null, nature: "compte" | "part" | "rapport", depuis: string | null = null) => {
  const v = ecrireVariation({ variation, nature }, 30, depuis);
  return `${net(v.chiffre)}|${v.suite}`;
};

describe("la variation d'un chiffre", () => {
  it("s'écrit en entier pour un compte, avec son signe", () => {
    expect(ecrire(16, "compte")).toBe("+16|en 30 jours");
    expect(ecrire(-3, "compte")).toBe("−3|en 30 jours");
    expect(ecrire(1204, "compte")).toBe("+1 204|en 30 jours");
  });

  it("s'écrit « 0 » quand elle est nulle, jamais par un mot", () => {
    expect(ecrire(0, "compte")).toBe("0|en 30 jours");
    expect(ecrire(0, "part")).toBe("0,0 point|en 30 jours");
    expect(ecrire(-0.0004, "part")).toBe("0,0 point|en 30 jours");
    expect(ecrire(0.01, "rapport")).toBe("0,0|en 30 jours");
  });

  it("s'écrit en points, à une décimale, pour une part", () => {
    expect(ecrire(0.008, "part")).toBe("+0,8 point|en 30 jours");
    expect(ecrire(0.024, "part")).toBe("+2,4 points|en 30 jours");
    expect(ecrire(-0.02, "part")).toBe("−2,0 points|en 30 jours");
  });

  it("s'écrit à une décimale pour un rapport", () => {
    expect(ecrire(0.2, "rapport")).toBe("+0,2|en 30 jours");
    expect(ecrire(-0.16, "rapport")).toBe("−0,2|en 30 jours");
  });

  it("part du premier jour connu quand l'historique commence après la période", () => {
    expect(ecrire(4, "compte", "2026-12-06")).toBe("+4|depuis le 6 déc.");
  });

  it("attend un second relevé pour exister", () => {
    expect(ecrire(null, "compte")).toBe("|Évolution dès le prochain relevé");
  });
});

describe("les jours de l'évolution", () => {
  it("s'écrivent en français", () => {
    expect(jourCourt("2026-12-06")).toBe("6 déc.");
    expect(jourCourt("2026-09-17")).toBe("17 sept.");
  });

  it("disent la période d'une option du choix", () => {
    expect(periodeEnClair("2026-12-09", "2026-12-15")).toBe("du 9 au 15 déc.");
    expect(periodeEnClair("2026-11-16", "2026-12-15")).toBe("du 16 nov. au 15 déc.");
  });
});
