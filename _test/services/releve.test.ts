// Couche service : l'orchestration du relevé. Il lit la source de l'app, calcule l'audience et écrit un relevé daté.
import { describe, expect, it } from "vitest";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import type { SourceApp } from "@/data/sources/app";
import { creerServiceReleve } from "@/services/releve";
import { MAINTENANT, compte, lignesVides } from "../fixtures/lignes-app";

const sourceFactice: SourceApp = {
  nom: "app",
  lire: async () => ({
    ...lignesVides(),
    comptes: [compte("u1"), compte("u2")],
    chevaux: [{ id: "c1", userId: "u1" }],
  }),
};

describe("le relevé", () => {
  it("écrit un relevé daté avec l'audience calculée", async () => {
    const depot = creerDepotEnMemoire();
    await creerServiceReleve({ depot, sourceApp: sourceFactice, maintenant: () => MAINTENANT }).relever();
    expect(await depot.dernier()).toMatchObject({
      releve: { faitLe: MAINTENANT },
      audience: { utilisateurs: 2, chevaux: 1, utilisateursActifs: 0 },
    });
  });

  it("répond avec la date du relevé et l'état de chaque source", async () => {
    const service = creerServiceReleve({
      depot: creerDepotEnMemoire(),
      sourceApp: sourceFactice,
      maintenant: () => MAINTENANT,
    });
    expect(await service.relever()).toEqual({
      faitLe: MAINTENANT,
      sources: [{ nom: "app", etat: "relevée" }],
    });
  });
});
