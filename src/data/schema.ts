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
  // 5 · lot 5 : l'état de chaque source à chaque relevé, et la santé technique. Les erreurs et les réceptions de la
  // météo sont recopiées par jour, en comptes, pour survivre à leur effacement dans l'app ; les tâches planifiées sont
  // résumées sur 30 jours. Aucune ligne ne désigne un utilisateur.
  [
    `CREATE TABLE etats_sources (
       releve_id INTEGER NOT NULL REFERENCES releves (id),
       source    TEXT    NOT NULL,
       etat      TEXT    NOT NULL,
       message   TEXT,
       PRIMARY KEY (releve_id, source)
     )`,
    // Un relevé d'avant le lot 5 qui porte une audience a lu la base de l'app.
    `INSERT INTO etats_sources (releve_id, source, etat, message) SELECT releve_id, 'app', 'relevee', NULL FROM audience`,
    `CREATE TABLE sante (
       releve_id                  INTEGER PRIMARY KEY REFERENCES releves (id),
       taille_base                INTEGER NOT NULL,
       dernier_echec_meteo_le     TEXT,
       dernier_echec_meteo_statut TEXT
     )`,
    `CREATE TABLE erreurs_par_jour (
       releve_id  INTEGER NOT NULL REFERENCES releves (id),
       jour       TEXT    NOT NULL,
       version    TEXT    NOT NULL,
       plateforme TEXT    NOT NULL,
       origine    TEXT    NOT NULL,
       nombre     INTEGER NOT NULL,
       PRIMARY KEY (releve_id, jour, version, plateforme, origine)
     )`,
    `CREATE TABLE receptions_par_jour (
       releve_id INTEGER NOT NULL REFERENCES releves (id),
       jour      TEXT    NOT NULL,
       statut    TEXT    NOT NULL,
       nombre    INTEGER NOT NULL,
       PRIMARY KEY (releve_id, jour, statut)
     )`,
    `CREATE TABLE taches (
       releve_id              INTEGER NOT NULL REFERENCES releves (id),
       nom                    TEXT    NOT NULL,
       planification          TEXT    NOT NULL,
       appelle_une_fonction   INTEGER NOT NULL,
       passages               INTEGER NOT NULL,
       echecs                 INTEGER NOT NULL,
       dernier_passage        TEXT,
       dernier_passage_echoue INTEGER NOT NULL,
       dernier_echec          TEXT,
       PRIMARY KEY (releve_id, nom)
     )`,
  ],
  // 6 · lot 11 : les comptes créés par jour, sur les 90 jours qui finissent le jour du relevé. Un nombre par jour,
  // jours sans compte compris, jamais un compte ni sa date de création exacte.
  [
    `CREATE TABLE inscriptions_par_jour (
       releve_id INTEGER NOT NULL REFERENCES releves (id),
       jour      TEXT    NOT NULL,
       nombre    INTEGER NOT NULL,
       PRIMARY KEY (releve_id, jour)
     )`,
  ],
  // 7 · lot 7 : les jours publiés par les stores, recopiés à chaque relevé (le store corrige ses derniers jours et
  // efface ses rapports au bout de 35 jours), et leurs plantages par version. Des comptes par jour, jamais un
  // utilisateur ; un jour non publié n'a pas de ligne.
  [
    `CREATE TABLE stores_par_jour (
       releve_id                    INTEGER NOT NULL REFERENCES releves (id),
       store                        TEXT    NOT NULL,
       jour                         TEXT    NOT NULL,
       vues_fiche                   INTEGER NOT NULL,
       telechargements              INTEGER NOT NULL,
       telechargements_depuis_fiche INTEGER NOT NULL,
       PRIMARY KEY (releve_id, store, jour)
     )`,
    `CREATE TABLE plantages_par_jour (
       releve_id INTEGER NOT NULL REFERENCES releves (id),
       store     TEXT    NOT NULL,
       jour      TEXT    NOT NULL,
       version   TEXT    NOT NULL,
       plantages INTEGER NOT NULL,
       PRIMARY KEY (releve_id, store, jour, version)
     )`,
  ],
  // 8 · lot 9 : le reçu de la sauvegarde lu à chaque relevé, le moment du reçu et celui du fichier écrit sur le NAS
  // (vide quand le tirage n'a rien écrit). Elle suit la 7, celle du lot 7 : le numéro est la position dans MIGRATIONS.
  [
    `CREATE TABLE sauvegarde (
       releve_id  INTEGER PRIMARY KEY REFERENCES releves (id),
       recu_le    TEXT    NOT NULL,
       fichier_le TEXT
     )`,
  ],
  // 9 · lot 8 : les blocages (ANR) d'Android vitals, à côté de ses plantages ; vides pour l'App Store, qui n'en publie
  // pas. Elle suit la 8, celle du lot 9.
  ["ALTER TABLE plantages_par_jour ADD COLUMN blocages INTEGER"],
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
