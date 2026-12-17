// Couche données : l'écriture et la lecture, en SQL, des jours publiés par les stores (lot 7). Le dépôt des relevés
// (depot-releves.ts) les appelle dans sa transaction et ses lectures.

import type { Client, InStatement, Row } from "@libsql/client";

/** Un store : l'App Store (lot 7), Google Play (lot 8). */
export type NomDeStore = "app_store" | "google_play";

/** Ce qu'un store a publié pour un jour (AAAA-MM-JJ) : des comptes, rien qui désigne un utilisateur. */
export type JourDeStore = {
  jour: string;
  vuesFiche: number;
  /** Les premiers téléchargements : les « installations ». */
  telechargements: number;
  /** Ceux qui sont partis de la fiche de l'app. */
  telechargementsDepuisLaFiche: number;
};

/**
 * Les plantages d'un jour publié, pour une version de l'app. Android vitals (lot 8) n'est pas réparti par version
 * (`version` vide) ; il donne aussi les blocages (ANR), et écrit chaque jour qu'il couvre, même sans rapport.
 */
export type PlantagesDuJour = { jour: string; version: string; plantages: number; blocages?: number };

/** Ce qu'un relevé a recopié d'un store. */
export type StoreEnregistre = { jours: JourDeStore[]; plantages: PlantagesDuJour[] };

/** Ce qu'un relevé a recopié, store par store. */
export type StoresEnregistres = Partial<Record<NomDeStore, StoreEnregistre>>;

type Releve = { id: number; faitLe: string };

/** Les jours et les plantages recopiés, chacun avec son store et le relevé qui l'a recopié. */
export type HistoriqueStores = {
  jours: (JourDeStore & { store: NomDeStore; releve: Releve })[];
  plantages: (PlantagesDuJour & { store: NomDeStore; releve: Releve })[];
};

/** Les instructions qui écrivent les jours des stores du relevé `id` (une sous-requête SQL). */
export function instructionsDesStores(id: string, stores: StoresEnregistres): InStatement[] {
  return Object.entries(stores).flatMap(([store, s]) => [
    ...(s?.jours ?? []).map((j) => ({
      sql: `INSERT INTO stores_par_jour (releve_id, store, jour, vues_fiche, telechargements, telechargements_depuis_fiche)
            VALUES (${id}, ?, ?, ?, ?, ?)`,
      args: [store, j.jour, j.vuesFiche, j.telechargements, j.telechargementsDepuisLaFiche],
    })),
    ...(s?.plantages ?? []).map((p) => ({
      sql: `INSERT INTO plantages_par_jour (releve_id, store, jour, version, plantages, blocages) VALUES (${id}, ?, ?, ?, ?, ?)`,
      args: [store, p.jour, p.version, p.plantages, p.blocages ?? null],
    })),
  ]);
}

const releveDe = (l: Row) => ({ id: Number(l.releve_id), faitLe: String(l.fait_le) });

/** Les jours et les plantages recopiés pour les jours à partir de `depuisJour`, dans l'ordre des relevés. */
export async function lireHistoriqueStores(base: Client, depuisJour: string): Promise<HistoriqueStores> {
  const [jours, plantages] = await Promise.all([
    base.execute({
      sql: `SELECT s.releve_id, r.fait_le, s.store, s.jour, s.vues_fiche, s.telechargements, s.telechargements_depuis_fiche
            FROM stores_par_jour s JOIN releves r ON r.id = s.releve_id WHERE s.jour >= ?
            ORDER BY r.fait_le, r.id, s.store, s.jour`,
      args: [depuisJour],
    }),
    base.execute({
      sql: `SELECT p.releve_id, r.fait_le, p.store, p.jour, p.version, p.plantages, p.blocages
            FROM plantages_par_jour p JOIN releves r ON r.id = p.releve_id WHERE p.jour >= ?
            ORDER BY r.fait_le, r.id, p.store, p.jour, p.version`,
      args: [depuisJour],
    }),
  ]);
  return {
    jours: jours.rows.map((l) => ({
      releve: releveDe(l),
      store: String(l.store) as NomDeStore,
      jour: String(l.jour),
      vuesFiche: Number(l.vues_fiche),
      telechargements: Number(l.telechargements),
      telechargementsDepuisLaFiche: Number(l.telechargements_depuis_fiche),
    })),
    plantages: plantages.rows.map((l) => ({
      releve: releveDe(l),
      store: String(l.store) as NomDeStore,
      jour: String(l.jour),
      version: String(l.version),
      plantages: Number(l.plantages),
      ...(l.blocages === null || l.blocages === undefined ? {} : { blocages: Number(l.blocages) }),
    })),
  };
}

/** Le dernier jour publié qu'un relevé a recopié de ce store, ou null. */
export async function lireDernierJourDeStore(base: Client, store: NomDeStore): Promise<string | null> {
  const l = (await base.execute({ sql: "SELECT MAX(jour) AS jour FROM stores_par_jour WHERE store = ?", args: [store] })).rows[0];
  return l?.jour === null || l?.jour === undefined ? null : String(l.jour);
}

/** Le dernier jour de plantages qu'un relevé a recopié de ce store, ou null (lot 8 : Android vitals publie à part). */
export async function lireDernierJourDePlantages(base: Client, store: NomDeStore): Promise<string | null> {
  const l = (await base.execute({ sql: "SELECT MAX(jour) AS jour FROM plantages_par_jour WHERE store = ?", args: [store] })).rows[0];
  return l?.jour === null || l?.jour === undefined ? null : String(l.jour);
}
