// Couche données : le dépôt des relevés et de leur audience. Les services ne connaissent que l'interface ; seul
// container.ts choisit l'implémentation (libsql) et les tests prennent celle en mémoire.

import type { Client } from "@libsql/client";

/** Un relevé : le moment où il a été fait, au format AAAA-MM-JJTHH:MM:SS (heure locale). */
export type Releve = { id: number; faitLe: string };

/** L'audience d'un relevé : des comptes agrégés, rien qui désigne un utilisateur. */
export type AudienceEnregistree = {
  utilisateurs: number;
  utilisateursActifs: number;
  chevaux: number;
  utilisateursNotifsActives: number;
  /** Notifications réellement envoyées sur les 30 jours avant le relevé. */
  notificationsEnvoyees: number;
};

export type ReleveAvecAudience = { releve: Releve; audience: AudienceEnregistree };

export interface DepotReleves {
  /** Enregistre un relevé fait à ce moment, avec son audience. */
  enregistrer(faitLe: string, audience: AudienceEnregistree): Promise<Releve>;
  /** Le relevé le plus récent et son audience, ou null si aucun relevé n'a été fait. */
  dernier(): Promise<ReleveAvecAudience | null>;
}

export function creerDepotLibsql(base: Client): DepotReleves {
  return {
    async enregistrer(faitLe, audience) {
      const [releve] = await base.batch(
        [
          { sql: "INSERT INTO releves (fait_le) VALUES (?)", args: [faitLe] },
          {
            sql: `INSERT INTO audience (releve_id, utilisateurs, utilisateurs_actifs, chevaux,
                    utilisateurs_notifs_actives, notifications_envoyees)
                  VALUES (last_insert_rowid(), ?, ?, ?, ?, ?)`,
            args: [
              audience.utilisateurs,
              audience.utilisateursActifs,
              audience.chevaux,
              audience.utilisateursNotifsActives,
              audience.notificationsEnvoyees,
            ],
          },
        ],
        "write",
      );
      return { id: Number(releve.lastInsertRowid), faitLe };
    },
    async dernier() {
      const resultat = await base.execute(
        `SELECT r.id, r.fait_le, a.utilisateurs, a.utilisateurs_actifs, a.chevaux, a.utilisateurs_notifs_actives,
                a.notifications_envoyees
         FROM releves r JOIN audience a ON a.releve_id = r.id
         ORDER BY r.fait_le DESC, r.id DESC LIMIT 1`,
      );
      const ligne = resultat.rows[0];
      if (!ligne) return null;
      return {
        releve: { id: Number(ligne.id), faitLe: String(ligne.fait_le) },
        audience: {
          utilisateurs: Number(ligne.utilisateurs),
          utilisateursActifs: Number(ligne.utilisateurs_actifs),
          chevaux: Number(ligne.chevaux),
          utilisateursNotifsActives: Number(ligne.utilisateurs_notifs_actives),
          notificationsEnvoyees: Number(ligne.notifications_envoyees),
        },
      };
    },
  };
}

export function creerDepotEnMemoire(): DepotReleves {
  const releves: ReleveAvecAudience[] = [];
  return {
    async enregistrer(faitLe, audience) {
      const releve = { id: releves.length + 1, faitLe };
      releves.push({ releve, audience: { ...audience } });
      return releve;
    },
    async dernier() {
      const tries = [...releves].sort(
        (a, b) => b.releve.faitLe.localeCompare(a.releve.faitLe) || b.releve.id - a.releve.id,
      );
      return tries[0] ?? null;
    },
  };
}
