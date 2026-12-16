// Couche service : l'historique fictif, pour la démonstration et la vérification visuelle. Un relevé par jour à 06:00,
// calculé par les mêmes règles que le relevé, sur le monde fictif tel qu'il était ce jour-là. Une base vide seulement.
import { describe, expect, it } from "vitest";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import type { LignesApp, SourceApp } from "@/data/sources/app";
import { creerServiceHistoriqueFictif } from "@/services/historique-fictif";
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
    expect(await depot.historique("2026-01-01")).toHaveLength(1);
  });
});
