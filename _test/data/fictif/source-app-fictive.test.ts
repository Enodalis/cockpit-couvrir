// Couche données : le jeu fictif de la base de l'app. Généré, reproductible, de même forme que les vraies lignes.
import { describe, expect, it } from "vitest";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";

const MAINTENANT = "2026-12-15T06:00:00";

describe("la source fictive de l'app", () => {
  it("rend les mêmes lignes pour la même graine et le même moment", async () => {
    const a = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    const b = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    expect(a).toEqual(b);
  });

  it("change avec la graine", async () => {
    const a = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    const b = await creerSourceAppFictive({ graine: 8, maintenant: () => MAINTENANT }).lire();
    expect(a).not.toEqual(b);
  });

  it("a la forme des vraies lignes : chaque ligne appartient à un compte, aucune date dans le futur", async () => {
    const lignes = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    const comptes = new Set(lignes.comptes.map((c) => c.id));
    expect(lignes.comptes.length).toBeGreaterThan(100);
    const appartenances = [
      ...lignes.chevaux,
      ...lignes.jetons,
      ...lignes.envois,
      ...lignes.evaluations,
      ...lignes.ecarts,
      ...lignes.changementsPorte,
    ];
    for (const ligne of appartenances) expect(comptes.has(ligne.userId)).toBe(true);

    const dates = [
      ...lignes.comptes.map((c) => c.creeLe),
      ...lignes.envois.map((e) => e.passeLe),
      ...lignes.evaluations.map((e) => e.reponduLe),
      ...lignes.ecarts.map((e) => e.reponduLe),
      ...lignes.changementsPorte.map((p) => p.porteLe),
    ];
    for (const date of dates) expect(Date.parse(date)).toBeLessThanOrEqual(Date.parse(MAINTENANT));
  });

  it("contient les cas que les règles distinguent", async () => {
    const lignes = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    expect(lignes.jetons.some((j) => !j.actives)).toBe(true);
    expect(lignes.envois.some((e) => !e.reel)).toBe(true);
    const groupes = lignes.envois.map((e) => e.groupe);
    expect(new Set(groupes).size).toBeLessThan(groupes.length); // une notification vers deux téléphones
    expect(lignes.changementsPorte.some((p) => p.origine === "retrait_du_stock")).toBe(true);
  });
});
