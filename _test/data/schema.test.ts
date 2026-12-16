// Couche données : les migrations de la base du cockpit, communes à SQLite (VPS) et à Turso (démonstration).
import { createClient } from "@libsql/client";
import { describe, expect, it } from "vitest";
import { MIGRATIONS, appliquerMigrations, versionDuSchema } from "@/data/schema";

const baseNeuve = () => createClient({ url: ":memory:" });

describe("les migrations de la base du cockpit", () => {
  it("amènent une base neuve à la dernière version", async () => {
    const base = baseNeuve();
    expect(await versionDuSchema(base)).toBe(0);
    await appliquerMigrations(base);
    expect(await versionDuSchema(base)).toBe(MIGRATIONS.length);
  });

  it("ne refont rien sur une base déjà à jour", async () => {
    const base = baseNeuve();
    await appliquerMigrations(base);
    await appliquerMigrations(base);
    expect(await versionDuSchema(base)).toBe(MIGRATIONS.length);
  });

  it("créent la table des relevés", async () => {
    const base = baseNeuve();
    await appliquerMigrations(base);
    const colonnes = await base.execute("SELECT name FROM pragma_table_info('releves')");
    expect(colonnes.rows.map((r) => r.name)).toEqual(["id", "fait_le"]);
  });

  it("créent la table de l'audience, rattachée à son relevé, sans colonne qui désigne un utilisateur", async () => {
    const base = baseNeuve();
    await appliquerMigrations(base);
    const colonnes = await base.execute("SELECT name FROM pragma_table_info('audience')");
    expect(colonnes.rows.map((r) => r.name)).toEqual([
      "releve_id",
      "utilisateurs",
      "utilisateurs_actifs",
      "chevaux",
      "utilisateurs_notifs_actives",
      "notifications_envoyees",
    ]);
  });
});
