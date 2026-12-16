// Couche données : le dépôt des relevés. Les services ne connaissent que l'interface ; seul container.ts choisit
// l'implémentation (libsql) et les tests prennent celle en mémoire.

import type { Client } from "@libsql/client";

/** Un relevé : le moment où il a été fait, au format AAAA-MM-JJTHH:MM:SS (heure locale). */
export type Releve = { id: number; faitLe: string };

export interface DepotReleves {
  /** Enregistre un relevé fait à ce moment. */
  enregistrer(faitLe: string): Promise<Releve>;
  /** Le relevé le plus récent, ou null si aucun relevé n'a été fait. */
  dernier(): Promise<Releve | null>;
}

export function creerDepotLibsql(base: Client): DepotReleves {
  return {
    async enregistrer(faitLe) {
      const resultat = await base.execute({ sql: "INSERT INTO releves (fait_le) VALUES (?)", args: [faitLe] });
      return { id: Number(resultat.lastInsertRowid), faitLe };
    },
    async dernier() {
      const resultat = await base.execute("SELECT id, fait_le FROM releves ORDER BY fait_le DESC, id DESC LIMIT 1");
      const ligne = resultat.rows[0];
      return ligne ? { id: Number(ligne.id), faitLe: String(ligne.fait_le) } : null;
    },
  };
}

export function creerDepotEnMemoire(): DepotReleves {
  const releves: Releve[] = [];
  return {
    async enregistrer(faitLe) {
      const releve = { id: releves.length + 1, faitLe };
      releves.push(releve);
      return releve;
    },
    async dernier() {
      const tries = [...releves].sort((a, b) => b.faitLe.localeCompare(a.faitLe) || b.id - a.id);
      return tries[0] ?? null;
    },
  };
}
