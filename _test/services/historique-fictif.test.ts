// Couche service : l'historique fictif, pour la démonstration et la vérification visuelle. Un relevé par jour à 06:00,
// calculé par les mêmes règles que le relevé, sur le monde fictif tel qu'il était ce jour-là. Une base vide seulement.
import { describe, expect, it } from "vitest";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import type { LignesApp, SourceApp } from "@/data/sources/app";
import type { SourceAppStore } from "@/data/sources/app-store";
import type { SourceGooglePlay } from "@/data/sources/google-play";
import { genererSante } from "@/data/fictif/sante-fictive";
import { creerServiceHistoriqueFictif } from "@/services/historique-fictif";
import { ErreurAffichable } from "@/services/releve";
import { creerServiceSante } from "@/services/sante";
import { compte, lignesVides } from "../fixtures/lignes-app";
import { avecAudience } from "../fixtures/releve";

const MAINTENANT = "2026-12-15T07:12:00";

/** Une source datée factice : un compte de plus par jour, à partir du 1er septembre. Elle note les moments demandés. */
function sourceDatee() {
  const moments: string[] = [];
  return {
    moments,
    aLaDate(moment: string): SourceApp {
      moments.push(moment);
      const jours = Math.round((Date.parse(moment) - Date.parse("2026-09-01T06:00:00")) / 86_400_000);
      const lignes: LignesApp = { ...lignesVides(), comptes: Array.from({ length: jours }, (_, i) => compte(`u${i}`)) };
      return { nom: "app", lire: async () => lignes };
    },
  };
}

