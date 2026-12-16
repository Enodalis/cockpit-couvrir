// Couche données : l'écriture et la lecture, en SQL, de l'état des sources et de la santé technique d'un relevé
// (lot 5). Le dépôt des relevés (depot-releves.ts) les appelle dans sa transaction et ses lectures.

import type { Client, InStatement, Row } from "@libsql/client";
import type { OrigineDErreur, PlateformeDErreur, StatutDeReception } from "./sources/app";

export type { OrigineDErreur, PlateformeDErreur };

/** Une source du relevé : la base de l'app, les stores (lots 7 et 8), la sauvegarde (lot 9). */
export type NomDeSource = "app" | "app_store" | "google_play" | "sauvegarde";

/** Ce qu'il est advenu d'une source à un relevé. */
export type EtatDeReleve = "relevee" | "non_branchee" | "en_echec";

export type EtatEnregistre = { source: NomDeSource; etat: EtatDeReleve; message: string | null };

/** Une issue de réception de la météo, une fois la tentative terminée. */
export type StatutDeReceptionTerminee = Exclude<StatutDeReception, "en_cours">;

/** Les erreurs de production d'un jour de Paris, pour une version, une plateforme et une origine. */
export type ErreursDuJour = {
  jour: string;
  version: string;
  plateforme: PlateformeDErreur;
  origine: OrigineDErreur;
  nombre: number;
};

/** Les réceptions de la météo d'un jour de Paris, par issue. */
export type ReceptionsDuJour = { jour: string; statut: StatutDeReceptionTerminee; nombre: number };

/** Un travail planifié de la base de l'app, résumé sur les 30 jours avant le relevé. Moments à l'heure de Paris. */
export type TacheEnregistree = {
  nom: string;
  planification: string;
  appelleUneFonction: boolean;
  passages: number;
  echecs: number;
  dernierPassage: string | null;
  dernierPassageEchoue: boolean;
  dernierEchec: string | null;
};

/** La santé technique d'un relevé : des comptes, rien qui désigne un utilisateur. */
export type SanteEnregistree = {
  tailleBaseOctets: number;
  dernierEchecMeteo: { le: string; statut: StatutDeReceptionTerminee } | null;
  erreursParJour: ErreursDuJour[];
  receptionsParJour: ReceptionsDuJour[];
  taches: TacheEnregistree[];
};

/** Les instructions qui écrivent les états des sources du relevé `id` (une sous-requête SQL). */
export function instructionsDesEtats(id: string, etats: EtatEnregistre[]): InStatement[] {
  return etats.map((e) => ({
    sql: `INSERT INTO etats_sources (releve_id, source, etat, message) VALUES (${id}, ?, ?, ?)`,
    args: [e.source, e.etat, e.message],
  }));
}

