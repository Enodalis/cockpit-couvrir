// Couche données : le schéma de la base du cockpit, commun à SQLite (le VPS) et à Turso (la démonstration).

import type { Client } from "@libsql/client";

/**
 * Les migrations, dans l'ordre ; chacune est une liste d'instructions appliquées ensemble. La migration N amène la
 * base à la version N, notée dans la table schema_version. On n'en modifie jamais une déjà livrée : on en ajoute une.
 */
export const MIGRATIONS: readonly (readonly string[])[] = [
  // 1 · socle : les relevés datés, auxquels les lots rattachent leurs chiffres.
  [
    `CREATE TABLE releves (
       id      INTEGER PRIMARY KEY AUTOINCREMENT,
       fait_le TEXT    NOT NULL
     )`,
  ],
  // 2 · lot 1 : l'audience d'un relevé. Des comptes seulement, aucune colonne qui désigne un utilisateur.
  [
    `CREATE TABLE audience (
       releve_id                   INTEGER PRIMARY KEY REFERENCES releves (id),
       utilisateurs                INTEGER NOT NULL,
       utilisateurs_actifs         INTEGER NOT NULL,
       chevaux                     INTEGER NOT NULL,
       utilisateurs_notifs_actives INTEGER NOT NULL,
       notifications_envoyees      INTEGER NOT NULL
     )`,
  ],
  // 3 · lot 2 : la monétisation d'un relevé. Des comptes, et des répartitions par catégorie (sorte de manque,
  // grammage, marque) : aucune ligne qui désigne un utilisateur.
  [
    `CREATE TABLE monetisation (
       releve_id                   INTEGER PRIMARY KEY REFERENCES releves (id),
       chevaux_avec_manque_periode INTEGER NOT NULL,
       chevaux_avec_manque_actuel  INTEGER NOT NULL,
       usees_sans_remplacante      INTEGER NOT NULL,
       usees                       INTEGER NOT NULL,
       couvertures_ajoutees        INTEGER NOT NULL,
       couvertures                 INTEGER NOT NULL,
       chevaux_au_pre              INTEGER NOT NULL,
       chevaux_tondus              INTEGER NOT NULL
     )`,
    `CREATE TABLE repartitions (
       releve_id INTEGER NOT NULL REFERENCES releves (id),
       famille   TEXT    NOT NULL,
       cle       TEXT    NOT NULL,
       nombre    INTEGER NOT NULL,
       PRIMARY KEY (releve_id, famille, cle)
     )`,
  ],
  // 4 · lot 3 : les points de la carte. Un point par commune — son code, son nom, son centre et son nombre de
  // lieux —, jamais un lieu.
  [
    `CREATE TABLE points_carte (
       releve_id  INTEGER NOT NULL REFERENCES releves (id),
       code_insee TEXT    NOT NULL,
       nom        TEXT    NOT NULL,
       latitude   REAL    NOT NULL,
       longitude  REAL    NOT NULL,
       lieux      INTEGER NOT NULL,
       PRIMARY KEY (releve_id, code_insee)
     )`,
  ],
];

/** La version du schéma de la base : 0 pour une base neuve. */
export async function versionDuSchema(base: Client): Promise<number> {
  const table = await base.execute(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'schema_version'",
  );
  if (table.rows.length === 0) return 0;
  const version = await base.execute("SELECT version FROM schema_version");
  return Number(version.rows[0]?.version ?? 0);
}

/** Amène la base à la dernière version, une migration à la fois, chacune dans sa transaction. */
export async function appliquerMigrations(base: Client): Promise<void> {
  await base.batch(
    [
      "CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)",
      "INSERT INTO schema_version (version) SELECT 0 WHERE NOT EXISTS (SELECT 1 FROM schema_version)",
    ],
    "write",
  );
  for (let version = await versionDuSchema(base); version < MIGRATIONS.length; version++) {
    await base.batch(
      [...MIGRATIONS[version], { sql: "UPDATE schema_version SET version = ?", args: [version + 1] }],
      "write",
    );
  }
}