describe("l'historique fictif", () => {
  it("écrit un relevé par jour sur 90 jours, à 06:00, le dernier au moment présent", async () => {
    const depot = creerDepotEnMemoire();
    const source = sourceDatee();
    const reponse = await creerServiceHistoriqueFictif({ depot, source, maintenant: () => MAINTENANT, jours: 90 }).remplir();
    expect(reponse).toEqual({ jours: 90, du: "2026-09-17", au: "2026-12-15" });

    const releves = await depot.historique("2026-01-01");
    expect(releves).toHaveLength(90);
    expect(releves[0].releve.faitLe).toBe("2026-09-17T06:00:00");
    expect(releves[1].releve.faitLe).toBe("2026-09-18T06:00:00");
    expect(releves[88].releve.faitLe).toBe("2026-12-14T06:00:00");
    expect(releves[89].releve.faitLe).toBe(MAINTENANT);
    expect(new Set(releves.map((r) => r.releve.faitLe.slice(0, 10))).size).toBe(90);
    expect(source.moments).toEqual(releves.map((r) => r.releve.faitLe));
  });

  it("calcule chaque jour avec les règles du relevé, sur le monde de ce jour-là", async () => {
    const depot = creerDepotEnMemoire();
    await creerServiceHistoriqueFictif({ depot, source: sourceDatee(), maintenant: () => MAINTENANT, jours: 90 }).remplir();
    const releves = await depot.historique("2026-01-01");
    expect(releves[0].audience.utilisateurs).toBe(16);
    expect(releves[1].audience.utilisateurs).toBe(17);
    expect(releves[89].monetisation).not.toBeNull();
  });

  it("refuse une base qui contient déjà un relevé, sans rien y écrire", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer("2026-12-14T06:00:00", avecAudience({
      utilisateurs: 1, utilisateursActifs: 0, chevaux: 0, utilisateursNotifsActives: 0, notificationsEnvoyees: 0,
    }));
    const service = creerServiceHistoriqueFictif({ depot, source: sourceDatee(), maintenant: () => MAINTENANT, jours: 90 });
    await expect(service.remplir()).rejects.toThrow("La base contient déjà des relevés");
    // Une phrase fixe du service : la commande peut la répéter telle quelle.
    await expect(service.remplir()).rejects.toBeInstanceOf(ErreurAffichable);
    expect(await depot.historique("2026-01-01")).toHaveLength(1);
  });

  it("refuse aussi une base dont le seul relevé n'a pas pu lire l'app", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer("2026-12-14T06:00:00", { etats: [{ source: "app", etat: "en_echec", message: "délai" }] });
    const service = creerServiceHistoriqueFictif({ depot, source: sourceDatee(), maintenant: () => MAINTENANT, jours: 90 });
    await expect(service.remplir()).rejects.toThrow("La base contient déjà des relevés");
  });

  it("est refusé en version personnelle, même dans une base vide : jamais de fictif parmi les vrais relevés (lot 9)", async () => {
    const depot = creerDepotEnMemoire();
    const source = sourceDatee();
    const service = creerServiceHistoriqueFictif({ depot, source, maintenant: () => MAINTENANT, jours: 90, personnel: true });
    await expect(service.remplir()).rejects.toThrow("En version personnelle, l'historique fictif est refusé");
    expect(await depot.dernierReleve()).toBeNull();
    expect(source.moments).toEqual([]);
  });

  it("écrit chaque jour l'état des sources et la santé technique, comme le relevé", async () => {
    const depot = creerDepotEnMemoire();
    await creerServiceHistoriqueFictif({ depot, source: sourceDatee(), maintenant: () => MAINTENANT, jours: 90 }).remplir();
    const etats = await depot.etats();
    expect(etats).toHaveLength(360);
    expect(etats.filter((e) => e.source === "app_store").every((e) => e.etat === "non_branchee")).toBe(true);
    expect(etats.filter((e) => e.source === "google_play").every((e) => e.etat === "non_branchee")).toBe(true);
    expect(etats.filter((e) => e.source === "app").every((e) => e.etat === "relevee")).toBe(true);
    expect(etats.filter((e) => e.source === "sauvegarde").every((e) => e.etat === "non_branchee")).toBe(true);
    expect((await depot.derniereSante())?.releve.faitLe).toBe(MAINTENANT);
  });

  it("étant donné 90 jours d'historique fictif, l'écran montre 30 jours d'erreurs, au-delà des 15 que l'app garde", async () => {
    const depot = creerDepotEnMemoire();
    // La santé technique du jeu fictif, jour par jour ; le reste du monde fictif n'y change rien.
    const source = {
      aLaDate: (moment: string): SourceApp => ({
        nom: "app",
        lire: async () => ({ ...lignesVides(), sante: genererSante(7, Date.parse(moment)) }),
      }),
    };
    await creerServiceHistoriqueFictif({ depot, source, maintenant: () => MAINTENANT, jours: 90 }).remplir();
    const vue = await creerServiceSante(depot, { limiteBaseOctets: 500 * 1024 * 1024 }).lire();
    const parJour = vue?.erreurs.parJour ?? [];
    expect(parJour).toHaveLength(30);
    const anciens = parJour.slice(0, 15).reduce((s, j) => s + j.parPlateforme.ios + j.parPlateforme.android, 0);
    expect(anciens).toBeGreaterThan(0);
  });
  it("relève chaque jour l'App Store fictif tel qu'il était ce jour-là, et garde ses jours publiés (lot 7)", async () => {
    const depot = creerDepotEnMemoire();
    const lus: [string, string][] = [];
    const appStore = {
      aLaDate: (moment: string): SourceAppStore => ({
        nom: "app_store",
        lire: async (depuis) => {
          lus.push([moment, depuis]);
          const jour = new Date(Date.parse(moment) - 2 * 86_400_000).toISOString().slice(0, 10);
          return {
            decouverte: [{ date: jour, evenement: "Page view", typeDePage: "Product page", comptes: 9, comptesUniques: 9 }],
            telechargements: [{ date: jour, typeDeTelechargement: "First-time download", typeDePage: "Product page", comptes: 3 }],
            plantages: [],
          };
        },
      }),
    };
    await creerServiceHistoriqueFictif({ depot, source: sourceDatee(), appStore, maintenant: () => MAINTENANT, jours: 90 }).remplir();
    expect(lus).toHaveLength(90);
    expect(lus[0]).toEqual(["2026-09-17T06:00:00", "2026-08-13"]);
    expect(lus[1]).toEqual(["2026-09-18T06:00:00", "2026-09-11"]);
    expect((await depot.historiqueStores("2026-01-01")).jours).toHaveLength(90);
    expect((await depot.etats()).filter((e) => e.source === "app_store").every((e) => e.etat === "relevee")).toBe(true);
  });

  it("relève chaque jour Google Play fictif tel qu'il était ce jour-là, 90 jours d'export et 30 d'Android vitals (lot 8)", async () => {
    const depot = creerDepotEnMemoire();
    const lus: [string, unknown][] = [];
    const googlePlay = {
      aLaDate: (moment: string): SourceGooglePlay => ({
        nom: "google_play",
        lire: async (demande) => {
          lus.push([moment, demande]);
          const jour = new Date(Date.parse(moment) - 4 * 86_400_000).toISOString().slice(0, 10);
          return { export: [{ jour, installations: 2, vuesFiche: 9, installationsDepuisFiche: 1 }], androidVitals: [{ jour, plantages: 0, blocages: 0 }] };
        },
      }),
    };
    await creerServiceHistoriqueFictif({ depot, source: sourceDatee(), googlePlay, maintenant: () => MAINTENANT, jours: 90 }).remplir();
    expect(lus).toHaveLength(90);
    expect(lus[0]).toEqual(["2026-09-17T06:00:00", { depuis: "2026-06-19", jusquAu: "2026-09-17", joursAndroidVitals: 30 }]);
    expect((await depot.historiqueStores("2026-01-01")).jours.filter((j) => j.store === "google_play")).toHaveLength(90);
    expect((await depot.etats()).filter((e) => e.source === "google_play").every((e) => e.etat === "relevee")).toBe(true);
  });
});