/** Les instructions qui écrivent la santé technique du relevé `id` (une sous-requête SQL). */
export function instructionsDeSante(id: string, s: SanteEnregistree): InStatement[] {
  return [
    {
      sql: `INSERT INTO sante (releve_id, taille_base, dernier_echec_meteo_le, dernier_echec_meteo_statut)
            VALUES (${id}, ?, ?, ?)`,
      args: [s.tailleBaseOctets, s.dernierEchecMeteo?.le ?? null, s.dernierEchecMeteo?.statut ?? null],
    },
    ...s.erreursParJour.map((e) => ({
      sql: `INSERT INTO erreurs_par_jour (releve_id, jour, version, plateforme, origine, nombre)
            VALUES (${id}, ?, ?, ?, ?, ?)`,
      args: [e.jour, e.version, e.plateforme, e.origine, e.nombre],
    })),
    ...s.receptionsParJour.map((r) => ({
      sql: `INSERT INTO receptions_par_jour (releve_id, jour, statut, nombre) VALUES (${id}, ?, ?, ?)`,
      args: [r.jour, r.statut, r.nombre],
    })),
    ...s.taches.map((t) => ({
      sql: `INSERT INTO taches (releve_id, nom, planification, appelle_une_fonction, passages, echecs,
              dernier_passage, dernier_passage_echoue, dernier_echec) VALUES (${id}, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        t.nom,
        t.planification,
        t.appelleUneFonction ? 1 : 0,
        t.passages,
        t.echecs,
        t.dernierPassage,
        t.dernierPassageEchoue ? 1 : 0,
        t.dernierEchec,
      ],
    })),
  ];
}

const texteOuNul = (v: unknown) => (v === null ? null : String(v));
const releveDe = (l: Row) => ({ id: Number(l.releve_id), faitLe: String(l.fait_le) });

const erreurDe = (l: Row): ErreursDuJour => ({
  jour: String(l.jour),
  version: String(l.version),
  plateforme: String(l.plateforme) as PlateformeDErreur,
  origine: String(l.origine) as OrigineDErreur,
  nombre: Number(l.nombre),
});

const receptionDe = (l: Row): ReceptionsDuJour => ({
  jour: String(l.jour),
  statut: String(l.statut) as StatutDeReceptionTerminee,
  nombre: Number(l.nombre),
});

/** Le relevé le plus récent, quelle que soit l'issue de ses sources. */
export async function lireDernierReleve(base: Client) {
  const l = (await base.execute("SELECT id, fait_le FROM releves ORDER BY fait_le DESC, id DESC LIMIT 1")).rows[0];
  return l ? { id: Number(l.id), faitLe: String(l.fait_le) } : null;
}

/** L'état de chaque source à chaque relevé, dans l'ordre des relevés. */
export async function lireEtats(base: Client) {
  const resultat = await base.execute(
    `SELECT e.releve_id, r.fait_le, e.source, e.etat, e.message
     FROM etats_sources e JOIN releves r ON r.id = e.releve_id
     ORDER BY r.fait_le, r.id, e.source`,
  );
  return resultat.rows.map((l) => ({
    releve: releveDe(l),
    source: String(l.source) as NomDeSource,
    etat: String(l.etat) as EtatDeReleve,
    message: texteOuNul(l.message),
  }));
}

/** La santé technique du dernier relevé qui l'a lue. */
export async function lireDerniereSante(base: Client) {
  const l = (
    await base.execute(
      `SELECT s.releve_id, r.fait_le, s.taille_base, s.dernier_echec_meteo_le, s.dernier_echec_meteo_statut
       FROM sante s JOIN releves r ON r.id = s.releve_id
       ORDER BY r.fait_le DESC, r.id DESC LIMIT 1`,
    )
  ).rows[0];
  if (!l) return null;
  const id = Number(l.releve_id);
  const [erreurs, receptions, taches] = await Promise.all([
    base.execute({
      sql: `SELECT jour, version, plateforme, origine, nombre FROM erreurs_par_jour WHERE releve_id = ?
            ORDER BY jour, version, plateforme, origine`,
      args: [id],
    }),
    base.execute({
      sql: "SELECT jour, statut, nombre FROM receptions_par_jour WHERE releve_id = ? ORDER BY jour, statut",
      args: [id],
    }),
    base.execute({
      sql: `SELECT nom, planification, appelle_une_fonction, passages, echecs, dernier_passage,
                   dernier_passage_echoue, dernier_echec
            FROM taches WHERE releve_id = ? ORDER BY rowid`,
      args: [id],
    }),
  ]);
  const sante: SanteEnregistree = {
    tailleBaseOctets: Number(l.taille_base),
    dernierEchecMeteo:
      l.dernier_echec_meteo_le === null
        ? null
        : { le: String(l.dernier_echec_meteo_le), statut: String(l.dernier_echec_meteo_statut) as StatutDeReceptionTerminee },
    erreursParJour: erreurs.rows.map(erreurDe),
    receptionsParJour: receptions.rows.map(receptionDe),
    taches: taches.rows.map((t) => ({
      nom: String(t.nom),
      planification: String(t.planification),
      appelleUneFonction: Number(t.appelle_une_fonction) === 1,
      passages: Number(t.passages),
      echecs: Number(t.echecs),
      dernierPassage: texteOuNul(t.dernier_passage),
      dernierPassageEchoue: Number(t.dernier_passage_echoue) === 1,
      dernierEchec: texteOuNul(t.dernier_echec),
    })),
  };
  return { releve: { id, faitLe: String(l.fait_le) }, sante };
}

/** Les erreurs et les réceptions recopiées pour les jours à partir de `depuisJour`, avec le relevé qui les a recopiées. */
export async function lireHistoriqueSante(base: Client, depuisJour: string) {
  const [erreurs, receptions] = await Promise.all([
    base.execute({
      sql: `SELECT e.releve_id, r.fait_le, e.jour, e.version, e.plateforme, e.origine, e.nombre
            FROM erreurs_par_jour e JOIN releves r ON r.id = e.releve_id WHERE e.jour >= ?
            ORDER BY r.fait_le, r.id, e.jour, e.version, e.plateforme, e.origine`,
      args: [depuisJour],
    }),
    base.execute({
      sql: `SELECT p.releve_id, r.fait_le, p.jour, p.statut, p.nombre
            FROM receptions_par_jour p JOIN releves r ON r.id = p.releve_id WHERE p.jour >= ?
            ORDER BY r.fait_le, r.id, p.jour, p.statut`,
      args: [depuisJour],
    }),
  ]);
  return {
    erreurs: erreurs.rows.map((l) => ({ releve: releveDe(l), ...erreurDe(l) })),
    receptions: receptions.rows.map((l) => ({ releve: releveDe(l), ...receptionDe(l) })),
  };
}
