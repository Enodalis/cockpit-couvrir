// Couche données : l'ouverture de la base du cockpit. Un seul client libsql pour les deux versions : un fichier
// SQLite sur le VPS (par défaut data/cockpit.db), une base Turso pour la démonstration. Passer de l'une à l'autre ne
// change que COCKPIT_DB_URL (et TURSO_AUTH_TOKEN). Seul point d'entrée de container.ts dans la couche données.
//
// Une adresse distante (Turso) s'ouvre avec le client web de libsql, qui ne parle qu'en HTTP ou WebSocket : il ne
// charge pas le module natif de SQLite, qu'un hébergeur comme Vercel n'a pas à embarquer. Le client natif n'est chargé
// que pour un fichier.

import { mkdirSync, renameSync, rmSync } from "node:fs";
import type { Client } from "@libsql/client";
import { type DepotReleves, creerDepotLibsql } from "./depot-releves";
import { appliquerMigrations } from "./schema";

const URL_PAR_DEFAUT = "file:data/cockpit.db";

/** Les schémas d'une adresse distante : Turso, ou un serveur libsql. */
const SCHEMAS_DISTANTS = ["libsql", "https", "http", "wss", "ws"];

export type Base = {
  releves: DepotReleves;
  /**
   * Écrit une copie cohérente de la base dans ce fichier (`VACUUM INTO`), d'abord à côté, puis à sa place : la copie
   * précédente n'est jamais à moitié écrite. Sur le VPS, après chaque relevé (lot 9), pour l'archive hebdomadaire.
   */
  copier(vers: string): Promise<void>;
  fermer(): void;
};

/** Le client qui ouvre cette adresse : le client web pour une base distante, le client natif pour un fichier. */
export function genreDeClient(url: string): "web" | "natif" {
  const schema = /^([a-z]+):\/\//.exec(url)?.[1];
  return schema && SCHEMAS_DISTANTS.includes(schema) ? "web" : "natif";
}

async function creerClient(url: string, authToken: string | undefined): Promise<Client> {
  const { createClient } =
    genreDeClient(url) === "web" ? await import("@libsql/client/web") : await import("@libsql/client");
  return createClient({ url, authToken });
}

/** Ouvre la base de l'environnement et la met à jour (migrations). */
export async function ouvrirBase(env: Record<string, string | undefined> = process.env): Promise<Base> {
  const url = env.COCKPIT_DB_URL || URL_PAR_DEFAUT;
  if (url === URL_PAR_DEFAUT) mkdirSync("data", { recursive: true });
  const client = await creerClient(url, env.TURSO_AUTH_TOKEN || undefined);
  await appliquerMigrations(client);
  return {
    releves: creerDepotLibsql(client),
    async copier(vers) {
      const provisoire = `${vers}.tmp`;
      rmSync(provisoire, { force: true });
      await client.execute({ sql: "VACUUM INTO ?", args: [provisoire] });
      renameSync(provisoire, vers);
    },
    fermer: () => client.close(),
  };
}
