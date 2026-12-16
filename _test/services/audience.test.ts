// Couche service : les règles de l'audience (lot 1), sur des lignes écrites à la main, et la vue que lit l'écran.
import { describe, expect, it } from "vitest";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import { calculerAudience, creerServiceAudience, inscriptionsParJour } from "@/services/audience";
import { MAINTENANT, cheval, compte, ilYA, lignesVides } from "../fixtures/lignes-app";
import { avecAudience } from "../fixtures/releve";

describe("calculerAudience", () => {
  it("compte les utilisateurs, avec ou sans cheval", () => {
    const lignes = { ...lignesVides(), comptes: [compte("u1"), compte("u2"), compte("u3")] };
    expect(calculerAudience(lignes, MAINTENANT).utilisateurs).toBe(3);
  });

  it("compte les chevaux", () => {
    const lignes = {
      ...lignesVides(),
      comptes: [compte("u1"), compte("u2")],
      chevaux: [
        cheval("c1", "u1"),
        cheval("c2", "u1"),
        cheval("c3", "u2"),
      ],
    };
    expect(calculerAudience(lignes, MAINTENANT).chevaux).toBe(3);
  });

  describe("les utilisateurs actifs (approché)", () => {
    it("sont ceux qui ont évalué, répondu au conseil ou changé une couverture sur les 30 jours", () => {
      const lignes = {
        ...lignesVides(),
        comptes: [compte("u1"), compte("u2"), compte("u3"), compte("u4")],
        evaluations: [{ id: "e1", userId: "u1", confort: "adapte" as const, reponduLe: ilYA(2) }],
        ecarts: [{ id: "x1", userId: "u2", motif: "trop_chaud" as const, reponduLe: ilYA(29) }],
        changementsPorte: [{ id: "p1", userId: "u3", origine: "choix" as const, porteLe: ilYA(10) }],
      };
      expect(calculerAudience(lignes, MAINTENANT).utilisateursActifs).toBe(3);
    });

    it("ne comptent qu'une fois un utilisateur qui a plusieurs signes d'usage", () => {
      const lignes = {
        ...lignesVides(),
        comptes: [compte("u1")],
        evaluations: [{ id: "e1", userId: "u1", confort: "adapte" as const, reponduLe: ilYA(2) }],
        changementsPorte: [{ id: "p1", userId: "u1", origine: "choix" as const, porteLe: ilYA(3) }],
      };
      expect(calculerAudience(lignes, MAINTENANT).utilisateursActifs).toBe(1);
    });

    it("ignorent les signes de plus de 30 jours et le retrait d'une couverture du stock", () => {
      const lignes = {
        ...lignesVides(),
        comptes: [compte("u1"), compte("u2")],
        evaluations: [{ id: "e1", userId: "u1", confort: "adapte" as const, reponduLe: ilYA(31) }],
        changementsPorte: [{ id: "p1", userId: "u2", origine: "retrait_du_stock" as const, porteLe: ilYA(1) }],
      };
      expect(calculerAudience(lignes, MAINTENANT).utilisateursActifs).toBe(0);
    });
  });

  it("compte une fois l'utilisateur qui a au moins un jeton de notification actif", () => {
    const lignes = {
      ...lignesVides(),
      comptes: [compte("u1"), compte("u2"), compte("u3")],
      jetons: [
        { userId: "u1", actives: true },
        { userId: "u1", actives: true },
        { userId: "u2", actives: false },
      ],
    };
    expect(calculerAudience(lignes, MAINTENANT).utilisateursNotifsActives).toBe(1);
  });

  it("compte les notifications réellement envoyées sur 30 jours, une par groupe", () => {
    const envoi = (id: string, groupe: string, reel: boolean, jours: number) => ({
      id,
      userId: "u1",
      groupe,
      reel,
      passeLe: ilYA(jours),
    });
    const lignes = {
      ...lignesVides(),
      comptes: [compte("u1")],
      envois: [
        envoi("n1", "g1", true, 1),
        envoi("n2", "g1", true, 1), // la même notification, sur un second téléphone
        envoi("n3", "g2", true, 20),
        envoi("n4", "g3", false, 2), // un essai, pas un envoi réel
        envoi("n5", "g4", true, 40), // hors des 30 jours
      ],
    };
    expect(calculerAudience(lignes, MAINTENANT).notificationsEnvoyees).toBe(2);
  });
});

describe("la vue de l'audience pour l'écran", () => {
  it("dit qu'aucun relevé n'a été fait sur une base vide", async () => {
    expect(await creerServiceAudience(creerDepotEnMemoire()).lire()).toBeNull();
  });

  it("rend le dernier relevé, ses chiffres et ses rapports", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer("2026-12-14T06:00:00", avecAudience({
      utilisateurs: 1,
      utilisateursActifs: 1,
      chevaux: 1,
      utilisateursNotifsActives: 1,
      notificationsEnvoyees: 1,
    }));
    await depot.enregistrer(MAINTENANT, avecAudience({
      utilisateurs: 250,
      utilisateursActifs: 131,
      chevaux: 400,
      utilisateursNotifsActives: 180,
      notificationsEnvoyees: 612,
    }));
    expect(await creerServiceAudience(depot).lire()).toEqual({
      faitLe: MAINTENANT,
      utilisateurs: { valeur: 250, approche: false },
      utilisateursActifs: { valeur: 131, approche: true },
      chevaux: { valeur: 400, approche: false },
      chevauxParUtilisateur: 1.6,
      notificationsActivees: { valeur: 180, part: 0.72, approche: false },
      notificationsEnvoyeesParUtilisateur: 3.4,
    });
  });

  it("ne divise pas par zéro", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer(MAINTENANT, avecAudience({
      utilisateurs: 0,
      utilisateursActifs: 0,
      chevaux: 0,
      utilisateursNotifsActives: 0,
      notificationsEnvoyees: 0,
    }));
    const vue = await creerServiceAudience(depot).lire();
    expect(vue?.chevauxParUtilisateur).toBe(0);
    expect(vue?.notificationsActivees.part).toBe(0);
    expect(vue?.notificationsEnvoyeesParUtilisateur).toBe(0);
  });
});

describe("les comptes créés par jour (lot 11)", () => {
  it("compte les comptes créés chaque jour de Paris, sur les 90 jours qui finissent le jour du relevé, jours sans compte compris", () => {
    const comptes = [
      { id: "u1", creeLe: "2026-12-14T23:30:00Z" }, // le 15 déc. à Paris
      { id: "u2", creeLe: "2026-12-15T04:00:00Z" },
      { id: "u3", creeLe: "2026-12-01T10:00:00Z" },
      { id: "u4", creeLe: "2026-09-16T10:00:00Z" }, // 90 jours avant le relevé : hors de la fenêtre
      { id: "u5", creeLe: "2026-09-17T10:00:00Z" },
    ];
    const jours = inscriptionsParJour(comptes, MAINTENANT);
    expect(jours).toHaveLength(90);
    expect(jours[0]).toEqual({ jour: "2026-09-17", nombre: 1 });
    expect(jours.at(-1)).toEqual({ jour: "2026-12-15", nombre: 2 });
    expect(jours.find((j) => j.jour === "2026-12-01")?.nombre).toBe(1);
    expect(jours.find((j) => j.jour === "2026-12-02")?.nombre).toBe(0);
    expect(jours.reduce((s, j) => s + j.nombre, 0)).toBe(4);
  });
});
