// @vitest-environment jsdom
// Présentation : la carte des lieux (lot 3), d'après docs/designs/lot-3.html. Un point par commune, sans chiffre ; le
// survol donne la ville et le nombre de lieux ; la carte se zoome.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CarteDesLieux } from "@/components/carte/carte-des-lieux";
import { placer } from "@/components/carte/projection";

afterEach(cleanup);

const POINTS = [
  { codeInsee: "49328", nom: "Saumur", lieux: 3, ...placer(47.26, -0.077) },
  { codeInsee: "64445", nom: "Pau", lieux: 1, ...placer(43.296, -0.37) },
];

const afficher = () => render(<CarteDesLieux contour="M0,0L10,0L10,10Z" points={POINTS} />);

describe("la carte des lieux", () => {
  it("montre un point par commune, au centre de la commune, sans chiffre", () => {
    afficher();
    const saumur = screen.getByRole("img", { name: "Saumur · 3 lieux" });
    const pau = screen.getByRole("img", { name: "Pau · 1 lieu" });
    // Le navigateur arrondit les pourcentages : la position se compare à quelques décimales près.
    expect(saumur.style.left.endsWith("%")).toBe(true);
    expect(Number.parseFloat(saumur.style.left)).toBeCloseTo(POINTS[0].x, 3);
    expect(Number.parseFloat(saumur.style.top)).toBeCloseTo(POINTS[0].y, 3);
    expect(saumur.textContent).toBe("");
    expect(pau.textContent).toBe("");
  });

  it("grossit le point d'une commune qui a plusieurs lieux", () => {
    afficher();
    const taille = (nom: string) => Number.parseFloat(screen.getByRole("img", { name: nom }).style.width);
    expect(taille("Saumur · 3 lieux")).toBeGreaterThan(taille("Pau · 1 lieu"));
  });

  it("donne la ville et le nombre de lieux au survol d'un point", () => {
    afficher();
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.pointerEnter(screen.getByRole("img", { name: "Saumur · 3 lieux" }));
    const bulle = screen.getByRole("tooltip");
    expect(bulle.textContent).toContain("Saumur");
    expect(bulle.textContent).toContain("Lieux3");
    fireEvent.pointerLeave(screen.getByRole("img", { name: "Saumur · 3 lieux" }));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("se zoome avec ses boutons et se recentre", () => {
    const { container } = afficher();
    const calque = () => container.querySelector("[data-echelle]") as HTMLElement;
    expect(calque().dataset.echelle).toBe("1");
    expect(screen.queryByRole("button", { name: "Recentrer" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Zoomer" }));
    expect(Number(calque().dataset.echelle)).toBeGreaterThan(1);
    fireEvent.click(screen.getByRole("button", { name: "Recentrer" }));
    expect(calque().dataset.echelle).toBe("1");

    fireEvent.click(screen.getByRole("button", { name: "Dézoomer" }));
    expect(calque().dataset.echelle).toBe("1"); // on ne dézoome pas en deçà de la carte entière
  });

  it("garde aux points leur taille quand la carte se zoome", () => {
    afficher();
    fireEvent.click(screen.getByRole("button", { name: "Zoomer" }));
    const point = screen.getByRole("img", { name: "Pau · 1 lieu" });
    expect(point.style.transform).toMatch(/scale\(0\.\d+\)/);
  });

  it("distingue deux communes homonymes par leur code INSEE : deux points, sans clé en double", () => {
    const erreurs = vi.spyOn(console, "error").mockImplementation(() => {});
    const homonymes = [
      { codeInsee: "01001", nom: "Saint-Martin", lieux: 2, ...placer(46.15, 4.92) },
      { codeInsee: "02002", nom: "Saint-Martin", lieux: 1, ...placer(44.5, 1.5) },
    ];
    const { rerender } = render(<CarteDesLieux contour="M0,0L10,0L10,10Z" points={homonymes} />);
    expect(screen.getAllByRole("img", { name: /^Saint-Martin/ })).toHaveLength(2);
    rerender(<CarteDesLieux contour="M0,0L10,0L10,10Z" points={[homonymes[1]]} />);
    expect(screen.getAllByRole("img", { name: /^Saint-Martin/ }).map((p) => p.getAttribute("aria-label"))).toEqual(["Saint-Martin · 1 lieu"]);
    expect(erreurs.mock.calls.flat().join(" ")).not.toMatch(/same key/);
    erreurs.mockRestore();
  });
});
