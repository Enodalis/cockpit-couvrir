// @vitest-environment jsdom
// Présentation : le tableau par store (lot 7), d'après la maquette docs/designs/lot-7.html : une rangée par store, les
// mêmes colonnes ; un store sans valeur garde sa rangée et y écrit son état, jamais 0.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TableauStores } from "@/components/tableau-stores";
import type { VueStores } from "@/services/stores";
import { VUE_DEUX_STORES, VUE_STORES } from "../fixtures/vues";

afterEach(cleanup);

const texte = () => (document.body.textContent ?? "").replace(/[  ]/g, " ");
/** Le texte de la rangée d'un store dans le tableau (PC). */
const rangee = (store: string) =>
  (screen.getAllByRole("row").find((r) => r.textContent?.startsWith(store))?.textContent ?? "").replace(/[  ]/g, " ");

const A_JOUR = { app_store: { etat: "a_jour" as const }, google_play: { etat: "non_branchee" as const } };
const ECHEC = { etat: "en_echec" as const, depuis: "2026-12-16T06:00:00", valeurDu: "2026-12-15T06:00:00" };

describe("le tableau par store", () => {
  it("donne pour l'App Store les vues de la fiche, les installations et la conversion, jusqu'au dernier jour publié", () => {
    render(<TableauStores vue={VUE_STORES} etats={A_JOUR} />);
    expect(screen.getByRole("heading", { level: 3, name: "Par store" })).toBeTruthy();
    expect(texte()).toContain("Sur 30 jours, du 15 nov. au 14 déc. · le dernier jour publié par l’App Store");
    expect(rangee("App Store")).toBe("App Store86122925,6 %");
    for (const colonne of ["Store", "Vues de la fiche", "Installations", "Conversion"]) {
      expect(screen.getByRole("columnheader", { name: colonne })).toBeTruthy();
    }
  });

  it("étant donné Google Play non branché, sa place dit « non branché » au lieu d'afficher zéro", () => {
    render(<TableauStores vue={VUE_STORES} etats={A_JOUR} />);
    expect(rangee("Google Play")).toBe("Google PlayNon branché · le compte de service Google n’est pas configuré.");
    expect(rangee("Google Play")).not.toMatch(/\d/);
    // Replié en lignes sur le téléphone, la même phrase.
    expect(screen.getByRole("list", { name: "Par store" }).textContent).toContain("Google PlayNon branché · le compte de service Google n’est pas configuré.");
  });

  it("garde les dernières valeurs de l'App Store en échec et dit depuis quand", () => {
    render(<TableauStores vue={VUE_STORES} etats={{ ...A_JOUR, app_store: ECHEC }} />);
    expect(texte()).toContain("En échec depuis le 16 déc. · valeurs du relevé du 15 déc. à 06:00");
    expect(rangee("App Store")).toBe("App Store86122925,6 %");
  });

  it("dit « Aucun rapport » quand l'App Store répond mais n'a encore rien publié", () => {
    const vide: VueStores = { ...VUE_STORES, du: null, au: null, stores: { app_store: null, google_play: null } };
    render(<TableauStores vue={vide} etats={A_JOUR} />);
    expect(rangee("App Store")).toBe("App StoreAucun rapport · Apple publie les premiers rapports 1 à 2 jours après la demande.");
    expect(texte()).toContain("Sur 30 jours");
    expect(texte()).not.toContain("du 15 nov.");
  });

  it("dit l'App Store non branché, ou jamais relevé, sans valeur", () => {
    const vide: VueStores = { ...VUE_STORES, stores: { app_store: null, google_play: null } };
    render(<TableauStores vue={vide} etats={{ app_store: { etat: "non_branchee" }, google_play: { etat: "non_branchee" } }} />);
    expect(rangee("App Store")).toBe("App StoreNon branché · la clé App Store Connect n’est pas configurée.");
    cleanup();
    render(<TableauStores vue={vide} etats={{ app_store: { etat: "pas_encore_relevee", depuis: "2026-12-15T06:00:00" } }} />);
    expect(rangee("App Store")).toBe("App StorePas encore relevé · l’App Store n’a jamais répondu, en échec depuis le 15 déc.");
  });

  it("ajoute la rangée « Ensemble » quand deux stores ont des valeurs (lot 8)", () => {
    const deux: VueStores = {
      ...VUE_STORES,
      stores: { ...VUE_STORES.stores, google_play: { vuesFiche: 602, telechargements: 130, telechargementsDepuisLaFiche: 130, conversion: 130 / 602 } },
      ensemble: { vuesFiche: 1463, telechargements: 359, telechargementsDepuisLaFiche: 350, conversion: 350 / 1463, approche: true },
    };
    render(<TableauStores vue={deux} etats={{ app_store: { etat: "a_jour" }, google_play: { etat: "a_jour" } }} />);
    expect(rangee("Google Play")).toBe("Google Play60213021,6 %");
    expect(rangee("Ensemble")).toBe("Ensemble · approché1 46335923,9 %");
  });
});

describe("le tableau par store, Google Play branché (lot 8)", () => {
  const DEUX = { app_store: { etat: "a_jour" as const }, google_play: { etat: "a_jour" as const } };

  it("étant donné l'export de la Play Console, met Google Play à côté de l'App Store, puis « Ensemble · approché », sur les jours des deux stores", () => {
    render(<TableauStores vue={VUE_DEUX_STORES} etats={DEUX} />);
    expect(texte()).toContain("Sur 30 jours, du 13 nov. au 12 déc. · le dernier jour publié par les deux stores");
    expect(rangee("App Store")).toBe("App Store83521422,8 %");
    expect(rangee("Google Play")).toBe("Google Play58212517,0 %");
    expect(rangee("Ensemble")).toBe("Ensemble · approché1 41733920,4 %");
    expect(screen.getByRole("list", { name: "Par store" }).textContent).toContain("Ensemble · approché");
  });

  it("dit Google Play en échec, avec ses dernières valeurs", () => {
    render(<TableauStores vue={VUE_DEUX_STORES} etats={{ ...DEUX, google_play: ECHEC }} />);
    expect(rangee("Google Play")).toBe("Google Play58212517,0 %");
    expect(texte()).toContain("En échec depuis le 16 déc. · valeurs du relevé du 15 déc. à 06:00");
  });

  it("dit « Aucun rapport » quand la Play Console n'a encore déposé aucun export, sans « Ensemble »", () => {
    render(<TableauStores vue={VUE_STORES} etats={DEUX} />);
    expect(rangee("Google Play")).toBe(
      "Google PlayAucun rapport · la Play Console n’a encore publié aucun export pour l’app (3 à 7 jours après les premières installations).",
    );
    expect(texte()).not.toContain("Ensemble");
  });
});
