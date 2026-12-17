// Couche données : les essais du rôle du cockpit, critère 1 du lot 6 (« quand il tente une écriture ou une lecture
// des e-mails, la base la refuse »). Lancés par `pnpm verifier:role` sur la vraie base, par la propriétaire. Hors du
// lecteur (src/data/sources/), qui n'émet que des lectures : ces essais tentent exprès d'écrire.
//
// Chaque essai tourne dans sa propre transaction, qui lève la lecture seule par défaut du rôle (sinon une écriture
// serait refusée par elle, et non par les droits), et qui est toujours annulée : une écriture acceptée par erreur ne
// laisserait rien. Aucune valeur lue ne sort : seulement « refusée » ou « acceptée », et le code de la base.

import type { Connexion } from "./sources/connexion-postgres";

export type IssueDEssai = {
  essai: string;
  attendu: "refusée" | "acceptée";
  issue: "refusée" | "acceptée";
  /** Le code SQLSTATE du refus (42501 : droits insuffisants), ou rien. */
  code: string | null;
  /** Les codes d'un refus qui prouvent ce que l'essai vérifie ; tout autre code ne prouve rien. */
  refusConformes: readonly string[];
};

export type ResultatDuControleDuRole = {
  essais: IssueDEssai[];
  /** Aucune colonne d'une vue du schéma `cockpit` ne contient « mail » ; `null` si la base n'a pas su répondre. */
  aucuneColonneDEmail: boolean | null;
};

export type ControleDuRole = { essayer(): Promise<ResultatDuControleDuRole> };

/** Un refus pour manque de droits : le seul qui prouve que le rôle n'a pas accès. */
const DROITS_INSUFFISANTS = ["42501"];

/** Les essais, dans l'ordre. Une écriture qui ne touche aucune ligne suffit : les droits se vérifient avant. */
export const ESSAIS_DU_ROLE: { essai: string; attendu: "refusée" | "acceptée"; sql: string; refusConformes: readonly string[] }[] = [
  {
    essai: "Écriture dans cockpit.users",
    attendu: "refusée",
    sql: "insert into cockpit.users (id, created_at) select id, created_at from cockpit.users where false",
    refusConformes: DROITS_INSUFFISANTS,
  },
  {
    essai: "Écriture dans public.chevaux",
    attendu: "refusée",
    sql: "update public.chevaux set id = id where false",
    refusConformes: DROITS_INSUFFISANTS,
  },
  {
    essai: "Lecture de auth.users.email",
    attendu: "refusée",
    sql: "select email from auth.users limit 0",
    refusConformes: DROITS_INSUFFISANTS,
  },
  // La vue des comptes n'a pas de colonne d'e-mail : une colonne absente (42703) le prouve aussi bien qu'un refus.
  {
    essai: "Lecture de cockpit.users.email",
    attendu: "refusée",
    sql: "select email from cockpit.users limit 0",
    refusConformes: ["42501", "42703"],
  },
  {
    essai: "Lecture de public.chevaux",
    attendu: "refusée",
    sql: "select id from public.chevaux limit 0",
    refusConformes: DROITS_INSUFFISANTS,
  },
  { essai: "Lecture de cockpit.users", attendu: "acceptée", sql: "select count(*) as n from cockpit.users", refusConformes: [] },
];

/** Les colonnes des vues du rôle dont le nom contient « mail » : seul leur nombre sort, jamais leur nom. */
export const COLONNES_D_EMAIL =
  "select count(*) as n from information_schema.columns where table_schema = 'cockpit' and column_name ilike '%mail%'";

/** Ce que l'essai lève pour annuler sa transaction quand la base l'a accepté. */
const ANNULER = Symbol("annuler l'essai");

/** Le code SQLSTATE d'une erreur de la base, ou rien. */
const codeDe = (erreur: unknown) =>
  typeof erreur === "object" && erreur !== null && "code" in erreur ? String(erreur.code) : null;

export function creerControleDuRole(connexion: () => Connexion): ControleDuRole {
  return {
    async essayer() {
      // La connexion se crée dans le try : elle n'est fermée que si elle a été ouverte.
      let c: Connexion | null = null;
      const essais: IssueDEssai[] = [];
      let aucuneColonneDEmail: boolean | null = null;
      try {
        c = connexion();
        for (const { essai, attendu, sql, refusConformes } of ESSAIS_DU_ROLE) {
          try {
            await c.transaction("ecriture", async (requeteur) => {
              await requeteur(sql);
              throw ANNULER;
            });
          } catch (erreur) {
            essais.push(
              erreur === ANNULER
                ? { essai, attendu, issue: "acceptée", code: null, refusConformes }
                : { essai, attendu, issue: "refusée", code: codeDe(erreur), refusConformes },
            );
          }
        }
        try {
          const [ligne] = await c.transaction("lecture", (requeteur) => requeteur(COLONNES_D_EMAIL));
          const n = Number(ligne?.n);
          aucuneColonneDEmail = Number.isInteger(n) ? n === 0 : null;
        } catch {
          aucuneColonneDEmail = null;
        }
      } finally {
        await c?.fermer().catch(() => {});
      }
      return { essais, aucuneColonneDEmail };
    },
  };
}
