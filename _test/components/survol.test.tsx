// @vitest-environment jsdom
// Présentation : le survol (lot 11, docs/designs/lot-11.html, section 5). Il ne fait que changer un fond, une encre ou
// une opacité, sans bouger, fondu en 120 ms au plus et coupé si le mouvement réduit est demandé ; rien ne se dit au
// survol seul. Recharts ne dessine rien sous jsdom : le test lit les classes des éléments que la souris survole, et
// l'infobulle du graphique des comptes rendue à part.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Chiffre } from "@/components/chiffre";
import { InfobulleDesComptes } from "@/components/graphique-courbes";
import { TableauTaches } from "@/components/tableau-taches";
import { Toggle } from "@/components/ui/toggle";
import { VUE_SANTE } from "../fixtures/vues";

afterEach(cleanup);

const FONDU = ["transition-colors", "duration-120", "motion-reduce:transition-none"];

describe("le survol", () => {
  it("donne à une carte de chiffre le fond nuit-survol, sans déplacement ni ombre", () => {
    const { container } = render(<Chiffre libelle="Utilisateurs" valeur="248" />);
    const carte = container.firstElementChild as HTMLElement;
    for (const classe of ["hover:bg-nuit-survol", ...FONDU]) expect(carte.className).toContain(classe);
    expect(carte.className).not.toMatch(/hover:(shadow|translate|scale)/);
  });

  it("donne à une rangée du tableau des tâches le fond nuit-survol", () => {
    render(<TableauTaches taches={VUE_SANTE.taches.liste} />);
    const rangees = screen.getByRole("table").querySelectorAll("tbody tr");
    expect(rangees.length).toBeGreaterThan(0);
    for (const rangee of rangees) {
      for (const classe of ["hover:bg-nuit-survol", ...FONDU]) expect(rangee.className).toContain(classe);
    }
  });

  it("passe un segment du sélecteur de période en foin, sans fond", () => {
    render(<Toggle>7 jours</Toggle>);
    const segment = screen.getByRole("button", { name: "7 jours" });
    for (const classe of ["hover:text-foin", ...FONDU]) expect(segment.className).toContain(classe);
    expect(segment.className).not.toMatch(/hover:bg-/);
  });
});

describe("l'infobulle du graphique des comptes", () => {
  it("donne la date du jour survolé et ses trois valeurs, une ligne par série dans l'ordre de la légende", () => {
    render(
      <InfobulleDesComptes
        active
        payload={[{ payload: { jour: "2026-12-12", u: 226, a: 128, c: 351 } }]}
        series={[
          { cle: "u", nom: "Utilisateurs", couleur: "serie-1" },
          { cle: "a", nom: "Utilisateurs actifs", couleur: "serie-2" },
          { cle: "c", nom: "Chevaux", couleur: "serie-3" },
        ]}
      />,
    );
    expect(document.body.textContent).toBe("12 déc.Utilisateurs226Utilisateurs actifs128Chevaux351");
  });

  it("ne dit rien hors du survol", () => {
    const { container } = render(<InfobulleDesComptes active={false} payload={[]} series={[]} />);
    expect(container.textContent).toBe("");
  });
});
