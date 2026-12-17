// Couche service : les stores (lot 7). Les lignes des rapports d'Apple deviennent des chiffres par jour ; la vue de
// l'écran les additionne sur la période choisie, chaque jour pris dans le dernier relevé qui l'a recopié.
import { describe, expect, it } from "vitest";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import type { JourDeStore } from "@/data/depot-releves";
import type { LignesAppStore, SourceAppStore } from "@/data/sources/app-store";
import { creerServiceReleve } from "@/services/releve";
import { calculerAppStore, creerServiceStores, jourDepuisLequelRelire, sourceDeLAppStore } from "@/services/stores";
import { avecAudience } from "../fixtures/releve";

const AUDIENCE = { utilisateurs: 248, utilisateursActifs: 133, chevaux: 386, utilisateursNotifsActives: 178, notificationsEnvoyees: 420 };

/** Les jours (AAAA-MM-JJ) de `du` à `au` compris. */
function jours(du: string, au: string): string[] {
  const liste: string[] = [];
  for (let t = Date.parse(`${du}T00:00:00Z`); t <= Date.parse(`${au}T00:00:00Z`); t += 86_400_000) {
    liste.push(new Date(t).toISOString().slice(0, 10));
  }
  return liste;
}

/** Un jour publié : `n` premiers téléchargements, dont `n - 1` depuis la fiche, et `4n` vues de la fiche. */
const jourDeStore = (jour: string, n: number): JourDeStore => ({ jour, vuesFiche: 4 * n, telechargements: n, telechargementsDepuisLaFiche: n - 1 });

describe("les lignes de l'App Store", () => {
  it("comptent, par jour publié, les vues de la fiche, les premiers téléchargements et ceux faits depuis la fiche", () => {
    const lignes: LignesAppStore = {
      decouverte: [
        { date: "2026-12-13", evenement: "Page view", typeDePage: "Product page", comptes: 44, comptesUniques: 35 },
        { date: "2026-12-13", evenement: "Page View", typeDePage: "Product Page", comptes: 6, comptesUniques: 5 },
        { date: "2026-12-13", evenement: "Impression", typeDePage: "Search", comptes: 300, comptesUniques: 220 },
        { date: "2026-12-13", evenement: "Page view", typeDePage: "Store sheet", comptes: 7, comptesUniques: 7 },
        { date: "2026-12-14", evenement: "Page view", typeDePage: "Product page", comptes: 25, comptesUniques: 20 },
        // Le 15 n'est publié que dans un des deux rapports : il attend le second.
        { date: "2026-12-15", evenement: "Page view", typeDePage: "Product page", comptes: 9, comptesUniques: 9 },
      ],
      telechargements: [
        { date: "2026-12-13", typeDeTelechargement: "First-time download", typeDePage: "Product page", comptes: 9 },
        { date: "2026-12-13", typeDeTelechargement: "First-time Download", typeDePage: "Search", comptes: 3 },
        { date: "2026-12-13", typeDeTelechargement: "Redownload", typeDePage: "Product page", comptes: 2 },
        { date: "2026-12-14", typeDeTelechargement: "Redownload", typeDePage: "Product page", comptes: 1 },
      ],
      plantages: [
        { date: "2026-12-13", version: "1.5.1", plantages: 6 },
        { date: "2026-12-13", version: "1.5.1", plantages: 1 },
        { date: "2026-12-13", version: "1.5.0", plantages: 5 },
      ],
    };
    expect(calculerAppStore(lignes)).toEqual({
      jours: [
        { jour: "2026-12-13", vuesFiche: 40, telechargements: 12, telechargementsDepuisLaFiche: 9 },
        { jour: "2026-12-14", vuesFiche: 20, telechargements: 0, telechargementsDepuisLaFiche: 0 },
      ],
      plantages: [
        { jour: "2026-12-13", version: "1.5.0", plantages: 5 },
        { jour: "2026-12-13", version: "1.5.1", plantages: 7 },
      ],
    });
  });

  it("relisent les cinq derniers jours connus, ou 35 jours au premier relevé : Apple corrige ses chiffres et garde 35 jours", () => {
    expect(jourDepuisLequelRelire(null, "2026-12-16T06:00:00")).toBe("2026-11-11");
    expect(jourDepuisLequelRelire("2026-12-14", "2026-12-16T06:00:00")).toBe("2026-12-10");
    // Après une longue panne, jamais plus loin que ce qu'Apple garde.
    expect(jourDepuisLequelRelire("2026-09-01", "2026-12-16T06:00:00")).toBe("2026-11-11");
  });

  it("sont relevées à part, comme une source du relevé, à partir du jour à relire", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer("2026-12-15T06:00:00", { stores: { app_store: { jours: [jourDeStore("2026-12-13", 3)], plantages: [] } } });
    const demandes: string[] = [];
    const source: SourceAppStore = {
      nom: "app_store",
      lire: async (depuis) => {
        demandes.push(depuis);
        return {
          decouverte: [{ date: "2026-12-14", evenement: "Page view", typeDePage: "Product page", comptes: 8, comptesUniques: 8 }],
          telechargements: [{ date: "2026-12-14", typeDeTelechargement: "First-time download", typeDePage: "Product page", comptes: 2 }],
          plantages: [],
        };
      },
    };
    const reponse = await creerServiceReleve({ depot, sources: [sourceDeLAppStore(source, depot)], maintenant: () => "2026-12-16T06:00:00" }).relever();
    expect(reponse.sources).toEqual([{ nom: "app_store", etat: "relevée" }]);
    expect(demandes).toEqual(["2026-12-09"]);
    expect((await depot.historiqueStores("2026-12-14")).jours).toMatchObject([
      { store: "app_store", jour: "2026-12-14", vuesFiche: 8, telechargements: 2, telechargementsDepuisLaFiche: 2 },
    ]);
  });
});

