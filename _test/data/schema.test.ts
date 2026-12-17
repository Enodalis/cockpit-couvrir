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

  it("créent les tables de la santé technique et de l'état des sources : des comptes, aucune ligne d'utilisateur", async () => {
    const base = baseNeuve();
    await appliquerMigrations(base);
    const colonnes = async (table: string) =>
      (await base.execute(`SELECT name FROM pragma_table_info('${table}')`)).rows.map((r) => r.name);
    expect(await colonnes("etats_sources")).toEqual(["releve_id", "source", "etat", "message"]);
    expect(await colonnes("sante")).toEqual([
      "releve_id",
      "taille_base",
      "dernier_echec_meteo_le",
      "dernier_echec_meteo_statut",
    ]);
    expect(await colonnes("erreurs_par_jour")).toEqual(["releve_id", "jour", "version", "plateforme", "origine", "nombre"]);
    expect(await colonnes("receptions_par_jour")).toEqual(["releve_id", "jour", "statut", "nombre"]);
    expect(await colonnes("taches")).toEqual([
      "releve_id",
      "nom",
      "planification",
      "appelle_une_fonction",
      "passages",
      "echecs",
      "dernier_passage",
      "dernier_passage_echoue",
      "dernier_echec",
    ]);
  });

  it("créent la table des comptes créés par jour (lot 11) : un nombre par jour, jamais un compte", async () => {
    const base = baseNeuve();
    await appliquerMigrations(base);
    const colonnes = await base.execute("SELECT name FROM pragma_table_info('inscriptions_par_jour')");
    expect(colonnes.rows.map((r) => r.name)).toEqual(["releve_id", "jour", "nombre"]);
    expect(MIGRATIONS[5].join("\n")).toContain("CREATE TABLE inscriptions_par_jour");
  });

  it("créent les tables des stores (lot 7, migration 7) : des comptes par jour publié, jamais un utilisateur", async () => {
    const base = baseNeuve();
    await appliquerMigrations(base);
    const colonnes = async (table: string) =>
      (await base.execute(`SELECT name FROM pragma_table_info('${table}')`)).rows.map((r) => r.name);
    expect(await colonnes("stores_par_jour")).toEqual([
      "releve_id",
      "store",
      "jour",
      "vues_fiche",
      "telechargements",
      "telechargements_depuis_fiche",
    ]);
    expect((await colonnes("plantages_par_jour")).slice(0, 5)).toEqual(["releve_id", "store", "jour", "version", "plantages"]);
    expect(MIGRATIONS[6].join("\n")).toContain("CREATE TABLE stores_par_jour");
  });

  it("créent la table du reçu de la sauvegarde (lot 9, migration 8) : deux moments par relevé, rien qui désigne un utilisateur", async () => {
    const base = baseNeuve();
    await appliquerMigrations(base);
    const colonnes = await base.execute("SELECT name FROM pragma_table_info('sauvegarde')");
    expect(colonnes.rows.map((r) => r.name)).toEqual(["releve_id", "recu_le", "fichier_le"]);
    // La 8ᵉ migration, après la 7 du lot 7 : le numéro d'une migration est sa position dans MIGRATIONS.
    expect(MIGRATIONS[7].join("\n")).toContain("CREATE TABLE sauvegarde");
  });

  it("ajoutent les blocages (ANR) aux plantages (lot 8, migration 9) : vides pour l'App Store, qui n'en publie pas", async () => {
    const base = baseNeuve();
    await appliquerMigrations(base);
    const colonnes = (await base.execute("SELECT name, type, \"notnull\" FROM pragma_table_info('plantages_par_jour')")).rows;
    expect(colonnes.map((c) => c.name)).toEqual(["releve_id", "store", "jour", "version", "plantages", "blocages"]);
    expect(colonnes.at(-1)).toMatchObject({ type: "INTEGER", notnull: 0 });
    // La 9ᵉ migration, après la 8 du lot 9 : le numéro d'une migration est sa position dans MIGRATIONS.
    expect(MIGRATIONS[8]).toEqual(["ALTER TABLE plantages_par_jour ADD COLUMN blocages INTEGER"]);
  });

  it("notent la base de l'app relevée pour chaque relevé fait avant la migration 5", async () => {
    const base = baseNeuve();
    await base.batch(["CREATE TABLE schema_version (version INTEGER NOT NULL)", "INSERT INTO schema_version VALUES (0)"]);
    for (let version = 0; version < 4; version++) {
      await base.batch([...MIGRATIONS[version], { sql: "UPDATE schema_version SET version = ?", args: [version + 1] }]);
    }
    await base.batch([
      "INSERT INTO releves (fait_le) VALUES ('2026-12-14T06:00:00')",
      "INSERT INTO audience VALUES (1, 248, 131, 391, 179, 612)",
    ]);
    await appliquerMigrations(base);
    const etats = await base.execute("SELECT releve_id, source, etat, message FROM etats_sources");
    expect(etats.rows.map((r) => ({ ...r }))).toEqual([{ releve_id: 1, source: "app", etat: "relevee", message: null }]);
  });
});
