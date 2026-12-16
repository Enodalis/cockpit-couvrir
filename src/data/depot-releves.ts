// Couche données : le dépôt des relevés, de leur audience et de leur monétisation. Les services ne connaissent que
// l'interface ; seul container.ts choisit l'implémentation (libsql) et les tests prennent celle en mémoire.

import type { Client, InStatement } from "@libsql/client";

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

export type SorteDeManque = "grammage" | "liner" | "impermeable" | "couvre_cou";

/** La monétisation d'un relevé : des comptes et des répartitions par catégorie, rien qui désigne un utilisateur. */
export type MonetisationEnregistree = {
  chevauxAvecManquePeriode: number;
  chevauxAvecManqueActuel: number;
  useesSansRemplacante: number;
  usees: number;
  couverturesAjoutees: number;
  couvertures: number;
  chevauxAuPre: number;
  chevauxTondus: number;
  manquesParSorte: Record<SorteDeManque, number>;
  /** Par grammage croissant. */
  manqueParGrammage: { grammage: number; chevaux: number }[];
  /** La polaire d'abord, puis par grammage croissant. */
  grammagesPossedes: { grammage: number | "polaire"; couvertures: number }[];
  /** Du plus au moins possédé ; `null` : marque non renseignée. */
  marques: { marque: string | null; couvertures: number }[];
};

export type ContenuDuReleve = { audience: AudienceEnregistree; monetisation: MonetisationEnregistree };

/** Le dernier relevé. `monetisation` est vide pour un relevé fait avant le lot 2. */
export type ReleveLu = { releve: Releve; audience: AudienceEnregistree; monetisation: MonetisationEnregistree | null };

export interface DepotReleves {
  /** Enregistre un relevé fait à ce moment, avec ce qu'il a calculé. */
  enregistrer(faitLe: string, contenu: ContenuDuReleve): Promise<Releve>;
  /** Le relevé le plus récent, ou null si aucun relevé n'a été fait. */
  dernier(): Promise<ReleveLu | null>;
}

const NON_RENSEIGNEE = "non_renseignee";