describe("la vue des stores", () => {
  /** Deux relevés : le second corrige le 13 déc. et publie le 14 ; les comptes créés viennent du dernier relevé de l'app. */
  async function depotAvecDeuxReleves() {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer("2026-12-15T06:00:00", {
      stores: { app_store: { jours: jours("2026-11-10", "2026-12-13").map((j) => jourDeStore(j, 5)), plantages: [] } },
    });
    await depot.enregistrer("2026-12-16T06:00:00", {
      ...avecAudience(AUDIENCE),
      inscriptions: jours("2026-09-18", "2026-12-16").map((jour) => ({ jour, nombre: 2 })),
      stores: {
        app_store: {
          jours: [jourDeStore("2026-12-13", 10), jourDeStore("2026-12-14", 6)],
          plantages: [
            { jour: "2026-12-13", version: "1.5.1", plantages: 6 },
            { jour: "2026-12-14", version: "1.5.1", plantages: 5 },
          ],
        },
      },
    });
    return depot;
  }

  it("étant donné les rapports d'App Store Connect, additionne sur la période les vues de la fiche, les installations et la conversion, jusqu'au dernier jour publié", async () => {
    const vue = await creerServiceStores(await depotAvecDeuxReleves()).lire("7");
    expect(vue).toMatchObject({ periode: 7, du: "2026-12-08", au: "2026-12-14" });
    // Du 8 au 12 : 5 installations par jour (premier relevé) ; le 13, corrigé à 10 ; le 14, 6.
    expect(vue.stores.app_store).toEqual({
      vuesFiche: 4 * 41,
      telechargements: 41,
      telechargementsDepuisLaFiche: 41 - 7,
      conversion: (41 - 7) / (4 * 41),
    });
    expect(vue.installations).toBe(41);
    expect(vue.stores.google_play).toBeNull();
    expect(vue.ensemble).toBeNull();
  });

  it("donne les installations par jour, empilables par store, sans inventer un jour non publié", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer("2026-12-16T06:00:00", {
      stores: { app_store: { jours: [jourDeStore("2026-12-12", 3), jourDeStore("2026-12-14", 4)], plantages: [] } },
    });
    const vue = await creerServiceStores(depot).lire("7");
    expect(vue.parJour).toHaveLength(7);
    expect(vue.parJour.slice(-3)).toEqual([
      { jour: "2026-12-12", parStore: { app_store: 3 }, total: 3 },
      { jour: "2026-12-13", parStore: {}, total: null },
      { jour: "2026-12-14", parStore: { app_store: 4 }, total: 4 },
    ]);
  });

  it("cumule deux stores : chacun a ses chiffres, l'ensemble les additionne (lot 8)", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer("2026-12-16T06:00:00", {
      stores: {
        app_store: { jours: [jourDeStore("2026-12-14", 6)], plantages: [] },
        google_play: { jours: [{ jour: "2026-12-14", vuesFiche: 30, telechargements: 4, telechargementsDepuisLaFiche: 3 }], plantages: [] },
      },
    });
    const vue = await creerServiceStores(depot).lire("7");
    expect(vue.ensemble).toEqual({ vuesFiche: 54, telechargements: 10, telechargementsDepuisLaFiche: 8, conversion: 8 / 54 });
    expect(vue.installations).toBe(10);
    expect(vue.parJour.at(-1)).toEqual({ jour: "2026-12-14", parStore: { app_store: 6, google_play: 4 }, total: 10 });
  });

  it("étant donné les installations et les comptes, donne le taux d'inscription approché, sur les mêmes jours", async () => {
    const vue = await creerServiceStores(await depotAvecDeuxReleves()).lire("7");
    // 2 comptes par jour du 8 au 14 déc. (pas ceux du 15 et du 16, que les rapports ne couvrent pas encore).
    expect(vue.tauxDInscription).toEqual({ taux: 14 / 41, comptes: 14, installations: 41, du: "2026-12-08", au: "2026-12-14", stores: ["app_store"] });
  });

  it("n'a pas de taux d'inscription sans installation : jamais 0 ni l'infini", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer("2026-12-16T06:00:00", { ...avecAudience(AUDIENCE), inscriptions: [{ jour: "2026-12-14", nombre: 3 }] });
    const vue = await creerServiceStores(depot).lire("30");
    expect(vue.tauxDInscription).toBeNull();
    expect(vue.stores.app_store).toBeNull();
    expect(vue.au).toBeNull();
    expect(vue.installations).toBe(0);
  });

  it("compte les plantages des 30 derniers jours publiés et le nombre de jours qu'Apple a publiés", async () => {
    const vue = await creerServiceStores(await depotAvecDeuxReleves()).lire("7");
    expect(vue.plantages.app_store).toEqual({ plantages: 11, joursPublies: 2, jours: 30, du: "2026-11-15", au: "2026-12-14" });
    expect(vue.plantages.google_play).toBeNull();
  });

  it("dit zéro jour de plantages publié quand Apple n'en a publié aucun, mais a publié des installations", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer("2026-12-16T06:00:00", { stores: { app_store: { jours: [jourDeStore("2026-12-14", 2)], plantages: [] } } });
    expect((await creerServiceStores(depot).lire()).plantages.app_store).toEqual({
      plantages: 0,
      joursPublies: 0,
      jours: 30,
      du: "2026-11-15",
      au: "2026-12-14",
    });
  });
});
