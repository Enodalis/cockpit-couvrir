// Couche service : l'orchestration du relevé. Chaque source est relevée à part ; ce qu'elle rend est calculé puis
// écrit dans un relevé daté, avec l'état de chaque source.
import { describe, expect, it } from "vitest";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import type { SourceApp } from "@/data/sources/app";
import { type SourceDuReleve, creerServiceReleve, sourceDeLApp, sourceNonBranchee } from "@/services/releve";
import { MAINTENANT, cheval, compte, couverture, erreur, lignesVides } from "../fixtures/lignes-app";

const sourceFactice: SourceApp = {
  nom: "app",
  lire: async () => ({
    ...lignesVides(),
    comptes: [compte("u1"), compte("u2")],
    chevaux: [cheval("c1", "u1", { modeDeVie: "box" })],
    couvertures: [couverture("k1", "u1", { usee: true })],
    sante: { ...lignesVides().sante, erreurs: [erreur("2026-12-14T10:00:00Z")] },
  }),
};

const sourceEnPanne: SourceApp = { nom: "app", lire: async () => Promise.reject(new Error("délai dépassé")) };

describe("le relevé", () => {
  it("écrit un relevé daté avec l'audience, la monétisation et la santé calculées", async () => {
    const depot = creerDepotEnMemoire();
    await creerServiceReleve({ depot, sources: [sourceDeLApp(sourceFactice)], maintenant: () => MAINTENANT }).relever();
    expect(await depot.dernier()).toMatchObject({
      releve: { faitLe: MAINTENANT },
      audience: { utilisateurs: 2, chevaux: 1, utilisateursActifs: 0 },
      monetisation: { couvertures: 1, usees: 1, useesSansRemplacante: 1, chevauxAuPre: 0 },
    });
    // Les comptes créés par jour, sur 90 jours (lot 11) : des nombres, jamais un compte.
    expect((await depot.dernier())?.inscriptions).toHaveLength(90);
    expect((await depot.derniereSante())?.sante.erreursParJour).toEqual([
      { jour: "2026-12-14", version: "1.3.1", plateforme: "ios", origine: "requete", nombre: 1 },
    ]);
  });

  it("répond avec la date du relevé et l'état de chaque source", async () => {
    const service = creerServiceReleve({
      depot: creerDepotEnMemoire(),
      sources: [sourceDeLApp(sourceFactice), sourceNonBranchee("sauvegarde")],
      maintenant: () => MAINTENANT,
    });
    expect(await service.relever()).toEqual({
      faitLe: MAINTENANT,
      sources: [
        { nom: "app", etat: "relevée" },
        { nom: "sauvegarde", etat: "non branchée" },
      ],
    });
  });

  it("étant donné une source qui échoue, relève les autres et enregistre l'échec avec son message", async () => {
    const depot = creerDepotEnMemoire();
    let autreLue = false;
    const autre: SourceDuReleve = {
      nom: "sauvegarde",
      relever: async () => {
        autreLue = true;
        return {};
      },
    };
    const service = creerServiceReleve({ depot, sources: [sourceDeLApp(sourceEnPanne), autre], maintenant: () => MAINTENANT });
    expect(await service.relever()).toEqual({
      faitLe: MAINTENANT,
      sources: [
        { nom: "app", etat: "en échec", message: "délai dépassé" },
        { nom: "sauvegarde", etat: "relevée" },
      ],
    });
    expect(autreLue).toBe(true);
    expect(await depot.dernierReleve()).toMatchObject({ faitLe: MAINTENANT });
    expect((await depot.etats()).map(({ releve, ...e }) => ({ faitLe: releve.faitLe, ...e }))).toEqual([
      { faitLe: MAINTENANT, source: "app", etat: "en_echec", message: "délai dépassé" },
      { faitLe: MAINTENANT, source: "sauvegarde", etat: "relevee", message: null },
    ]);
  });

  it("garde les chiffres du dernier relevé réussi quand la source échoue ensuite", async () => {
    const depot = creerDepotEnMemoire();
    await creerServiceReleve({ depot, sources: [sourceDeLApp(sourceFactice)], maintenant: () => "2026-12-14T06:00:00" }).relever();
    await creerServiceReleve({ depot, sources: [sourceDeLApp(sourceEnPanne)], maintenant: () => MAINTENANT }).relever();
    expect(await depot.dernier()).toMatchObject({ releve: { faitLe: "2026-12-14T06:00:00" }, audience: { utilisateurs: 2 } });
    expect(await depot.derniereSante()).toMatchObject({ releve: { faitLe: "2026-12-14T06:00:00" } });
  });

  it("borne le message d'échec à 200 caractères", async () => {
    const depot = creerDepotEnMemoire();
    const bavarde: SourceApp = { nom: "app", lire: async () => Promise.reject(new Error("x".repeat(500))) };
    const reponse = await creerServiceReleve({ depot, sources: [sourceDeLApp(bavarde)], maintenant: () => MAINTENANT }).relever();
    expect(reponse.sources[0]).toEqual({ nom: "app", etat: "en échec", message: "x".repeat(200) });
  });
});
