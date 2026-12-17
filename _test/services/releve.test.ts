// Couche service : l'orchestration du relevé. Chaque source est relevée à part ; ce qu'elle rend est calculé puis
// écrit dans un relevé daté, avec l'état de chaque source.
import { describe, expect, it } from "vitest";
import { ErreurAffichable } from "@/lib/erreurs";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import type { SourceApp } from "@/data/sources/app";
import {
  DELAI_PAR_SOURCE_MS,
  type SourceDuReleve,
  creerServiceReleve,
  sourceDeLApp,
  sourceNonBranchee,
} from "@/services/releve";
import type { Minuteur } from "@/services/releve-a-la-demande";
import type { SourceAppStore } from "@/data/sources/app-store";
import { sourceDeLAppStore } from "@/services/stores";
import { MAINTENANT, cheval, compte, couverture, erreur, lignesVides } from "../fixtures/lignes-app";

const sourceFactice: SourceApp = {
  nom: "app",
  lire: async () => ({
    ...lignesVides(),
    comptes: [compte("u1"), compte("u2")],
    chevaux: [cheval("c1", "u1", { modeDeVie: "box" })],
    couvertures: [couverture("k1", "u1", { usee: true })],
    sante: { ...lignesVides().sante, erreurs: [erreur("2026-12-14T10:00:00Z")] },
  }),
};

const sourceEnPanne: SourceApp = { nom: "app", lire: async () => Promise.reject(new ErreurAffichable("délai dépassé")) };

describe("le relevé", () => {
  it("écrit un relevé daté avec l'audience, la monétisation et la santé calculées", async () => {
    const depot = creerDepotEnMemoire();
    await creerServiceReleve({ depot, sources: [sourceDeLApp(sourceFactice)], maintenant: () => MAINTENANT }).relever();
    expect(await depot.dernier()).toMatchObject({
      releve: { faitLe: MAINTENANT },
      audience: { utilisateurs: 2, chevaux: 1, utilisateursActifs: 0 },
      monetisation: { couvertures: 1, usees: 1, useesSansRemplacante: 1, chevauxAuPre: 0 },
    });
    // Les comptes créés par jour, sur 90 jours (lot 11) : des nombres, jamais un compte.
    expect((await depot.dernier())?.inscriptions).toHaveLength(90);
    expect((await depot.derniereSante())?.sante.erreursParJour).toEqual([
      { jour: "2026-12-14", version: "1.3.1", plateforme: "ios", origine: "requete", nombre: 1 },
    ]);
  });

  it("répond avec la date du relevé et l'état de chaque source", async () => {
    const service = creerServiceReleve({
      depot: creerDepotEnMemoire(),
      sources: [sourceDeLApp(sourceFactice), sourceNonBranchee("sauvegarde")],
      maintenant: () => MAINTENANT,
    });
    expect(await service.relever()).toEqual({
      faitLe: MAINTENANT,
      sources: [
        { nom: "app", etat: "relevée" },
        { nom: "sauvegarde", etat: "non branchée" },
      ],
    });
  });

  it("étant donné une source qui échoue, relève les autres et enregistre l'échec avec son message", async () => {
    const depot = creerDepotEnMemoire();
    let autreLue = false;
    const autre: SourceDuReleve = {
      nom: "sauvegarde",
      relever: async () => {
        autreLue = true;
        return {};
      },
    };
    const service = creerServiceReleve({ depot, sources: [sourceDeLApp(sourceEnPanne), autre], maintenant: () => MAINTENANT });
    expect(await service.relever()).toEqual({
      faitLe: MAINTENANT,
      sources: [
        { nom: "app", etat: "en échec", message: "délai dépassé" },
        { nom: "sauvegarde", etat: "relevée" },
      ],
    });
    expect(autreLue).toBe(true);
    expect(await depot.dernierReleve()).toMatchObject({ faitLe: MAINTENANT });
    expect((await depot.etats()).map(({ releve, ...e }) => ({ faitLe: releve.faitLe, ...e }))).toEqual([
      { faitLe: MAINTENANT, source: "app", etat: "en_echec", message: "délai dépassé" },
      { faitLe: MAINTENANT, source: "sauvegarde", etat: "relevee", message: null },
    ]);
  });

  it("garde les chiffres du dernier relevé réussi quand la source échoue ensuite", async () => {
    const depot = creerDepotEnMemoire();
    await creerServiceReleve({ depot, sources: [sourceDeLApp(sourceFactice)], maintenant: () => "2026-12-14T06:00:00" }).relever();
    await creerServiceReleve({ depot, sources: [sourceDeLApp(sourceEnPanne)], maintenant: () => MAINTENANT }).relever();
    expect(await depot.dernier()).toMatchObject({ releve: { faitLe: "2026-12-14T06:00:00" }, audience: { utilisateurs: 2 } });
    expect(await depot.derniereSante()).toMatchObject({ releve: { faitLe: "2026-12-14T06:00:00" } });
  });

  it("borne le message d'échec à 200 caractères", async () => {
    const depot = creerDepotEnMemoire();
    const bavarde: SourceApp = { nom: "app", lire: async () => Promise.reject(new ErreurAffichable("x".repeat(500))) };
    const reponse = await creerServiceReleve({ depot, sources: [sourceDeLApp(bavarde)], maintenant: () => MAINTENANT }).relever();
    expect(reponse.sources[0]).toEqual({ nom: "app", etat: "en échec", message: "x".repeat(200) });
  });
  it("étant donné l'App Store en échec, relève la base de l'app et enregistre l'échec de l'App Store (lot 7)", async () => {
    const depot = creerDepotEnMemoire();
    const appStoreEnPanne: SourceAppStore = { nom: "app_store", lire: async () => Promise.reject(new ErreurAffichable("App Store Connect a répondu 503.")) };
    const reponse = await creerServiceReleve({
      depot,
      sources: [sourceDeLApp(sourceFactice), sourceDeLAppStore(appStoreEnPanne, depot), sourceNonBranchee("google_play")],
      maintenant: () => MAINTENANT,
    }).relever();
    expect(reponse.sources).toEqual([
      { nom: "app", etat: "relevée" },
      { nom: "app_store", etat: "en échec", message: "App Store Connect a répondu 503." },
      { nom: "google_play", etat: "non branchée" },
    ]);
    expect((await depot.dernier())?.audience.utilisateurs).toBe(2);
  });

  it("réunit dans un relevé les jours de deux stores, sans que l'un efface l'autre (lot 8)", async () => {
    const depot = creerDepotEnMemoire();
    const store = (nom: "app_store" | "google_play", n: number): SourceDuReleve => ({
      nom,
      relever: async () => ({ stores: { [nom]: { jours: [{ jour: "2026-12-13", vuesFiche: 4 * n, telechargements: n, telechargementsDepuisLaFiche: n }], plantages: [] } } }),
    });
    await creerServiceReleve({ depot, sources: [store("app_store", 3), store("google_play", 2)], maintenant: () => MAINTENANT }).relever();
    expect((await depot.historiqueStores("2026-12-01")).jours.map((j) => [j.store, j.telechargements])).toEqual([
      ["app_store", 3],
      ["google_play", 2],
    ]);
  });
});

