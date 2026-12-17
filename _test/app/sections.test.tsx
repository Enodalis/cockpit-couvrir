// @vitest-environment jsdom
// Présentation : les adresses des trois sections (lot 12). Chaque page lit ses services par container.ts, ici remplacé
// par des services qui rendent des vues fictives : ni base, ni réseau.
import { cleanup, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VueEcran } from "@/services/etat-des-sources";
import { VUE_ECRAN, VUE_MONETISATION, VUE_SANTE, VUE_STORES } from "../fixtures/vues";

const etat = vi.hoisted(() => ({ demonstration: true, ecran: null as unknown as VueEcran, lus: [] as string[] }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  redirect: vi.fn((adresse: string) => {
    throw new Error(`redirection vers ${adresse}`);
  }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: ComponentProps<"a">) => (
    <a href={String(href)} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

vi.mock("@/services/container", async () => {
  const { creerServiceSections } = await import("@/services/sections");
  const service = <T,>(nom: string, vue: T) => async () => ({
    lire: async () => {
      etat.lus.push(nom);
      return vue;
    },
  });
  return {
    getReglagesDuMode: () => ({ demonstration: etat.demonstration, baseFixe: etat.demonstration }),
    getServiceSections: async () => creerServiceSections({ lire: async () => etat.ecran }),
    getServiceAudience: service("audience", {
      faitLe: "2026-12-15T06:00:00",
      utilisateurs: { valeur: 248, approche: false },
      utilisateursActifs: { valeur: 131, approche: true },
      chevaux: { valeur: 391, approche: false },
      chevauxParUtilisateur: 391 / 248,
      notificationsActivees: { valeur: 179, part: 179 / 248, approche: false },
      notificationsEnvoyeesParUtilisateur: 612 / 179,
    }),
    getServiceMonetisation: service("monetisation", VUE_MONETISATION),
    getServiceEvolution: service("evolution", null),
    getServiceSante: service("sante", VUE_SANTE),
    getServiceSauvegarde: service("sauvegarde", null),
    getServiceStores: service("stores", VUE_STORES),
    getServiceReleveALaDemande: vi.fn(),
  };
});

import Racine from "@/app/page";
import PageApp, { generateMetadata as titreApp } from "@/app/app/page";
import PageMonitoring, { generateMetadata as titreMonitoring } from "@/app/monitoring/page";
import PageTelechargements, { generateMetadata as titreTelechargements } from "@/app/telechargements/page";

const parametres = (periode?: string) => ({ searchParams: Promise.resolve(periode ? { periode } : {}) });
const texte = (el: HTMLElement) => (el.textContent ?? "").replace(/[\u00a0\u202f]/g, " ");

beforeEach(() => {
  etat.demonstration = true;
  etat.ecran = VUE_ECRAN;
  etat.lus = [];
});
afterEach(cleanup);

describe("les adresses des sections", () => {
  it.each([
    ["/telechargements", PageTelechargements, "Téléchargements"],
    ["/app", PageApp, "Dans l’app"],
    ["/monitoring", PageMonitoring, "Monitoring"],
  ] as const)("Étant donné le cockpit, quand j'ouvre %s, alors je vois la section et son en-tête", async (_adresse, Page, titre) => {
    render(await Page(parametres()));
    expect(screen.getByRole("heading", { level: 1, name: titre })).toBeTruthy();
    const entete = texte(screen.getByRole("banner"));
    expect(entete).toContain("Dernier relevé le 15 déc. à 06:00");
    expect(entete).toContain("Données fictives : les chiffres sont générés.");
    expect(screen.queryByRole("button", { name: "Relever maintenant" })).toBeNull();
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(within(nav).getByRole("link", { name: new RegExp(`^${titre}`) }).getAttribute("aria-current")).toBe("page");
  });

  it("/ mène à Téléchargements, la période gardée", async () => {
    await expect(Racine(parametres())).rejects.toThrow("redirection vers /telechargements");
    await expect(Racine(parametres("7"))).rejects.toThrow("redirection vers /telechargements?periode=7");
  });

  it("en version personnelle, chaque section porte « Relever maintenant », sans la mention de démonstration", async () => {
    etat.demonstration = false;
    for (const Page of [PageTelechargements, PageApp, PageMonitoring]) {
      render(await Page(parametres()));
      expect(within(screen.getByRole("banner")).getByRole("button", { name: "Relever maintenant" })).toBeTruthy();
      expect(texte(document.body)).not.toContain("Données fictives");
      cleanup();
    }
  });

  it("ne lit que ce que la section montre : la sauvegarde sur Monitoring seulement", async () => {
    render(await PageTelechargements(parametres()));
    expect(etat.lus).not.toContain("sauvegarde");
    expect(etat.lus).not.toContain("monetisation");
    cleanup();
    etat.lus = [];
    render(await PageApp(parametres()));
    expect(etat.lus).not.toContain("sauvegarde");
    expect(etat.lus).not.toContain("stores");
    cleanup();
    etat.lus = [];
    render(await PageMonitoring(parametres()));
    expect(etat.lus).toContain("sauvegarde");
    expect(etat.lus).not.toContain("monetisation");
  });

  it("nomme la section dans le titre de l'onglet", async () => {
    expect((await titreTelechargements()).title).toBe("Téléchargements · Cockpit · démonstration · Couvrir or not");
    expect((await titreApp()).title).toBe("Dans l’app · Cockpit · démonstration · Couvrir or not");
    expect((await titreMonitoring()).title).toBe("Monitoring · Cockpit · démonstration · Couvrir or not");
  });
});

describe("la période d'une section à l'autre", () => {
  it.each([
    ["Téléchargements", PageTelechargements],
    ["Dans l’app", PageApp],
    ["Monitoring", PageMonitoring],
  ] as const)("Étant donné 7 jours choisis, depuis %s, chaque entrée du menu garde 7 jours", async (_titre, Page) => {
    render(await Page(parametres("7")));
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(within(nav).getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual([
      "/telechargements?periode=7",
      "/app?periode=7",
      "/monitoring?periode=7",
    ]);
  });
});
