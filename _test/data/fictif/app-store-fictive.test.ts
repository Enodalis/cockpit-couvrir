// Couche données : le jeu fictif de l'App Store (lot 7). Généré à graine fixe, de la forme des rapports d'Apple, et
// cohérent avec les comptes du jeu fictif de l'app : une app en lancement, dont les installations suivent les comptes.
import { describe, expect, it } from "vitest";
import { creerSourceAppStoreFictive } from "@/data/fictif/app-store-fictive";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";

const MAINTENANT = "2026-12-16T20:49:00";
const app = (maintenant = MAINTENANT) => creerSourceAppFictive({ graine: 2026, maintenant: () => maintenant, historique: 90 });
const store = (maintenant = MAINTENANT) =>
  creerSourceAppStoreFictive({ graine: 2026, app: app(maintenant), maintenant: () => maintenant });

const jourDeParis = (instant: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(instant),
  );
const premiersTelechargements = (lignes: Awaited<ReturnType<ReturnType<typeof store>["lire"]>>, jour?: string) =>
  lignes.telechargements
    .filter((l) => l.typeDeTelechargement === "First-time download" && (!jour || l.date === jour))
    .reduce((s, l) => s + l.comptes, 0);

describe("le jeu fictif de l'App Store", () => {
  it("est reproductible : la même graine rend les mêmes rapports", async () => {
    expect(await store().lire("2026-09-01")).toEqual(await store().lire("2026-09-01"));
  });

  it("publie chaque jour jusqu'à l'avant-veille du relevé, comme Apple, et rien avant le premier compte de l'app", async () => {
    const lignes = await store().lire("2026-01-01");
    const jours = [...new Set(lignes.telechargements.map((l) => l.date))].sort();
    expect(jours.at(-1)).toBe("2026-12-14");
    const premierCompte = (await app().lire()).comptes.map((c) => jourDeParis(c.creeLe)).sort()[0];
    expect(jours[0]).toBe(premierCompte);
    expect(new Set(lignes.decouverte.map((l) => l.date))).toEqual(new Set(jours));
  });

  it("donne chaque jour plus d'installations que de comptes créés, et plus de vues de la fiche que d'installations", async () => {
    const lignes = await store().lire("2026-09-18");
    const comptes = (await app().lire()).comptes.filter((c) => jourDeParis(c.creeLe) >= "2026-09-18" && jourDeParis(c.creeLe) <= "2026-12-14");
    const installations = premiersTelechargements(lignes);
    expect(installations).toBeGreaterThan(comptes.length * 1.5);
    expect(installations).toBeLessThan(comptes.length * 3);
    const vues = lignes.decouverte
      .filter((l) => l.evenement === "Page view" && l.typeDePage === "Product page")
      .reduce((s, l) => s + l.comptesUniques, 0);
    expect(vues).toBeGreaterThan(installations * 2);
    // Une app en croissance : le dernier mois compte plus d'installations que le premier.
    const mois = (du: string, au: string) =>
      premiersTelechargements({ ...lignes, telechargements: lignes.telechargements.filter((l) => l.date >= du && l.date <= au) });
    expect(mois("2026-11-15", "2026-12-14")).toBeGreaterThan(mois("2026-09-18", "2026-10-17"));
  });

  it("voit le même passé d'un relevé à l'autre : un jour publié ne change pas avec le moment du relevé", async () => {
    const hier = await store().aLaDate("2026-12-15T06:00:00").lire("2026-12-01");
    const aujourdhui = await store().lire("2026-12-01");
    const jusquAu13 = <T extends { date: string }>(l: T[]) => l.filter((x) => x.date <= "2026-12-13");
    expect(jusquAu13(hier.telechargements)).toEqual(jusquAu13(aujourdhui.telechargements));
    expect(jusquAu13(hier.decouverte)).toEqual(jusquAu13(aujourdhui.decouverte));
    expect(hier.telechargements.every((l) => l.date <= "2026-12-13")).toBe(true);
  });

  it("ne publie des plantages que pour quelques jours, chacun d'au moins 5 plantages : le seuil d'Apple", async () => {
    const { plantages } = await store().lire("2026-11-15");
    expect(plantages.length).toBeGreaterThan(0);
    expect(new Set(plantages.map((p) => p.date)).size).toBeLessThan(8);
    expect(plantages.every((p) => p.plantages >= 5 && /^\d+\.\d+\.\d+$/.test(p.version))).toBe(true);
  });
});