export function creerDepotLibsql(base: Client): DepotReleves {
  return {
    async enregistrer(faitLe, { audience, monetisation: m }) {
      // Une seule transaction : un relevé n'existe jamais sans ce qu'il a calculé. Dans la transaction, le relevé
      // qui vient d'être inséré est le plus récent.
      const ID = "(SELECT MAX(id) FROM releves)";
      const repartition = (famille: string, cle: string, nombre: number): InStatement => ({
        sql: `INSERT INTO repartitions (releve_id, famille, cle, nombre) VALUES (${ID}, ?, ?, ?)`,
        args: [famille, cle, nombre],
      });
      const [releve] = await base.batch(
        [
          { sql: "INSERT INTO releves (fait_le) VALUES (?)", args: [faitLe] },
          {
            sql: `INSERT INTO audience (releve_id, utilisateurs, utilisateurs_actifs, chevaux,
                    utilisateurs_notifs_actives, notifications_envoyees) VALUES (${ID}, ?, ?, ?, ?, ?)`,
            args: [
              audience.utilisateurs,
              audience.utilisateursActifs,
              audience.chevaux,
              audience.utilisateursNotifsActives,
              audience.notificationsEnvoyees,
            ],
          },
          {
            sql: `INSERT INTO monetisation (releve_id, chevaux_avec_manque_periode, chevaux_avec_manque_actuel,
                    usees_sans_remplacante, usees, couvertures_ajoutees, couvertures, chevaux_au_pre, chevaux_tondus)
                  VALUES (${ID}, ?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
              m.chevauxAvecManquePeriode,
              m.chevauxAvecManqueActuel,
              m.useesSansRemplacante,
              m.usees,
              m.couverturesAjoutees,
              m.couvertures,
              m.chevauxAuPre,
              m.chevauxTondus,
            ],
          },
          ...Object.entries(m.manquesParSorte).map(([sorte, n]) => repartition("manque_sorte", sorte, n)),
          ...m.manqueParGrammage.map((g) => repartition("manque_grammage", String(g.grammage), g.chevaux)),
          ...m.grammagesPossedes.map((g) => repartition("grammage_possede", String(g.grammage), g.couvertures)),
          ...m.marques.map((g) => repartition("marque", g.marque ?? NON_RENSEIGNEE, g.couvertures)),
        ],
        "write",
      );
      return { id: Number(releve.lastInsertRowid), faitLe };
    },

    async dernier() {
      const resultat = await base.execute(
        `SELECT r.id, r.fait_le, a.utilisateurs, a.utilisateurs_actifs, a.chevaux AS chevaux_audience,
                a.utilisateurs_notifs_actives, a.notifications_envoyees, m.*
         FROM releves r
         JOIN audience a ON a.releve_id = r.id
         LEFT JOIN monetisation m ON m.releve_id = r.id
         ORDER BY r.fait_le DESC, r.id DESC LIMIT 1`,
      );
      const l = resultat.rows[0];
      if (!l) return null;
      const id = Number(l.id);
      const audience: AudienceEnregistree = {
        utilisateurs: Number(l.utilisateurs),
        utilisateursActifs: Number(l.utilisateurs_actifs),
        chevaux: Number(l.chevaux_audience),
        utilisateursNotifsActives: Number(l.utilisateurs_notifs_actives),
        notificationsEnvoyees: Number(l.notifications_envoyees),
      };
      if (l.releve_id === null) return { releve: { id, faitLe: String(l.fait_le) }, audience, monetisation: null };

      const repartitions = await base.execute({
        sql: `SELECT famille, cle, nombre FROM repartitions WHERE releve_id = ?
              ORDER BY famille, nombre DESC, cle = '${NON_RENSEIGNEE}', cle`,
        args: [id],
      });
      const famille = (nom: string) =>
        repartitions.rows.filter((r) => r.famille === nom).map((r) => ({ cle: String(r.cle), n: Number(r.nombre) }));
      /** La polaire d'abord, puis par grammage croissant. */
      const parGrammage = (a: { cle: string }, b: { cle: string }) =>
        a.cle === "polaire" ? -1 : b.cle === "polaire" ? 1 : Number(a.cle) - Number(b.cle);
      const sortes = Object.fromEntries(famille("manque_sorte").map(({ cle, n }) => [cle, n]));

      return {
        releve: { id, faitLe: String(l.fait_le) },
        audience,
        monetisation: {
          chevauxAvecManquePeriode: Number(l.chevaux_avec_manque_periode),
          chevauxAvecManqueActuel: Number(l.chevaux_avec_manque_actuel),
          useesSansRemplacante: Number(l.usees_sans_remplacante),
          usees: Number(l.usees),
          couverturesAjoutees: Number(l.couvertures_ajoutees),
          couvertures: Number(l.couvertures),
          chevauxAuPre: Number(l.chevaux_au_pre),
          chevauxTondus: Number(l.chevaux_tondus),
          manquesParSorte: {
            grammage: sortes.grammage ?? 0,
            liner: sortes.liner ?? 0,
            impermeable: sortes.impermeable ?? 0,
            couvre_cou: sortes.couvre_cou ?? 0,
          },
          manqueParGrammage: famille("manque_grammage")
            .sort(parGrammage)
            .map(({ cle, n }) => ({ grammage: Number(cle), chevaux: n })),
          grammagesPossedes: famille("grammage_possede")
            .sort(parGrammage)
            .map(({ cle, n }) => ({ grammage: cle === "polaire" ? "polaire" : Number(cle), couvertures: n })),
          marques: famille("marque").map(({ cle, n }) => ({
            marque: cle === NON_RENSEIGNEE ? null : cle,
            couvertures: n,
          })),
        },
      };
    },
  };
}

export function creerDepotEnMemoire(): DepotReleves {
  const releves: ReleveLu[] = [];
  return {
    async enregistrer(faitLe, { audience, monetisation }) {
      const releve = { id: releves.length + 1, faitLe };
      releves.push({ releve, audience: structuredClone(audience), monetisation: structuredClone(monetisation) });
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
