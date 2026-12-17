// Service : les trois sections du cockpit et leur menu (lot 12), d'après docs/designs/lot-7.html (section 6) et
// docs/designs/lot-12.html. Fonctions pures : l'état des sources arrive en paramètre.
import { describe, expect, it } from "vitest";
import type { EtatDeSourceVu, ServiceEcran, VueEcran } from "@/services/etat-des-sources";
import { SECTIONS, adresseDeSection, creerServiceSections, sourcesEnEchec, vueDuMenu } from "@/services/sections";

const A_JOUR: EtatDeSourceVu = { etat: "a_jour" };
const EN_ECHEC: EtatDeSourceVu = { etat: "en_echec", depuis: "2026-12-16T06:00:00", valeurDu: "2026-12-15T06:00:00" };
const JAMAIS: EtatDeSourceVu = { etat: "pas_encore_relevee", depuis: "2026-12-16T06:00:00" };
const NON_BRANCHEE: EtatDeSourceVu = { etat: "non_branchee" };
const TOUTES_A_JOUR = { app: A_JOUR, app_store: A_JOUR, google_play: NON_BRANCHEE, sauvegarde: NON_BRANCHEE };

describe("les trois sections", () => {
  it("ont une adresse chacune, dans l'ordre du menu", () => {
    expect(SECTIONS.map((s) => [s.cle, s.chemin, s.titre])).toEqual([
      ["telechargements", "/telechargements", "Téléchargements"],
      ["app", "/app", "Dans l’app"],
      ["monitoring", "/monitoring", "Monitoring"],
    ]);
  });

  it("disent ce qu'elles contiennent", () => {
    expect(SECTIONS.map((s) => s.contenu)).toEqual([
      "Stores, inscriptions",
      "Comptes, notifications, monétisation",
      "Météo, erreurs, plantages, tâches, base",
    ]);
  });

  it("n'ont un sélecteur de période que là où une évolution en dépend : pas sur Monitoring", () => {
    expect(SECTIONS.map((s) => s.avecPeriode)).toEqual([true, true, false]);
  });

  it("disent quelles sources les nourrissent", () => {
    expect(SECTIONS.map((s) => s.sources)).toEqual([
      ["app", "app_store", "google_play"],
      ["app"],
      ["app", "app_store", "google_play", "sauvegarde"],
    ]);
  });
});

describe("les sources en échec d'une section", () => {
  const section = (cle: string) => SECTIONS.find((s) => s.cle === cle)!;

  it("Étant donné l'App Store en échec, alors Téléchargements et Monitoring le portent, pas Dans l'app", () => {
    const sources = { ...TOUTES_A_JOUR, app_store: EN_ECHEC };
    expect(sourcesEnEchec(section("telechargements"), sources)).toEqual(["app_store"]);
    expect(sourcesEnEchec(section("app"), sources)).toEqual([]);
    expect(sourcesEnEchec(section("monitoring"), sources)).toEqual(["app_store"]);
  });

  it("la base de l'app en échec touche les trois sections", () => {
    const sources = { ...TOUTES_A_JOUR, app: EN_ECHEC };
    for (const s of SECTIONS) expect(sourcesEnEchec(s, sources)).toEqual(["app"]);
  });

  it("la sauvegarde en échec ne touche que Monitoring", () => {
    const sources = { ...TOUTES_A_JOUR, sauvegarde: EN_ECHEC };
    expect(SECTIONS.map((s) => sourcesEnEchec(s, sources))).toEqual([[], [], ["sauvegarde"]]);
  });

  it("compte une source jamais relevée comme en échec, jamais une source non branchée", () => {
    const sources = { app: NON_BRANCHEE, app_store: JAMAIS, google_play: NON_BRANCHEE, sauvegarde: null };
    expect(sourcesEnEchec(section("telechargements"), sources)).toEqual(["app_store"]);
    expect(sourcesEnEchec(section("app"), sources)).toEqual([]);
  });

  it("nomme toutes les sources en échec, dans l'ordre des sources", () => {
    const sources = { app: EN_ECHEC, app_store: EN_ECHEC, google_play: EN_ECHEC, sauvegarde: EN_ECHEC };
    expect(sourcesEnEchec(section("monitoring"), sources)).toEqual(["app", "app_store", "google_play", "sauvegarde"]);
  });
});

