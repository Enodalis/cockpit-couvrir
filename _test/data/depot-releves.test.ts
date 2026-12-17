// Couche données : le dépôt des relevés, de leur audience et de leur monétisation. La vraie implémentation (libsql) et celle en mémoire
// des tests tiennent le même contrat.
import { createClient } from "@libsql/client";
import { describe, expect, it } from "vitest";
import {
  type AudienceEnregistree,
  type DepotReleves,
  type MonetisationEnregistree,
  creerDepotEnMemoire,
  creerDepotLibsql,
} from "@/data/depot-releves";
import { appliquerMigrations } from "@/data/schema";
import { avecAudience, monetisationVide, santeEnregistree } from "../fixtures/releve";

const implementations: [string, () => Promise<DepotReleves>][] = [
  [
    "libsql",
    async () => {
      const base = createClient({ url: ":memory:" });
      await appliquerMigrations(base);
      return creerDepotLibsql(base);
    },
  ],
  ["en mémoire", async () => creerDepotEnMemoire()],
];

const audience = (utilisateurs: number): AudienceEnregistree => ({
  utilisateurs,
  utilisateursActifs: 3,
  chevaux: 7,
  utilisateursNotifsActives: 4,
  notificationsEnvoyees: 12,
});

describe.each(implementations)("le dépôt des relevés (%s)", (_, creer) => {
  it("est vide au départ", async () => {
    const depot = await creer();
    expect(await depot.dernier()).toBeNull();
  });

  it("rend le dernier relevé enregistré, avec son audience", async () => {
    const depot = await creer();
    await depot.enregistrer("2026-12-14T06:00:00", avecAudience(audience(5)));
    await depot.enregistrer("2026-12-15T06:00:00", avecAudience(audience(6)));
    expect(await depot.dernier()).toMatchObject({
      releve: { faitLe: "2026-12-15T06:00:00" },
      audience: audience(6),
    });
  });

  it("rend la monétisation du relevé telle qu'elle a été écrite, répartitions comprises", async () => {
    const depot = await creer();
    const monetisation: MonetisationEnregistree = {
      chevauxAvecManquePeriode: 6,
      chevauxAvecManqueActuel: 2,
      useesSansRemplacante: 3,
      usees: 8,
      couverturesAjoutees: 4,
      couvertures: 50,
      chevauxAuPre: 15,
      chevauxTondus: 5,
      manquesParSorte: { grammage: 4, liner: 1, impermeable: 2, couvre_cou: 1 },
      manqueParGrammage: [
        { grammage: 100, chevaux: 1 },
        { grammage: 150, chevaux: 3 },
      ],
      grammagesPossedes: [
        { grammage: "polaire", couvertures: 2 },
        { grammage: 100, couvertures: 30 },
        { grammage: 250, couvertures: 18 },
      ],
      marques: [
        { marque: "horseware", couvertures: 30 },
        { marque: "bucas", couvertures: 12 },
        { marque: null, couvertures: 8 },
      ],
      pointsCarte: [
        { codeInsee: "49328", nom: "Saumur", latitude: 47.26, longitude: -0.077, lieux: 2 },
        { codeInsee: "2A004", nom: "Ajaccio", latitude: 41.919, longitude: 8.738, lieux: 1 },
      ],
      ecartsParMotif: { trop_chaud: 4, trop_froid: 2, autre: 1 },
      confortParNiveau: { trop_chaud: 1, bien_chaud: 3, adapte: 9, tiede: 2, froid: 0 },
    };
    await depot.enregistrer("2026-12-15T06:00:00", { audience: audience(6), monetisation });
    expect((await depot.dernier())?.monetisation).toEqual(monetisation);
  });

  it("rend les comptes créés par jour du dernier relevé, du plus ancien jour au plus récent (lot 11)", async () => {
    const depot = await creer();
    await depot.enregistrer("2026-12-14T06:00:00", {
      ...avecAudience(audience(5)),
      inscriptions: [
        { jour: "2026-12-13", nombre: 1 },
        { jour: "2026-12-14", nombre: 0 },
      ],
    });
    await depot.enregistrer("2026-12-15T06:00:00", {
      ...avecAudience(audience(6)),
      inscriptions: [
        { jour: "2026-12-15", nombre: 2 },
        { jour: "2026-12-14", nombre: 0 },
        { jour: "2026-12-13", nombre: 1 },
      ],
    });
    expect((await depot.dernier())?.inscriptions).toEqual([
      { jour: "2026-12-13", nombre: 1 },
      { jour: "2026-12-14", nombre: 0 },
      { jour: "2026-12-15", nombre: 2 },
    ]);
  });

  it("rend une liste vide de comptes créés pour un relevé fait avant le lot 11", async () => {
    const depot = await creer();
    await depot.enregistrer("2026-12-15T06:00:00", avecAudience(audience(6)));
    expect((await depot.dernier())?.inscriptions).toEqual([]);
  });

  it("rend l'historique depuis un jour, du plus ancien au plus récent, deux relevés du même jour compris", async () => {
    const depot = await creer();
    await depot.enregistrer("2026-12-14T15:00:00", avecAudience(audience(12)));
    await depot.enregistrer("2026-12-13T06:00:00", avecAudience(audience(10)));
    await depot.enregistrer("2026-12-15T06:00:00", avecAudience(audience(13)));
    await depot.enregistrer("2026-12-14T06:00:00", avecAudience(audience(11)));
    const historique = await depot.historique("2026-12-14");
    expect(historique.map((r) => r.releve.faitLe)).toEqual([
      "2026-12-14T06:00:00",
      "2026-12-14T15:00:00",
      "2026-12-15T06:00:00",
    ]);
    expect(historique.map((r) => r.audience.utilisateurs)).toEqual([11, 12, 13]);
    expect(historique.every((r) => typeof r.releve.id === "number")).toBe(true);
  });

  it("rend dans l'historique les comptes de la monétisation de chaque relevé", async () => {
    const depot = await creer();
    const contenu = avecAudience(audience(5));
    contenu.monetisation = {
      ...monetisationVide(),
      chevauxAvecManquePeriode: 6,
      chevauxAvecManqueActuel: 2,
      useesSansRemplacante: 3,
      usees: 8,
      couverturesAjoutees: 4,
      couvertures: 50,
      chevauxAuPre: 15,
      chevauxTondus: 5,
    };
    await depot.enregistrer("2026-12-15T06:00:00", contenu);
    const [releve] = await depot.historique("2026-12-01");
    expect(releve.audience).toEqual(audience(5));
    expect(releve.monetisation).toEqual({
      chevauxAvecManquePeriode: 6,
      chevauxAvecManqueActuel: 2,
      useesSansRemplacante: 3,
      usees: 8,
      couverturesAjoutees: 4,
      couvertures: 50,
      chevauxAuPre: 15,
      chevauxTondus: 5,
    });
  });

  it("rend le tout premier relevé, ou rien sans relevé", async () => {
    const depot = await creer();
    expect(await depot.premierReleve()).toBeNull();
    await depot.enregistrer("2026-12-14T06:00:00", avecAudience(audience(5)));
    await depot.enregistrer("2026-12-13T06:00:00", avecAudience(audience(4)));
    expect((await depot.premierReleve())?.faitLe).toBe("2026-12-13T06:00:00");
  });

  it("enregistre un relevé dont la source de l'app a échoué, sans chiffre de l'app", async () => {
    const depot = await creer();
    await depot.enregistrer("2026-12-14T06:00:00", avecAudience(audience(5)));
    await depot.enregistrer("2026-12-15T06:00:00", {
      etats: [{ source: "app", etat: "en_echec", message: "délai dépassé" }],
    });
    expect(await depot.dernierReleve()).toMatchObject({ faitLe: "2026-12-15T06:00:00" });
    expect(await depot.dernier()).toMatchObject({ releve: { faitLe: "2026-12-14T06:00:00" }, audience: audience(5) });
  });

  it("rend l'état de chaque source à chaque relevé, dans l'ordre des relevés", async () => {
    const depot = await creer();
    // Un relevé qui porte l'audience sans dire l'état de l'app : l'app a été relevée (relevés d'avant le lot 5).
    await depot.enregistrer("2026-12-13T06:00:00", avecAudience(audience(4)));
    await depot.enregistrer("2026-12-15T06:00:00", {
      etats: [
        { source: "app", etat: "en_echec", message: "délai dépassé" },
        { source: "sauvegarde", etat: "non_branchee", message: null },
      ],
    });
    await depot.enregistrer("2026-12-14T06:00:00", {
      ...avecAudience(audience(5)),
      etats: [{ source: "app", etat: "relevee", message: null }],
    });
    const etats = (await depot.etats()).map(({ releve, ...e }) => ({ faitLe: releve.faitLe, ...e }));
    expect(etats).toEqual([
      { faitLe: "2026-12-13T06:00:00", source: "app", etat: "relevee", message: null },
      { faitLe: "2026-12-14T06:00:00", source: "app", etat: "relevee", message: null },
      { faitLe: "2026-12-15T06:00:00", source: "app", etat: "en_echec", message: "délai dépassé" },
      { faitLe: "2026-12-15T06:00:00", source: "sauvegarde", etat: "non_branchee", message: null },
    ]);
  });

  it("rend la santé technique du dernier relevé qui l'a lue, telle qu'elle a été écrite", async () => {
    const depot = await creer();
    expect(await depot.derniereSante()).toBeNull();
    await depot.enregistrer("2026-12-15T06:00:00", { ...avecAudience(audience(6)), sante: santeEnregistree() });
    await depot.enregistrer("2026-12-16T06:00:00", { etats: [{ source: "app", etat: "en_echec", message: null }] });
    expect(await depot.derniereSante()).toEqual({
      releve: { id: expect.any(Number), faitLe: "2026-12-15T06:00:00" },
      sante: santeEnregistree(),
    });
  });

  it("rend les erreurs et les réceptions recopiées par jour depuis un jour donné, avec le relevé qui les a recopiées", async () => {
    const depot = await creer();
    await depot.enregistrer("2026-12-14T06:00:00", { sante: santeEnregistree() });
    await depot.enregistrer("2026-12-15T06:00:00", { sante: santeEnregistree() });
    const historique = await depot.historiqueSante("2026-12-13");
    expect(historique.erreurs.map((e) => [e.releve.faitLe, e.jour, e.nombre])).toEqual([
      ["2026-12-14T06:00:00", "2026-12-13", 1],
      ["2026-12-14T06:00:00", "2026-12-14", 2],
      ["2026-12-15T06:00:00", "2026-12-13", 1],
      ["2026-12-15T06:00:00", "2026-12-14", 2],
    ]);
    expect(historique.receptions).toEqual([]);
    expect((await depot.historiqueSante("2026-12-01")).receptions.map((r) => [r.releve.faitLe, r.jour, r.statut])).toEqual([
      ["2026-12-14T06:00:00", "2026-12-12", "delai"],
      ["2026-12-14T06:00:00", "2026-12-12", "reussie"],
      ["2026-12-15T06:00:00", "2026-12-12", "delai"],
      ["2026-12-15T06:00:00", "2026-12-12", "reussie"],
    ]);
  });
  // Lot 7 : les jours publiés par les stores, recopiés à chaque relevé, et leurs plantages.
  it("rend les jours des stores recopiés depuis un jour donné, avec le relevé qui les a recopiés (lot 7)", async () => {
    const depot = await creer();
    const jour = (j: string, n: number) => ({ jour: j, vuesFiche: n * 4, telechargements: n, telechargementsDepuisLaFiche: n - 1 });
    await depot.enregistrer("2026-12-15T06:00:00", {
      stores: { app_store: { jours: [jour("2026-12-12", 3), jour("2026-12-13", 5)], plantages: [{ jour: "2026-12-13", version: "1.5.1", plantages: 6 }] } },
    });
    await depot.enregistrer("2026-12-16T06:00:00", {
      stores: {
        app_store: { jours: [jour("2026-12-13", 6), jour("2026-12-14", 2)], plantages: [] },
        google_play: { jours: [jour("2026-12-14", 4)], plantages: [] },
      },
    });
    const historique = await depot.historiqueStores("2026-12-13");
    expect(historique.jours.map((j) => [j.releve.faitLe, j.store, j.jour, j.telechargements])).toEqual([
      ["2026-12-15T06:00:00", "app_store", "2026-12-13", 5],
      ["2026-12-16T06:00:00", "app_store", "2026-12-13", 6],
      ["2026-12-16T06:00:00", "app_store", "2026-12-14", 2],
      ["2026-12-16T06:00:00", "google_play", "2026-12-14", 4],
    ]);
    expect(historique.jours[0]).toMatchObject({ vuesFiche: 20, telechargementsDepuisLaFiche: 4 });
    expect(historique.plantages).toEqual([
      { releve: { id: expect.any(Number), faitLe: "2026-12-15T06:00:00" }, store: "app_store", jour: "2026-12-13", version: "1.5.1", plantages: 6 },
    ]);
    expect(await depot.dernierJourDeStore("app_store")).toBe("2026-12-14");
    expect(await depot.dernierJourDeStore("google_play")).toBe("2026-12-14");
  });

  it("ne connaît aucun jour d'un store qui n'a encore rien publié (lot 7)", async () => {
    const depot = await creer();
    await depot.enregistrer("2026-12-15T06:00:00", { stores: { app_store: { jours: [], plantages: [] } } });
    expect(await depot.dernierJourDeStore("app_store")).toBeNull();
    expect(await depot.historiqueStores("2026-01-01")).toEqual({ jours: [], plantages: [] });
    expect(await depot.dernierJourDePlantages("app_store")).toBeNull();
  });

  it("garde les plantages et les blocages d'Android vitals, jours sans rapport compris, sans blocage pour l'App Store (lot 8)", async () => {
    const depot = await creer();
    await depot.enregistrer("2026-12-16T06:00:00", {
      stores: {
        app_store: { jours: [], plantages: [{ jour: "2026-12-13", version: "1.5.1", plantages: 6 }] },
        google_play: {
          jours: [],
          plantages: [
            { jour: "2026-12-13", version: "", plantages: 0, blocages: 0 },
            { jour: "2026-12-14", version: "", plantages: 2, blocages: 1 },
          ],
        },
      },
    });
    expect((await depot.historiqueStores("2026-12-01")).plantages.map(({ store, jour, version, plantages, blocages }) => ({ store, jour, version, plantages, ...(blocages === undefined ? {} : { blocages }) }))).toEqual([
      { store: "app_store", jour: "2026-12-13", version: "1.5.1", plantages: 6 },
      { store: "google_play", jour: "2026-12-13", version: "", plantages: 0, blocages: 0 },
      { store: "google_play", jour: "2026-12-14", version: "", plantages: 2, blocages: 1 },
    ]);
    // Android vitals publie sans l'export : un dernier jour de plantages, et aucun jour de store.
    expect(await depot.dernierJourDePlantages("google_play")).toBe("2026-12-14");
    expect(await depot.dernierJourDePlantages("app_store")).toBe("2026-12-13");
    expect(await depot.dernierJourDeStore("google_play")).toBeNull();
  });

  it("garde le reçu de la sauvegarde lu à chaque relevé, dans l'ordre des relevés (lot 9)", async () => {
    const depot = await creer();
    expect(await depot.sauvegardes()).toEqual([]);
    await depot.enregistrer("2026-12-17T06:00:00", {
      sauvegarde: { recuLe: "2026-12-17T07:01:04", fichierLe: null },
    });
    await depot.enregistrer("2026-12-15T06:00:00", { sante: santeEnregistree() });
    await depot.enregistrer("2026-12-16T06:00:00", {
      sauvegarde: { recuLe: "2026-12-16T07:02:31", fichierLe: "2026-12-16T07:00:12" },
    });
    expect(await depot.sauvegardes()).toEqual([
      {
        releve: { id: 3, faitLe: "2026-12-16T06:00:00" },
        recuLe: "2026-12-16T07:02:31",
        fichierLe: "2026-12-16T07:00:12",
      },
      { releve: { id: 1, faitLe: "2026-12-17T06:00:00" }, recuLe: "2026-12-17T07:01:04", fichierLe: null },
    ]);
  });
});
