// @vitest-environment jsdom
// Présentation : la liste des tâches planifiées (lot 5) — un tableau sur PC, des lignes sur téléphone.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TableauTaches } from "@/components/tableau-taches";
import { VUE_SANTE } from "../fixtures/vues";

afterEach(cleanup);

const texte = (el: HTMLElement) => (el.textContent ?? "").replace(/[\u00a0\u202f]/g, " ");

describe("les tâches du serveur", () => {
  it("étant donné une tâche planifiée en échec, montre son nom et la date de son dernier échec", () => {
    render(<TableauTaches taches={VUE_SANTE.taches.liste} />);
    const tableau = screen.getByRole("table");
    const ligne = within(tableau).getByText("Purge des notifications").closest("tr") as HTMLElement;
    expect(texte(ligne)).toContain("En échec · notifications-purge");
    expect(texte(ligne)).toContain("chaque jour");
    expect(within(ligne).getAllByText("15 déc. à 03:21")).toHaveLength(2);
  });

  it("nomme chaque tâche en clair, avec son nom technique, son rythme, son dernier passage et ses échecs", () => {
    render(<TableauTaches taches={VUE_SANTE.taches.liste} />);
    const tableau = screen.getByRole("table");
    expect(within(tableau).getAllByRole("columnheader").map((c) => c.textContent)).toEqual([
      "Tâche",
      "Rythme",
      "Dernier passage",
      "Dernier échec",
      "Échecs",
    ]);
    const meteo = within(tableau).getByText("Réception de la météo").closest("tr") as HTMLElement;
    expect(texte(meteo)).toBe("Réception de la météometeo-receptions8 fois par jour15 déc. à 05:00aucun0");
    const purge = within(tableau).getByText("Purge du cache météo").closest("tr") as HTMLElement;
    expect(texte(purge)).toBe("Purge du cache météometeo-purgetoutes les heures15 déc. à 05:179 déc. à 13:172");
  });

  it("replie chaque tâche en phrases pour le téléphone", () => {
    render(<TableauTaches taches={VUE_SANTE.taches.liste} />);
    const lignes = screen.getByRole("list", { name: "Les tâches du serveur" });
    const t = texte(lignes);
    expect(t).toContain("Purge des notificationsEn échec · notifications-purgePassée le 15 déc. à 03:21 · chaque jour1 échec sur 30 jours, le dernier le 15 déc. à 03:21");
    expect(t).toContain("Réception de la météometeo-receptionsPassée le 15 déc. à 05:00 · 8 fois par jourAucun échec sur 30 jours");
    expect(t).toContain("2 échecs sur 30 jours, le dernier le 9 déc. à 13:17");
  });

  it("garde le nom technique d'une tâche qu'il ne connaît pas", () => {
    render(
      <TableauTaches
        taches={[
          {
            nom: "tache-inconnue",
            rythme: { type: "autre", expression: "*/5 * * * *" },
            appelleUneFonction: false,
            enEchec: false,
            dernierPassage: null,
            dernierEchec: null,
            echecs: 0,
          },
        ]}
      />,
    );
    const ligne = within(screen.getByRole("table")).getAllByText("tache-inconnue")[0].closest("tr") as HTMLElement;
    expect(texte(ligne)).toBe("tache-inconnuetache-inconnue*/5 * * * *jamaisaucun0");
  });

  it("dit que le passage d'une tâche qui appelle une fonction ne prouve pas que la fonction a abouti", () => {
    render(<TableauTaches taches={VUE_SANTE.taches.liste} />);
    expect(screen.getByText(/un passage réussi dit que l’appel est parti, pas que la fonction a abouti/)).toBeTruthy();
  });
});
