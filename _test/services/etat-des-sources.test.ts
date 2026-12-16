// Couche service : l'état de chaque source et l'état de l'écran (lot 5).
import { describe, expect, it } from "vitest";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import { SOURCES, creerServiceEcran, etatDeLEcran, etatDeSource } from "@/services/etat-des-sources";
import { avecAudience } from "../fixtures/releve";

const AUDIENCE = { utilisateurs: 1, utilisateursActifs: 0, chevaux: 0, utilisateursNotifsActives: 0, notificationsEnvoyees: 0 };
const REGLAGES = { heurePrevue: "06:00", margeMinutes: 60 };

describe("l'état d'une source, lu dans l'historique des relevés", () => {
  it("est inconnu tant qu'aucun relevé n'en parle", () => {
    expect(etatDeSource([])).toBeNull();
  });

  it("est à jour quand le dernier relevé l'a lue", () => {
    expect(etatDeSource([{ faitLe: "2026-12-14T06:00:00", etat: "en_echec" }, { faitLe: "2026-12-15T06:00:00", etat: "relevee" }])).toEqual({
      etat: "a_jour",
    });
  });

  it("est non branchée quand le dernier relevé n'avait pas d'accès", () => {
    expect(etatDeSource([{ faitLe: "2026-12-15T06:00:00", etat: "non_branchee" }])).toEqual({ etat: "non_branchee" });
  });

  it("est en échec depuis le premier échec de la série, avec la date de sa dernière valeur", () => {
    expect(
      etatDeSource([
        { faitLe: "2026-12-12T06:00:00", etat: "en_echec" },
        { faitLe: "2026-12-13T06:00:00", etat: "relevee" },
        { faitLe: "2026-12-14T06:00:00", etat: "en_echec" },
        { faitLe: "2026-12-15T06:00:00", etat: "en_echec" },
      ]),
    ).toEqual({ etat: "en_echec", depuis: "2026-12-14T06:00:00", valeurDu: "2026-12-13T06:00:00" });
  });

  it("n'est pas encore relevée quand elle n'a jamais répondu", () => {
    expect(
      etatDeSource([
        { faitLe: "2026-12-14T06:00:00", etat: "en_echec" },
        { faitLe: "2026-12-15T06:00:00", etat: "en_echec" },
      ]),
    ).toEqual({ etat: "pas_encore_relevee", depuis: "2026-12-14T06:00:00" });
  });
});

