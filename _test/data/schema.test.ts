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

  it("créent les tables de la monétisation : des comptes et des répartitions par catégorie", async () => {
    const base = baseNeuve();
    await appliquerMigrations(base);
    const colonnes = async (table: string) =>
      (await base.execute(`SELECT name FROM pragma_table_info('${table}')`)).rows.map((r) => r.name);
    expect(await colonnes("monetisation")).toEqual([
      "releve_id",
      "chevaux_avec_manque_periode",
      "chevaux_avec_manque_actuel",
      "usees_sans_remplacante",
      "usees",
      "couvertures_ajoutees",
      "couvertures",
      "chevaux_au_pre",
      "chevaux_tondus",
    ]);
    expect(await colonnes("repartitions")).toEqual(["releve_id", "famille", "cle", "nombre"]);
  });

  it("créent la table des points de la carte : une commune, son centre et son nombre de lieux", async () => {
    const base = baseNeuve();
    await appliquerMigrations(base);
    const colonnes = await base.execute("SELECT name FROM pragma_table_info('points_carte')");
    expect(colonnes.rows.map((r) => r.name)).toEqual([
      "releve_id",
      "code_insee",
      "nom",
      "latitude",
      "longitude",
      "lieux",
    ]);
  });
});
