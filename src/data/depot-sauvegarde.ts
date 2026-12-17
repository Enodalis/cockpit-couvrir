// Couche données : l'écriture et la lecture, en SQL, du reçu de la sauvegarde lu à chaque relevé (lot 9). Le dépôt des
// relevés (depot-releves.ts) les appelle dans sa transaction et ses lectures.

import type { Client, InStatement } from "@libsql/client";

/**
 * Le reçu de la sauvegarde tel qu'un relevé l'a lu : le moment du reçu et celui du fichier écrit sur le NAS, à l'heure
 * de Paris (AAAA-MM-JJTHH:MM:SS) ; `fichierLe` est vide quand le tirage n'a rien écrit. Rien qui désigne un utilisateur.
 */
export type SauvegardeEnregistree = { recuLe: string; fichierLe: string | null };

/** L'instruction qui écrit le reçu du relevé `id` (une sous-requête SQL). */
export function instructionsDeSauvegarde(id: string, s: SauvegardeEnregistree): InStatement[] {
  return [
    {
      sql: `INSERT INTO sauvegarde (releve_id, recu_le, fichier_le) VALUES (${id}, ?, ?)`,
      args: [s.recuLe, s.fichierLe],
    },
  ];
}

/** Le reçu lu à chaque relevé qui l'a lu, dans l'ordre des relevés. */
export async function lireSauvegardes(base: Client) {
  const resultat = await base.execute(
    `SELECT s.releve_id, r.fait_le, s.recu_le, s.fichier_le
     FROM sauvegarde s JOIN releves r ON r.id = s.releve_id
     ORDER BY r.fait_le, r.id`,
  );
  return resultat.rows.map((l) => ({
    releve: { id: Number(l.releve_id), faitLe: String(l.fait_le) },
    recuLe: String(l.recu_le),
    fichierLe: l.fichier_le === null ? null : String(l.fichier_le),
  }));
}
