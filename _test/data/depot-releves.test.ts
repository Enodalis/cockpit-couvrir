// Couche données : le dépôt des relevés. La vraie implémentation (libsql) et celle en mémoire des tests tiennent le
// même contrat.
import { createClient } from "@libsql/client";
import { describe, expect, it } from "vitest";
import { type DepotReleves, creerDepotEnMemoire, creerDepotLibsql } from "@/data/depot-releves";
import { appliquerMigrations } from "@/data/schema";

const implementations: [string, () => Promise<DepotReleves>][] = [
  [
    "libsql",
    async () => {
      const base = createClient({ url: ":memory:" });
      await appliquerMigrations(base);
      return creerDepotLibsql(base);
    },
  ],
  ["en mémoire", async () => creerDepotEnMemoire()],
];

describe.each(implementations)("le dépôt des relevés (%s)", (_, creer) => {
  it("est vide au départ", async () => {
    const depot = await creer();
    expect(await depot.dernier()).toBeNull();
  });

  it("rend le dernier relevé enregistré", async () => {
    const depot = await creer();
    await depot.enregistrer("2026-12-14T06:00:00");
    await depot.enregistrer("2026-12-15T06:00:00");
    expect(await depot.dernier()).toMatchObject({ faitLe: "2026-12-15T06:00:00" });
  });
});
