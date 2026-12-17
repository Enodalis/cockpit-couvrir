// @vitest-environment jsdom
// Présentation : le groupe Stores, le taux d'inscription et les plantages (lot 7), d'après docs/designs/lot-7.html.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CarteTauxDInscription, GroupePlantages, GroupeStores } from "@/components/groupe-stores";
import type { VueStores } from "@/services/stores";
import { VUE_STORES } from "../fixtures/vues";

afterEach(cleanup);

/** Le texte rendu, espaces insécables ramenés à des espaces ; sans la mesure de texte que Recharts laisse dans la page. */
const texte = () =>
  [...document.body.children]
    .filter((e) => !e.id.startsWith("recharts"))
    .map((e) => e.textContent ?? "")
    .join("")
    .replace(/[\u00a0\u202f]/g, " ");
const A_JOUR = { app_store: { etat: "a_jour" as const }, google_play: { etat: "non_branchee" as const } };
const ECHEC = { etat: "en_echec" as const, depuis: "2026-12-16T06:00:00", valeurDu: "2026-12-15T06:00:00" };

describe("le groupe Stores", () => {
  it("met le tableau par store et les installations par jour sous le sur-titre « Stores »", () => {
    render(<GroupeStores vue={VUE_STORES} etats={A_JOUR} />);
    expect(screen.getByText("Stores")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "Par store" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "Installations par jour" })).toBeTruthy();
  });

  it("écrit le total de la période et dit Google Play non branché dans la légende, sans rien empiler pour lui", () => {
    render(<GroupeStores vue={VUE_STORES} etats={A_JOUR} />);
    const t = texte();
    expect(t).toContain("Sur 30 jours, jusqu’au 14 déc. · 229 installations");
    expect(t).toContain("App StoreGoogle Play non branché");
    // Les valeurs du graphique, en texte pour le lecteur d'écran : le total du jour.
    expect(t).toContain("14 déc. : 12 installations");
    expect(t).not.toContain("Google Play 0");
  });

  it("cumule l'App Store et Google Play quand les deux sont branchés (lot 8)", () => {
    const deux: VueStores = {
      ...VUE_STORES,
      installations: 359,
      stores: { ...VUE_STORES.stores, google_play: { vuesFiche: 602, telechargements: 130, telechargementsDepuisLaFiche: 130, conversion: 130 / 602 } },
      parJour: VUE_STORES.parJour.map((j) => ({ ...j, parStore: { ...j.parStore, google_play: 4 }, total: (j.total ?? 0) + 4 })),
    };
    render(<GroupeStores vue={deux} etats={{ app_store: { etat: "a_jour" }, google_play: { etat: "a_jour" } }} />);
    const t = texte();
    expect(t).toContain("Sur 30 jours, jusqu’au 14 déc. · 359 installations, App Store et Google Play cumulés");
    expect(t).toContain("14 déc. : 16 installations (App Store 12, Google Play 4)");
    expect(t).not.toContain("non branché");
  });

  it("dit le graphique sans valeur quand aucun store n'a encore publié", () => {
    const vide: VueStores = { ...VUE_STORES, du: null, au: null, installations: 0, parJour: [], stores: { app_store: null, google_play: null } };
    render(<GroupeStores vue={vide} etats={A_JOUR} />);
    expect(texte()).toContain("Installations par jourSur 30 joursAucun rapport");
    cleanup();
    render(<GroupeStores vue={vide} etats={{ app_store: { etat: "non_branchee" }, google_play: { etat: "non_branchee" } }} />);
    expect(texte()).toContain("Installations par jourSur 30 joursNon branchéAucun store n’est relié au relevé.");
  });

  it("garde les dernières valeurs du graphique quand l'App Store est en échec, et le dit sous le sous-titre", () => {
    render(<GroupeStores vue={VUE_STORES} etats={{ ...A_JOUR, app_store: ECHEC }} />);
    expect(texte()).toContain("Valeurs du 15 déc. à 06:00 · en échec depuis le 16 déc.");
  });
});