describe("l'état de l'écran", () => {
  const aJour = { app: { etat: "a_jour" as const }, sauvegarde: { etat: "non_branchee" as const } };

  it("dit qu'aucun relevé n'a été fait", () => {
    expect(etatDeLEcran({ dernierReleve: null, sources: {}, maintenant: "2026-12-15T09:00:00", ...REGLAGES })).toEqual({
      etat: "aucun_releve",
    });
  });

  it("est à jour quand le relevé du jour a tourné et que ses sources ont répondu", () => {
    expect(
      etatDeLEcran({ dernierReleve: "2026-12-15T06:00:00", sources: aJour, maintenant: "2026-12-15T09:00:00", ...REGLAGES }),
    ).toEqual({ etat: "a_jour" });
  });

  it("n'est pas en retard avant l'heure prévue du relevé et sa marge", () => {
    expect(
      etatDeLEcran({ dernierReleve: "2026-12-14T06:00:00", sources: aJour, maintenant: "2026-12-15T06:59:00", ...REGLAGES }),
    ).toEqual({ etat: "a_jour" });
  });

  it("est en retard quand aucun relevé n'a tourné le jour attendu, passées l'heure prévue et la marge", () => {
    expect(
      etatDeLEcran({ dernierReleve: "2026-12-14T06:00:00", sources: aJour, maintenant: "2026-12-15T07:00:00", ...REGLAGES }),
    ).toEqual({ etat: "en_retard", dernierReleve: "2026-12-14T06:00:00" });
    // Avant l'heure du jour, c'est le relevé de la veille qui manque.
    expect(
      etatDeLEcran({ dernierReleve: "2026-12-13T06:00:00", sources: aJour, maintenant: "2026-12-15T05:00:00", ...REGLAGES }),
    ).toEqual({ etat: "en_retard", dernierReleve: "2026-12-13T06:00:00" });
  });

  it("dit quelle source a échoué, depuis quand, la date de ses chiffres, et si une autre est à jour", () => {
    const sources = {
      app: { etat: "en_echec" as const, depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00" },
      sauvegarde: { etat: "non_branchee" as const },
    };
    expect(etatDeLEcran({ dernierReleve: "2026-12-15T06:00:00", sources, maintenant: "2026-12-15T09:00:00", ...REGLAGES })).toEqual({
      etat: "source_en_echec",
      source: "app",
      depuis: "2026-12-15T06:00:00",
      valeurDu: "2026-12-14T06:00:00",
      autresAJour: false,
    });
    expect(
      etatDeLEcran({
        dernierReleve: "2026-12-15T06:00:00",
        sources: { ...sources, sauvegarde: { etat: "a_jour" } },
        maintenant: "2026-12-15T09:00:00",
        ...REGLAGES,
      }),
    ).toMatchObject({ autresAJour: true });
  });

  it("dit qu'une source n'a jamais été relevée", () => {
    expect(
      etatDeLEcran({
        dernierReleve: "2026-12-15T06:00:00",
        sources: { app: { etat: "pas_encore_relevee", depuis: "2026-12-14T06:00:00" } },
        maintenant: "2026-12-15T09:00:00",
        ...REGLAGES,
      }),
    ).toEqual({ etat: "source_en_echec", source: "app", depuis: "2026-12-14T06:00:00", valeurDu: null, autresAJour: false });
  });

  it("montre un seul état : le retard passe avant une source en échec", () => {
    expect(
      etatDeLEcran({
        dernierReleve: "2026-12-14T06:00:00",
        sources: { app: { etat: "en_echec", depuis: "2026-12-14T06:00:00", valeurDu: "2026-12-13T06:00:00" } },
        maintenant: "2026-12-15T09:00:00",
        ...REGLAGES,
      }),
    ).toEqual({ etat: "en_retard", dernierReleve: "2026-12-14T06:00:00" });
  });

  it("en démonstration, base fixe, n'est jamais en retard : la date reste celle du relevé figé", () => {
    const fige = { dernierReleve: "2026-12-15T06:00:00", sources: aJour, ...REGLAGES, baseFixe: true };
    expect(etatDeLEcran({ ...fige, maintenant: "2026-12-16T09:00:00" })).toEqual({ etat: "a_jour" });
    expect(etatDeLEcran({ ...fige, maintenant: "2027-06-01T09:00:00" })).toEqual({ etat: "a_jour" });
    // Sans relevé, la base de démonstration n'est pas remplie : l'écran le dit toujours.
    expect(etatDeLEcran({ ...fige, dernierReleve: null, maintenant: "2026-12-16T09:00:00" })).toEqual({ etat: "aucun_releve" });
  });

  it("en démonstration, dit encore une source en échec dans le relevé figé", () => {
    const sources = { app: { etat: "en_echec" as const, depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00" } };
    expect(
      etatDeLEcran({ dernierReleve: "2026-12-15T06:00:00", sources, maintenant: "2027-01-10T09:00:00", ...REGLAGES, baseFixe: true }),
    ).toEqual({ etat: "source_en_echec", source: "app", depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00", autresAJour: false });
  });
});

describe("la vue de l'écran", () => {
  it("en démonstration, base fixe, ne dit pas le relevé en retard des semaines plus tard", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer("2026-12-15T06:00:00", {
      ...avecAudience(AUDIENCE),
      etats: [
        { source: "app", etat: "relevee", message: null },
        { source: "sauvegarde", etat: "non_branchee", message: null },
      ],
    });
    const reglages = { maintenant: () => "2027-01-20T09:00:00", ...REGLAGES };
    expect((await creerServiceEcran(depot, { ...reglages, baseFixe: true }).lire()).etat).toEqual({ etat: "a_jour" });
    expect((await creerServiceEcran(depot, reglages).lire()).etat).toEqual({ etat: "en_retard", dernierReleve: "2026-12-15T06:00:00" });
  });

  it("étant donné une source qui a échoué pendant le relevé, dit laquelle, depuis quand, et la date de ses chiffres", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer("2026-12-14T06:00:00", {
      ...avecAudience(AUDIENCE),
      etats: [
        { source: "app", etat: "relevee", message: null },
        { source: "sauvegarde", etat: "non_branchee", message: null },
      ],
    });
    await depot.enregistrer("2026-12-15T06:00:00", {
      etats: [
        { source: "app", etat: "en_echec", message: "délai dépassé" },
        { source: "sauvegarde", etat: "non_branchee", message: null },
      ],
    });
    const vue = await creerServiceEcran(depot, { maintenant: () => "2026-12-15T09:00:00", ...REGLAGES }).lire();
    expect(vue).toEqual({
      dernierReleve: "2026-12-15T06:00:00",
      etat: { etat: "source_en_echec", source: "app", depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00", autresAJour: false },
      sources: {
        app: { etat: "en_echec", depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00" },
        app_store: null,
        google_play: null,
        sauvegarde: { etat: "non_branchee" },
      },
    });
  });

  it("dit qu'aucun relevé n'a été fait sur une base vide", async () => {
    const vue = await creerServiceEcran(creerDepotEnMemoire(), { maintenant: () => "2026-12-15T09:00:00", ...REGLAGES }).lire();
    expect(vue).toEqual({
      dernierReleve: null,
      etat: { etat: "aucun_releve" },
      sources: { app: null, app_store: null, google_play: null, sauvegarde: null },
    });
  });
  it("dit les sources dans l'ordre : la base de l'app, l'App Store, Google Play, la sauvegarde (lot 7)", () => {
    expect(SOURCES).toEqual(["app", "app_store", "google_play", "sauvegarde"]);
    const echec = { etat: "en_echec" as const, depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00" };
    expect(
      etatDeLEcran({
        dernierReleve: "2026-12-15T06:00:00",
        sources: { app: { etat: "a_jour" }, app_store: echec, google_play: { etat: "non_branchee" }, sauvegarde: echec },
        maintenant: "2026-12-15T09:00:00",
        ...REGLAGES,
      }),
    ).toEqual({ etat: "source_en_echec", source: "app_store", depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00", autresAJour: true });
  });
});
