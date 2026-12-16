// Couche données : le dépôt des relevés et de leur audience. La vraie implémentation (libsql) et celle en mémoire
// des tests tiennent le même contrat.
import { createClient } from "@libsql/client";
import { describe, expect, it } from "vitest";
import {
  type AudienceEnregistree,
  type DepotReleves,
  creerDepotEnMemoire,
  creerDepotLibsql,
} from "@/data/depot-releves";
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

const audience = (utilisateurs: number): AudienceEnregistree => ({
  utilisateurs,
  utilisateursActifs: 3,
  chevaux: 7,
  utilisateursNotifsActives: 4,
  notificationsEnvoyees: 12,
});

describe.each(implementations)("le dépôt des relevés (%s)", (_, creer) => {
  it("est vide au départ", async () => {
    const depot = await creer();
    expect(await depot.dernier()).toBeNull();
  });

  it("rend le dernier relevé enregistré, avec son audience", async () => {
    const depot = await creer();
    await depot.enregistrer("2026-12-14T06:00:00", audience(5));
    await depot.enregistrer("2026-12-15T06:00:00", audience(6));
    expect(await depot.dernier()).toMatchObject({
      releve: { faitLe: "2026-12-15T06:00:00" },
      audience: audience(6),
    });
  });
});