describe("le taux d'inscription", () => {
  it("étant donné les installations et les comptes, le montre avec la mention « approché », ses deux nombres et ses jours", () => {
    render(<CarteTauxDInscription vue={VUE_STORES} etats={A_JOUR} />);
    expect(texte()).toBe("Taux d’inscription · approché45 %102 comptes pour 229 installationsDu 15 nov. au 14 déc. · sans Google Play, non branché");
  });

  it("ne dit plus « sans Google Play » quand les deux stores sont comptés", () => {
    const deux: VueStores = { ...VUE_STORES, tauxDInscription: { ...VUE_STORES.tauxDInscription!, stores: ["app_store", "google_play"] } };
    render(<CarteTauxDInscription vue={deux} etats={{ app_store: { etat: "a_jour" }, google_play: { etat: "a_jour" } }} />);
    expect(texte()).toContain("Du 15 nov. au 14 déc.");
    expect(texte()).not.toContain("sans Google Play");
  });

  it("dit pourquoi il n'y a pas de taux, jamais 0 : aucun store branché, ou aucun rapport", () => {
    const sans: VueStores = { ...VUE_STORES, tauxDInscription: null };
    render(<CarteTauxDInscription vue={sans} etats={{ app_store: { etat: "non_branchee" }, google_play: { etat: "non_branchee" } }} />);
    expect(texte()).toBe("Taux d’inscription · approchéNon branchéIl lui faut des installations : aucun store n’est relié au relevé.");
    cleanup();
    render(<CarteTauxDInscription vue={sans} etats={A_JOUR} />);
    expect(texte()).toBe("Taux d’inscription · approchéAucun rapportIl lui faut des installations : aucun store n’en a encore publié.");
  });

  it("garde sa dernière valeur quand l'App Store est en échec, avec la note d'incident", () => {
    render(<CarteTauxDInscription vue={VUE_STORES} etats={{ ...A_JOUR, app_store: ECHEC }} />);
    expect(texte()).toContain("45 %");
    expect(texte()).toContain("Valeur du 15 déc. à 06:00 · en échec depuis le 16 déc.");
  });
});

describe("le groupe Plantages", () => {
  it("compte les plantages iOS des jours publiés et dit combien de jours Apple a publiés ; Android attend le lot 8", () => {
    render(<GroupePlantages vue={VUE_STORES} etats={A_JOUR} />);
    const t = texte();
    expect(screen.getByText("Plantages")).toBeTruthy();
    expect(t).toContain("Plantages iOS11sur 30 jours, jusqu’au 14 déc.2 jours publiés sur 30 · seuil d’Apple : 5 utilisateurs");
    expect(t).toContain("Plantages AndroidNon branchéLa Play Console n’est pas reliée au relevé.");
    expect(t).toContain("Blocages AndroidNon branchéLa Play Console n’est pas reliée au relevé.");
  });

  it("dit « Aucun rapport » quand Apple n'a publié aucun jour de plantages, jamais 0", () => {
    const aucun: VueStores = { ...VUE_STORES, plantages: { ...VUE_STORES.plantages, app_store: { plantages: 0, blocages: null, joursPublies: 0, joursAvecPlantages: 0, joursAvecBlocages: null, vraiZero: false, jours: 30, du: "2026-11-15", au: "2026-12-14" } } };
    render(<GroupePlantages vue={aucun} etats={A_JOUR} />);
    expect(texte()).toContain("Plantages iOSAucun rapportApple ne publie pas un jour où moins de 5 utilisateurs sont concernés.");
  });

  it("dit les plantages iOS non branchés sans accès à App Store Connect", () => {
    const sans: VueStores = { ...VUE_STORES, plantages: { app_store: null, google_play: null } };
    render(<GroupePlantages vue={sans} etats={{ app_store: { etat: "non_branchee" }, google_play: { etat: "non_branchee" } }} />);
    expect(texte()).toContain("Plantages iOSNon branchéLa clé App Store Connect n’est pas configurée.");
  });
});
