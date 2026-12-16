// Couche service : la carte des lieux et la confiance dans le conseil (lot 3), sur des lignes écrites à la main.
import { describe, expect, it } from "vitest";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import type { LignesApp } from "@/data/sources/app";
import { calculerMonetisation, creerServiceMonetisation } from "@/services/monetisation";
import { MAINTENANT, compte, ilYA, lieu, lignesVides } from "../fixtures/lignes-app";
import { monetisationVide } from "../fixtures/releve";

// Des communes fictives pour les tests : un code, un nom, le centre de la commune.
const SAUMUR: [string, string, number, number] = ["49328", "Saumur", 47.26, -0.077];
const PAU: [string, string, number, number] = ["64445", "Pau", 43.296, -0.37];

describe("les points de la carte", () => {
  it("font un point par commune, au centre de la commune, avec le nombre de lieux", () => {
    const lignes: LignesApp = {
      ...lignesVides(),
      comptes: [compte("u1"), compte("u2"), compte("u3"), compte("u4")],
      lieux: [lieu("l1", "u1", SAUMUR), lieu("l2", "u2", SAUMUR), lieu("l3", "u3", PAU)],
    };
    expect(calculerMonetisation(lignes, MAINTENANT).pointsCarte).toEqual([
      { codeInsee: "49328", nom: "Saumur", latitude: 47.26, longitude: -0.077, lieux: 2 },
      { codeInsee: "64445", nom: "Pau", latitude: 43.296, longitude: -0.37, lieux: 1 },
    ]);
  });

  it("placent le point au centre de la commune, même si un lieu en porte d'autres coordonnées", () => {
    // Dans l'app, un lieu porte déjà le centre de sa commune ; le cockpit ne prend jamais d'autres coordonnées.
    const ailleurs = lieu("l2", "u2", ["49328", "Saumur", 47.3, -0.1]);
    const lignes: LignesApp = { ...lignesVides(), lieux: [lieu("l1", "u1", SAUMUR), ailleurs] };
    const [point] = calculerMonetisation(lignes, MAINTENANT).pointsCarte;
    expect([point.latitude, point.longitude]).toEqual([47.26, -0.077]);
    expect(point.lieux).toBe(2);
  });
});

describe("la confiance dans le conseil", () => {
  it("compte les écarts au conseil des 30 jours par motif, une réponse à la fois", () => {
    const ecart = (id: string, motif: "trop_chaud" | "trop_froid" | "autre", jours: number) => ({
      id,
      userId: "u1",
      motif,
      reponduLe: ilYA(jours),
    });
    const lignes: LignesApp = {
      ...lignesVides(),
      ecarts: [
        ecart("x1", "trop_chaud", 1),
        ecart("x2", "trop_chaud", 3),
        ecart("x3", "trop_froid", 10),
        ecart("x4", "autre", 20),
        ecart("x5", "autre", 40), // hors des 30 jours
      ],
    };
    expect(calculerMonetisation(lignes, MAINTENANT).ecartsParMotif).toEqual({ trop_chaud: 2, trop_froid: 1, autre: 1 });
  });

  it("compte les évaluations des 30 jours par niveau de confort", () => {
    const evaluation = (id: string, confort: LignesApp["evaluations"][number]["confort"], jours: number) => ({
      id,
      userId: "u1",
      confort,
      reponduLe: ilYA(jours),
    });
    const lignes: LignesApp = {
      ...lignesVides(),
      evaluations: [
        evaluation("e1", "adapte", 1),
        evaluation("e2", "adapte", 2),
        evaluation("e3", "froid", 5),
        evaluation("e4", "trop_chaud", 31), // hors des 30 jours
      ],
    };
    expect(calculerMonetisation(lignes, MAINTENANT).confortParNiveau).toEqual({
      trop_chaud: 0,
      bien_chaud: 0,
      adapte: 2,
      tiede: 0,
      froid: 1,
    });
  });
});

describe("la vue de la carte et de la confiance", () => {
  it("rend les points du plus gros au plus petit, les écarts et le confort dans l'ordre de l'écran", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer(MAINTENANT, {
      audience: { utilisateurs: 3, utilisateursActifs: 1, chevaux: 3, utilisateursNotifsActives: 1, notificationsEnvoyees: 0 },
      monetisation: {
        ...monetisationVide(),
        pointsCarte: [
          { codeInsee: "64445", nom: "Pau", latitude: 43.296, longitude: -0.37, lieux: 1 },
          { codeInsee: "49328", nom: "Saumur", latitude: 47.26, longitude: -0.077, lieux: 2 },
        ],
        ecartsParMotif: { trop_chaud: 2, trop_froid: 1, autre: 1 },
        confortParNiveau: { trop_chaud: 1, bien_chaud: 2, adapte: 5, tiede: 1, froid: 0 },
      },
    });
    const vue = await creerServiceMonetisation(depot).lire();
    expect(vue?.lieux).toEqual({
      total: 3,
      communes: 2,
      points: [
        { codeInsee: "49328", nom: "Saumur", latitude: 47.26, longitude: -0.077, lieux: 2 },
        { codeInsee: "64445", nom: "Pau", latitude: 43.296, longitude: -0.37, lieux: 1 },
      ],
    });
    expect(vue?.ecarts).toEqual({
      total: 4,
      parMotif: [
        { motif: "trop_chaud", reponses: 2 },
        { motif: "trop_froid", reponses: 1 },
        { motif: "autre", reponses: 1 },
      ],
    });
    expect(vue?.confort).toEqual({
      total: 9,
      parNiveau: [
        { niveau: "trop_chaud", evaluations: 1 },
        { niveau: "bien_chaud", evaluations: 2 },
        { niveau: "adapte", evaluations: 5 },
        { niveau: "tiede", evaluations: 1 },
        { niveau: "froid", evaluations: 0 },
      ],
    });
  });
});
