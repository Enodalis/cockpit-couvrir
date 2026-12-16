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
};

export type ControleDuRole = { essayer(): Promise<IssueDEssai[]> };

/** Les essais, dans l'ordre. Une écriture qui ne touche aucune ligne suffit : les droits se vérifient avant. */
export const ESSAIS_DU_ROLE: { essai: string; attendu: "refusée" | "acceptée"; sql: string }[] = [
  {
    essai: "Écriture dans cockpit.users",
    attendu: "refusée",
    sql: "insert into cockpit.users (id, created_at) select id, created_at from cockpit.users where false",
  },
  { essai: "Écriture dans public.chevaux", attendu: "refusée", sql: "update public.chevaux set id = id where false" },
  { essai: "Lecture de auth.users.email", attendu: "refusée", sql: "select email from auth.users limit 0" },
  { essai: "Lecture de public.chevaux", attendu: "refusée", sql: "select id from public.chevaux limit 0" },
  { essai: "Lecture de cockpit.users", attendu: "acceptée", sql: "select count(*) as n from cockpit.users" },
];

/** Ce que l'essai lève pour annuler sa transaction quand la base l'a accepté. */
const ANNULER = Symbol("annuler l'essai");

/** Le code SQLSTATE d'une erreur de la base, ou rien. */
const codeDe = (erreur: unknown) =>
  typeof erreur === "object" && erreur !== null && "code" in erreur ? String(erreur.code) : null;

export function creerControleDuRole(connexion: () => Connexion): ControleDuRole {
  return {
    async essayer() {
      const c = connexion();
      const issues: IssueDEssai[] = [];
      try {
        for (const { essai, attendu, sql } of ESSAIS_DU_ROLE) {
          try {
            await c.transaction("ecriture", async (requeteur) => {
              await requeteur(sql);
              throw ANNULER;
            });
          } catch (erreur) {
            issues.push(
              erreur === ANNULER
                ? { essai, attendu, issue: "acceptée", code: null }
                : { essai, attendu, issue: "refusée", code: codeDe(erreur) },
            );
          }
        }
      } finally {
        await c.fermer().catch(() => {});
      }
      return issues;
    },
  };
}
