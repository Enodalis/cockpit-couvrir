// Couche données : le jeu fictif de Google Play (lot 8). Généré à graine fixe, de la forme de l'export de la Play
// Console et d'Android vitals, cohérent avec les comptes du jeu fictif de l'app ; tiré sur son propre flux de hasard,
// il ne change aucun chiffre de l'App Store fictif.
import { describe, expect, it } from "vitest";
import { creerSourceAppStoreFictive } from "@/data/fictif/app-store-fictive";
import { creerSourceGooglePlayFictive } from "@/data/fictif/google-play-fictive";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";

const MAINTENANT = "2026-12-16T20:49:00";
const DEMANDE = { depuis: "2026-09-17", jusquAu: "2026-12-16", joursAndroidVitals: 30 };
const app = (maintenant = MAINTENANT) => creerSourceAppFictive({ graine: 2026, maintenant: () => maintenant, historique: 90 });
const gp = (maintenant = MAINTENANT) => creerSourceGooglePlayFictive({ graine: 2026, app: app(maintenant), maintenant: () => maintenant });
const appStore = () => creerSourceAppStoreFictive({ graine: 2026, app: app(), maintenant: () => MAINTENANT });
const jourDeParis = (instant: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(instant));
const somme = <T>(t: T[], f: (x: T) => number) => t.reduce((s, x) => s + f(x), 0);

describe("le jeu fictif de Google Play", () => {
  it("est reproductible : la même graine rend les mêmes lignes", async () => {
    expect(await gp().lire(DEMANDE)).toEqual(await gp().lire(DEMANDE));
  });

  it("publie l'export jusqu'à J−4 (3 à 7 jours chez Google) et Android vitals jusqu'à J−2, sur 30 jours", async () => {
    const { export: jours, androidVitals } = await gp().lire(DEMANDE);
    expect(jours[0].jour).toBe("2026-09-17");
    expect(jours.at(-1)?.jour).toBe("2026-12-12");
    expect(jours).toHaveLength(87);
    expect(androidVitals).toHaveLength(30);
    expect(androidVitals[0].jour).toBe("2026-11-15");
    expect(androidVitals.at(-1)?.jour).toBe("2026-12-14");
  });

  it("ne publie rien avant le premier compte de l'app", async () => {
    const premierCompte = (await app().lire()).comptes.map((c) => jourDeParis(c.creeLe)).sort()[0];
    const { export: jours, androidVitals } = await gp().lire({ ...DEMANDE, depuis: "2026-01-01", joursAndroidVitals: 400 });
    expect(jours[0].jour).toBe(premierCompte);
    expect(androidVitals[0].jour).toBe(premierCompte);
  });

  it("installe moins que l'App Store, et ses vues de la fiche passent ses installations depuis la fiche", async () => {
    const { export: jours } = await gp().lire(DEMANDE);
    const lignesAS = await appStore().lire(DEMANDE.depuis);
    const installationsAS = somme(
      lignesAS.telechargements.filter((l) => l.typeDeTelechargement === "First-time download" && l.date <= "2026-12-12"),
      (l) => l.comptes,
    );
    const installations = somme(jours, (j) => j.installations);
    expect(installations).toBeGreaterThan(installationsAS * 0.3);
    expect(installations).toBeLessThan(installationsAS * 0.6);
    expect(somme(jours, (j) => j.vuesFiche)).toBeGreaterThan(somme(jours, (j) => j.installationsDepuisFiche) * 3);
    expect(jours.every((j) => j.installationsDepuisFiche <= j.installations)).toBe(true);
  });

  it("compte quelques plantages et blocages, et des jours sans rapport (un vrai zéro)", async () => {
    const { androidVitals } = await gp().lire(DEMANDE);
    const plantages = somme(androidVitals, (j) => j.plantages);
    expect(plantages).toBeGreaterThan(0);
    expect(somme(androidVitals, (j) => j.blocages)).toBeLessThan(plantages);
    expect(androidVitals.some((j) => j.plantages === 0 && j.blocages === 0)).toBe(true);
  });

  it("voit le même passé d'un relevé à l'autre", async () => {
    const hier = await gp().aLaDate("2026-12-15T06:00:00").lire({ ...DEMANDE, jusquAu: "2026-12-15" });
    const aujourdhui = await gp().lire(DEMANDE);
    expect(hier.export.at(-1)?.jour).toBe("2026-12-11");
    expect(hier.export).toEqual(aujourdhui.export.filter((j) => j.jour <= "2026-12-11"));
    expect(hier.androidVitals.slice(1)).toEqual(aujourdhui.androidVitals.filter((j) => j.jour <= "2026-12-13"));
  });

  it("ne change aucun chiffre de l'App Store fictif", async () => {
    const avant = await appStore().lire("2026-09-01");
    await gp().lire(DEMANDE);
    expect(await appStore().lire("2026-09-01")).toEqual(avant);
  });
});