describe("le relevé, garde-fous (revue de sécurité)", () => {
  it("ne garde que la phrase fixe d'une erreur connue ; toute autre erreur devient « Erreur imprévue. »", async () => {
    const depot = creerDepotEnMemoire();
    const brute: SourceApp = {
      nom: "app",
      lire: async () => Promise.reject(new Error("connect ECONNREFUSED postgres://cockpit_lecture:secret@hote.invalid:6543")),
    };
    const reponse = await creerServiceReleve({ depot, sources: [sourceDeLApp(brute)], maintenant: () => MAINTENANT }).relever();
    expect(reponse.sources).toEqual([{ nom: "app", etat: "en échec", message: "Erreur imprévue." }]);
    expect((await depot.etats())[0].message).toBe("Erreur imprévue.");
    const nonErreur: SourceDuReleve = { nom: "sauvegarde", relever: async () => Promise.reject("texte brut /chemin/secret") };
    const r2 = await creerServiceReleve({ depot, sources: [nonErreur], maintenant: () => MAINTENANT }).relever();
    expect(r2.sources).toEqual([{ nom: "sauvegarde", etat: "en échec", message: "Erreur imprévue." }]);
  });

  it("met en échec une source qui dépasse son délai, et écrit les autres", async () => {
    expect(DELAI_PAR_SOURCE_MS).toBe(5 * 60_000);
    const demandes: number[] = [];
    let arrets = 0;
    const sonneries: (() => void)[] = [];
    const minuteur: Minuteur = (ms) => {
      demandes.push(ms);
      return { echeance: new Promise<void>((r) => sonneries.push(r)), arreter: () => void arrets++ };
    };
    const lente: SourceDuReleve = { nom: "app_store", relever: () => new Promise(() => {}) };
    const depot = creerDepotEnMemoire();
    const releve = creerServiceReleve({ depot, sources: [sourceDeLApp(sourceFactice), lente], maintenant: () => MAINTENANT, minuteur }).relever();
    await new Promise((r) => setTimeout(r, 10));
    expect(demandes).toEqual([DELAI_PAR_SOURCE_MS, DELAI_PAR_SOURCE_MS]);
    for (const sonner of sonneries) sonner();
    expect((await releve).sources).toEqual([
      { nom: "app", etat: "relevée" },
      { nom: "app_store", etat: "en échec", message: "La source n’a pas répondu en 5 minutes : relevé fait sans elle." },
    ]);
    expect((await depot.dernier())?.audience.utilisateurs).toBe(2);
    expect(arrets).toBe(2);
  });
});
