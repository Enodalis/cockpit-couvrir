// @vitest-environment jsdom
// Présentation : l'écran du cockpit et son bloc Audience (lot 1), d'après la maquette docs/designs/lot-1.html.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EcranCockpit } from "@/components/ecran-cockpit";
import type { VueAudience } from "@/services/audience";
import { VUE_MONETISATION } from "../fixtures/vues";

afterEach(cleanup);

const VUE: VueAudience = {
  faitLe: "2026-12-15T06:00:00",
  utilisateurs: { valeur: 248, approche: false },
  utilisateursActifs: { valeur: 131, approche: true },
  chevaux: { valeur: 391, approche: false },
  chevauxParUtilisateur: 391 / 248,
  notificationsActivees: { valeur: 179, part: 179 / 248, approche: false },
  notificationsEnvoyeesParUtilisateur: 612 / 179,
};

/** Le texte de la page, espaces insécables ramenés à des espaces ordinaires. */
const texte = () => (document.body.textContent ?? "").replace(/[  ]/g, " ");

describe("l'écran sans aucun relevé", () => {
  it("dit qu'aucun relevé n'a été fait et comment en lancer un", () => {
    render(<EcranCockpit audience={null} monetisation={null} />);
    expect(screen.getByRole("heading", { level: 1, name: "Cockpit" })).toBeTruthy();
    expect(texte()).toContain("Aucun relevé pour l’instant.");
    expect(texte()).toContain("Lancez pnpm releve pour faire le premier.");
  });

  it("n'affiche ni date ni chiffre", () => {
    render(<EcranCockpit audience={null} monetisation={null} />);
    expect(texte()).not.toContain("Dernier relevé");
    expect(texte()).not.toContain("Utilisateurs");
  });
});

describe("l'écran et son bloc Audience", () => {
  it("dit la date du dernier relevé dans l'en-tête", () => {
    render(<EcranCockpit audience={VUE} monetisation={null} />);
    expect(texte()).toContain("Dernier relevé le 15 déc. à 06:00");
  });

  it("montre les utilisateurs, les chevaux, la part des notifications activées et les envoyées par utilisateur", () => {
    render(<EcranCockpit audience={VUE} monetisation={null} />);
    expect(screen.getByRole("heading", { level: 2, name: "Audience et conversion" })).toBeTruthy();
    const t = texte();
    expect(t).toContain("Utilisateurs248comptes créés");
    expect(t).toContain("Chevaux3911,6 par utilisateur");
    expect(t).toContain("Activées72 %179 utilisateurs sur 248");
    expect(t).toContain("Envoyées3,4par utilisateur, sur 30 jours");
  });

  it("regroupe les chiffres sous « Comptes » et « Notifications »", () => {
    render(<EcranCockpit audience={VUE} monetisation={null} />);
    expect(screen.getByText("Comptes")).toBeTruthy();
    expect(screen.getByText("Notifications")).toBeTruthy();
  });

  it("porte la mention « approché » sur les utilisateurs actifs", () => {
    render(<EcranCockpit audience={VUE} monetisation={null} />);
    expect(texte()).toContain("Utilisateurs actifs · approché131sur 30 jours");
  });
});

describe("l'écran et son bloc Monétisation", () => {
  it("place le bloc Monétisation après le bloc Audience", () => {
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} />);
    const titres = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(titres).toEqual(["Audience et conversion", "Monétisation"]);
  });
});
