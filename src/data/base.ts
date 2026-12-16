// Couche données : l'ouverture de la base du cockpit. Un seul client libsql pour les deux versions : un fichier
// SQLite sur le VPS (par défaut data/cockpit.db), une base Turso pour la démonstration. Passer de l'une à l'autre ne
// change que COCKPIT_DB_URL (et TURSO_AUTH_TOKEN). Seul point d'entrée de container.ts dans la couche données.

import { mkdirSync } from "node:fs";
import { createClient } from "@libsql/client";
import { type DepotReleves, creerDepotLibsql } from "./depot-releves";
import { appliquerMigrations } from "./schema";

const URL_PAR_DEFAUT = "file:data/cockpit.db";

export type Base = { releves: DepotReleves; fermer(): void };

/** Ouvre la base de l'environnement et la met à jour (migrations). */
export async function ouvrirBase(env: Record<string, string | undefined> = process.env): Promise<Base> {
  const url = env.COCKPIT_DB_URL || URL_PAR_DEFAUT;
  if (url === URL_PAR_DEFAUT) mkdirSync("data", { recursive: true });
  const client = createClient({ url, authToken: env.TURSO_AUTH_TOKEN || undefined });
  await appliquerMigrations(client);
  return { releves: creerDepotLibsql(client), fermer: () => client.close() };
}