describe("l'adresse d'une section", () => {
  it("Étant donné 7 jours choisis, quand je passe d'une section à l'autre, alors la période reste 7 jours", () => {
    expect(adresseDeSection("app", "7")).toBe("/app?periode=7");
    expect(adresseDeSection("monitoring", "7")).toBe("/monitoring?periode=7");
    expect(adresseDeSection("telechargements", ["90"])).toBe("/telechargements?periode=90");
  });

  it("n'ajoute rien quand la période est absente ou invalide", () => {
    expect(adresseDeSection("telechargements", undefined)).toBe("/telechargements");
    expect(adresseDeSection("app", "12")).toBe("/app");
    expect(adresseDeSection("app", "7&x=1")).toBe("/app");
  });
});

describe("la vue du menu", () => {
  it("donne chaque entrée : son titre, son contenu, son adresse avec la période, ses sources en échec, et la section courante", () => {
    const menu = vueDuMenu({ courante: "app", sources: { ...TOUTES_A_JOUR, app_store: EN_ECHEC }, periode: "7" });
    expect(menu.entrees).toEqual([
      { cle: "telechargements", titre: "Téléchargements", contenu: "Stores, inscriptions", adresse: "/telechargements?periode=7", enEchec: ["app_store"], courante: false },
      { cle: "app", titre: "Dans l’app", contenu: "Comptes, notifications, monétisation", adresse: "/app?periode=7", enEchec: [], courante: true },
      { cle: "monitoring", titre: "Monitoring", contenu: "Météo, erreurs, plantages, tâches, base", adresse: "/monitoring?periode=7", enEchec: ["app_store"], courante: false },
    ]);
  });

  it("dit qu'une autre section que la courante a une source en échec (le bouton du menu au téléphone)", () => {
    const appStore = { ...TOUTES_A_JOUR, app_store: EN_ECHEC };
    expect(vueDuMenu({ courante: "app", sources: appStore }).echecAilleurs).toBe(true);
    // L'App Store nourrit aussi Téléchargements : vu de Monitoring, l'incident est aussi ailleurs.
    expect(vueDuMenu({ courante: "monitoring", sources: appStore }).echecAilleurs).toBe(true);
    // La sauvegarde ne nourrit que Monitoring : l'état de l'écran le dit déjà.
    expect(vueDuMenu({ courante: "monitoring", sources: { ...TOUTES_A_JOUR, sauvegarde: EN_ECHEC } }).echecAilleurs).toBe(false);
    expect(vueDuMenu({ courante: "telechargements", sources: TOUTES_A_JOUR }).echecAilleurs).toBe(false);
  });
});

describe("le service des sections", () => {
  it("lit l'écran et y ajoute le menu de la section courante", async () => {
    const ecran: VueEcran = {
      dernierReleve: "2026-12-16T06:00:00",
      etat: { etat: "source_en_echec", source: "app_store", depuis: "2026-12-16T06:00:00", valeurDu: "2026-12-15T06:00:00", autresAJour: true },
      sources: { ...TOUTES_A_JOUR, app_store: EN_ECHEC },
    };
    const service = creerServiceSections({ lire: async () => ecran } satisfies ServiceEcran);
    const vue = await service.lire("app", "30");
    expect(vue.ecran).toEqual(ecran);
    expect(vue.menu.entrees.find((e) => e.courante)?.cle).toBe("app");
    expect(vue.menu.entrees[0].adresse).toBe("/telechargements?periode=30");
    expect(vue.menu.echecAilleurs).toBe(true);
  });
});
