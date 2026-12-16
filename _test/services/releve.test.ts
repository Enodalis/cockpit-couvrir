// Couche service : l'orchestration du relevé. Dans le socle, aucune source n'est branchée : le relevé n'a rien à
// lire et n'écrit rien (la base reste vide jusqu'au lot 1).
import { describe, expect, it } from "vitest";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import { creerServiceReleve } from "@/services/releve";

describe("le relevé sans source", () => {
  it("ne relève aucune source", async () => {
    const service = creerServiceReleve({
      depot: creerDepotEnMemoire(),
      sources: [],
      maintenant: () => "2026-12-15T06:00:00",
    });
    expect(await service.relever()).toEqual({ sources: [] });
  });

  it("n'écrit aucun relevé", async () => {
    const depot = creerDepotEnMemoire();
    const service = creerServiceReleve({ depot, sources: [], maintenant: () => "2026-12-15T06:00:00" });
    await service.relever();
    expect(await depot.dernier()).toBeNull();
  });
});
