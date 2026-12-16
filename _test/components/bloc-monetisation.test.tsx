// @vitest-environment jsdom
// Présentation : le bloc Monétisation (lot 2), d'après la maquette docs/designs/lot-2.html. Les graphiques portent
// leurs valeurs en texte pour le lecteur d'écran : c'est ce texte que le test lit (Recharts ne dessine rien ici).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BlocMonetisation } from "@/components/bloc-monetisation";
import { VUE_MONETISATION } from "../fixtures/vues";

afterEach(cleanup);


const texte = () => (document.body.textContent ?? "").replace(/[  ]/g, " ");

describe("le bloc Monétisation", () => {
  it("porte son titre", () => {
    render(<BlocMonetisation monetisation={VUE_MONETISATION} />);
    expect(screen.getByRole("heading", { level: 2, name: "Monétisation" })).toBeTruthy();
  });

  it("montre les chevaux avec un manque sur la période, et à part ceux qui en ont un aujourd'hui", () => {
    render(<BlocMonetisation monetisation={VUE_MONETISATION} />);
    expect(texte()).toContain("Chevaux avec un manque87sur 30 jours, sur 385 chevaux");
    expect(texte()).toContain("Avec un manque aujourd’hui31au dernier relevé");
  });

  it("montre chaque sorte de manque à part, et le manque de grammage par grammage", () => {
    render(<BlocMonetisation monetisation={VUE_MONETISATION} />);
    const t = texte();
    for (const ligne of ["Grammage : 64", "Liner : 18", "Imperméable : 23", "Couvre-cou : 11", "100 g : 14", "150 g : 21"]) {
      expect(t).toContain(ligne);
    }
  });

  it("montre les usées sans remplaçante et le rythme d'ajout avec sa mention", () => {
    render(<BlocMonetisation monetisation={VUE_MONETISATION} />);
    expect(texte()).toContain("Usées sans remplaçante27sur 74 couvertures usées");
    expect(texte()).toContain(
      "Couvertures ajoutées · approche du rythme d’achat42sur 30 jours · comptes de plus de 7 jours",
    );
  });

  it("montre les grammages les plus possédés et les marques présentes", () => {
    render(<BlocMonetisation monetisation={VUE_MONETISATION} />);
    const t = texte();
    expect(t).toContain("Polaire : 38");
    expect(t).toContain("100 g : 128");
    expect(t).toContain("Horseware9615 %");
    expect(t).toContain("Équithème274 %");
    expect(t).toContain("Autres marques15224 %");
    expect(t).toContain("Non renseignée589 %");
  });

  it("montre les rapports pré / box et tondu / non tondu", () => {
    render(<BlocMonetisation monetisation={VUE_MONETISATION} />);
    expect(texte()).toContain("Au pré64 %246 chevaux sur 385 · 139 au box");
    expect(texte()).toContain("Tondus23 %89 chevaux sur 385");
  });

  it("montre la carte des lieux sous « Lieux », un point par commune", () => {
    render(<BlocMonetisation monetisation={VUE_MONETISATION} />);
    expect(screen.getByText("Lieux")).toBeTruthy();
    expect(texte()).toContain("5 lieux dans 2 communes");
    expect(screen.getByRole("img", { name: "Chantilly · 4 lieux" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Pau · 1 lieu" })).toBeTruthy();
  });

  it("passe à la carte le code INSEE de chaque commune, sa clé stable", () => {
    const erreurs = vi.spyOn(console, "error").mockImplementation(() => {});
    const point = VUE_MONETISATION.lieux.points[0];
    const homonymes = { ...VUE_MONETISATION, lieux: { ...VUE_MONETISATION.lieux, points: [point, { ...point, codeInsee: "99999", lieux: 1 }] } };
    render(<BlocMonetisation monetisation={homonymes} />);
    expect(screen.getAllByRole("img", { name: new RegExp(`^${point.nom}`) })).toHaveLength(2);
    expect(erreurs.mock.calls.flat().join(" ")).not.toMatch(/same key/);
    erreurs.mockRestore();
  });

  it("montre les écarts au conseil par motif et les évaluations par niveau de confort", () => {
    render(<BlocMonetisation monetisation={VUE_MONETISATION} />);
    expect(screen.getByText("Confiance dans le conseil")).toBeTruthy();
    const t = texte();
    for (const ligne of [
      "Sur 30 jours · 50 réponses, par motif",
      "Trop chaud : 24",
      "Trop froid : 17",
      "Autre : 9",
      "Sur 30 jours · 76 évaluations, par niveau",
      "Bien chaud : 14",
      "Adapté : 41",
      "Tiède : 11",
      "Froid : 4",
    ]) {
      expect(t).toContain(ligne);
    }
  });
});

describe("le bloc Monétisation quand la base de l'app est en échec (lot 5)", () => {
  const incident = { valeurDu: "2026-12-14T06:00:00", depuis: "2026-12-15T06:00:00" };
  const noteCarte = "Valeur du 14 déc. à 06:00 · en échec depuis le 15 déc.";
  const noteGraphique = "Valeurs du 14 déc. à 06:00 · en échec depuis le 15 déc.";
  const compter = (t: string, motif: string) => t.split(motif).length - 1;

  it("chaque carte porte la date de sa valeur et depuis quand la source manque", () => {
    render(<BlocMonetisation monetisation={VUE_MONETISATION} incident={incident} />);
    const t = texte();
    expect(compter(t, noteCarte)).toBe(6);
    expect(t).toContain(`Chevaux avec un manque87sur 30 jours, sur 385 chevaux${noteCarte}`);
  });

  it("chaque graphique, la liste des marques et la carte des lieux portent la date de leurs valeurs sous leur titre", () => {
    render(<BlocMonetisation monetisation={VUE_MONETISATION} incident={incident} />);
    const t = texte();
    expect(compter(t, noteGraphique)).toBe(7);
    expect(t).toContain(`Marques présentes dans les stocks631 couvertures${noteGraphique}`);
    expect(t).toMatch(new RegExp(`Où sont les utilisateurs5 lieux dans 2 communes[^·]*· un point au centre de chaque commune${noteGraphique}`));
  });

  it("sans incident, ne porte aucune note de provenance", () => {
    render(<BlocMonetisation monetisation={VUE_MONETISATION} />);
    expect(texte()).not.toContain("en échec depuis");
  });
});
