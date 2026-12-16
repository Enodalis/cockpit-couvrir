// Couche service : les stores (lot 7, écrit pour plusieurs stores : Google Play au lot 8). Fonctions pures : les lignes
// des rapports, le dépôt et le moment du relevé arrivent en paramètre.
//  - au relevé, les lignes d'un rapport deviennent des comptes par jour publié (vues de la fiche, premiers téléchargements,
//    ceux faits depuis la fiche, plantages par version) ; le relevé relit les cinq derniers jours connus, que le store
//    corrige, et 35 jours au premier passage (ce que le store garde) ;
//  - à l'écran, chaque jour d'un store se prend dans le dernier relevé qui l'a recopié ; la période choisie s'arrête au
//    dernier jour publié. Un jour non publié n'est jamais un zéro.

import type { DepotReleves, JourDeStore, NomDeStore, PlantagesDuJour, StoreEnregistre } from "@/data/depot-releves";
import type { LignesAppStore, SourceAppStore } from "@/data/sources/app-store";
import { type Periode, lirePeriode } from "./evolution";
import type { SourceDuReleve } from "./releve";

export type { NomDeStore };

/** Les stores, dans l'ordre de l'écran. */
export const STORES: readonly NomDeStore[] = ["app_store", "google_play"];

const JOUR = 86_400_000;
/** Les derniers jours connus que le relevé relit : le store les corrige encore (jusqu'à cinq jours chez Apple). */
const JOURS_RELUS = 5;
/** Ce que le store garde de ses rapports quotidiens, et ce que lit le premier relevé. */
export const JOURS_GARDES_PAR_LE_STORE = 35;
/** La fenêtre des plantages, comme toute la santé technique. */
const JOURS_DE_PLANTAGES = 30;

const decaler = (jour: string, jours: number) => new Date(Date.parse(`${jour}T00:00:00Z`) + jours * JOUR).toISOString().slice(0, 10);
const egal = (texte: string, attendu: string) => texte.trim().toLowerCase() === attendu;

/**
 * Les comptes par jour publié d'après les lignes d'Apple. Un jour ne compte que s'il est publié dans les deux rapports
 * (découverte et téléchargements) : un jour à moitié publié attend le second. Les vues de la fiche sont les vues
 * uniques de la page produit ; les installations, les premiers téléchargements.
 */
export function calculerAppStore(lignes: LignesAppStore): StoreEnregistre {
  const vues = new Map<string, number>();
  for (const l of lignes.decouverte) {
    const vue = egal(l.evenement, "page view") && egal(l.typeDePage, "product page") ? l.comptesUniques : 0;
    vues.set(l.date, (vues.get(l.date) ?? 0) + vue);
  }
  const telechargements = new Map<string, { tous: number; depuisLaFiche: number }>();
  for (const l of lignes.telechargements) {
    const t = telechargements.get(l.date) ?? { tous: 0, depuisLaFiche: 0 };
    if (egal(l.typeDeTelechargement, "first-time download")) {
      t.tous += l.comptes;
      if (egal(l.typeDePage, "product page")) t.depuisLaFiche += l.comptes;
    }
    telechargements.set(l.date, t);
  }
  const jours: JourDeStore[] = [...vues.keys()]
    .filter((jour) => telechargements.has(jour))
    .sort()
    .map((jour) => {
      const t = telechargements.get(jour) ?? { tous: 0, depuisLaFiche: 0 };
      return { jour, vuesFiche: vues.get(jour) ?? 0, telechargements: t.tous, telechargementsDepuisLaFiche: t.depuisLaFiche };
    });

  const plantages = new Map<string, PlantagesDuJour>();
  for (const l of lignes.plantages) {
    const cle = `${l.date} ${l.version}`;
    const p = plantages.get(cle) ?? { jour: l.date, version: l.version, plantages: 0 };
    p.plantages += l.plantages;
    plantages.set(cle, p);
  }
  return { jours, plantages: [...plantages.keys()].sort().map((cle) => plantages.get(cle) as PlantagesDuJour) };
}

/**
 * Le premier jour à relire au relevé fait à `faitLe` : les cinq derniers jours connus, jamais plus loin que ce que le
 * store garde (35 jours), et ces 35 jours au premier relevé.
 */
export function jourDepuisLequelRelire(dernierJourConnu: string | null, faitLe: string): string {
  const auPlusLoin = decaler(faitLe.slice(0, 10), -JOURS_GARDES_PAR_LE_STORE);
  if (!dernierJourConnu) return auPlusLoin;
  const relu = decaler(dernierJourConnu, -(JOURS_RELUS - 1));
  return relu > auPlusLoin ? relu : auPlusLoin;
}

/** L'App Store, source du relevé : ses lignes deviennent des comptes par jour, recopiés dans le relevé. */
export function sourceDeLAppStore(source: SourceAppStore, depot: Pick<DepotReleves, "dernierJourDeStore">): SourceDuReleve {
  return {
    nom: "app_store",
    async relever(faitLe) {
      const depuis = jourDepuisLequelRelire(await depot.dernierJourDeStore("app_store"), faitLe);
      return { stores: { app_store: calculerAppStore(await source.lire(depuis)) } };
    },
  };
}

/** Les chiffres d'un store, ou de l'ensemble des stores, sur la période. */
export type ChiffresDeStore = {
  vuesFiche: number;
  telechargements: number;
  telechargementsDepuisLaFiche: number;
  /** Les téléchargements depuis la fiche sur les vues de la fiche ; null sans vue. */
  conversion: number | null;
};

/** Les plantages d'un store sur les 30 jours qui finissent au dernier jour publié, et les jours qu'il a publiés. */
export type PlantagesDeStore = { plantages: number; joursPublies: number; jours: number; du: string; au: string };

/** Le taux d'inscription, approché : deux sources (les comptes de l'app, les installations des stores), mêmes jours. */
export type TauxDInscription = {
  taux: number;
  comptes: number;
  installations: number;
  du: string;
  au: string;
  /** Les stores dont les installations sont comptées. */
  stores: NomDeStore[];
};

export type VueStores = {
  periode: Periode;
  /** La période, qui finit au dernier jour publié par un store ; null tant qu'aucun n'a rien publié. */
  du: string | null;
  au: string | null;
  /** Les chiffres de chaque store sur la période ; null quand il n'a publié aucun jour de la période. */
  stores: Record<NomDeStore, ChiffresDeStore | null>;
  /** L'ensemble des stores, dès que deux ont des chiffres. */
  ensemble: ChiffresDeStore | null;
  /** Les installations de tous les stores, cumulées. */
  installations: number;
  /** Chaque jour de la période, les installations de chaque store qui l'a publié et leur total (null : aucun). */
  parJour: { jour: string; parStore: Partial<Record<NomDeStore, number>>; total: number | null }[];
  /** Null sans installation sur la période : jamais 0 ni l'infini. */
  tauxDInscription: TauxDInscription | null;
  /** Null pour un store qui n'a publié aucun jour. */
  plantages: Record<NomDeStore, PlantagesDeStore | null>;
};

export type ServiceStores = { lire(periodeDemandee?: unknown): Promise<VueStores> };

/** Les lignes de chaque jour d'un store, prises dans le dernier relevé qui a recopié ce jour de ce store. */
function dernierParJour<T extends { store: NomDeStore; jour: string; releve: { id: number; faitLe: string } }>(lignes: T[]): T[] {
  const dernier = new Map<string, { id: number; faitLe: string }>();
  const cle = (l: T) => `${l.store} ${l.jour}`;
  for (const l of lignes) {
    const r = dernier.get(cle(l));
    if (!r || l.releve.faitLe > r.faitLe || (l.releve.faitLe === r.faitLe && l.releve.id > r.id)) dernier.set(cle(l), l.releve);
  }
  return lignes.filter((l) => dernier.get(cle(l))?.id === l.releve.id);
}

const additionner = (jours: JourDeStore[]): ChiffresDeStore => {
  const vuesFiche = jours.reduce((s, j) => s + j.vuesFiche, 0);
  const depuisLaFiche = jours.reduce((s, j) => s + j.telechargementsDepuisLaFiche, 0);
  return {
    vuesFiche,
    telechargements: jours.reduce((s, j) => s + j.telechargements, 0),
    telechargementsDepuisLaFiche: depuisLaFiche,
    conversion: vuesFiche > 0 ? depuisLaFiche / vuesFiche : null,
  };
};

const parStore = <T>(f: (store: NomDeStore) => T) => Object.fromEntries(STORES.map((s) => [s, f(s)])) as Record<NomDeStore, T>;

export function creerServiceStores(depot: DepotReleves): ServiceStores {
  return {
    async lire(periodeDemandee) {
      const periode = lirePeriode(periodeDemandee);
      // La période finit au dernier jour publié, tous stores confondus.
      const dernierJour = (await Promise.all(STORES.map((s) => depot.dernierJourDeStore(s)))).filter((j): j is string => j !== null).sort().at(-1) ?? null;
      const vide: VueStores = {
        periode,
        du: null,
        au: null,
        stores: parStore(() => null),
        ensemble: null,
        installations: 0,
        parJour: [],
        tauxDInscription: null,
        plantages: parStore(() => null),
      };
      if (!dernierJour) return vide;

      const au = dernierJour;
      const du = decaler(au, -(periode - 1));
      const duPlantages = decaler(au, -(JOURS_DE_PLANTAGES - 1));
      const historique = await depot.historiqueStores(du < duPlantages ? du : duPlantages);
      const jours = dernierParJour(historique.jours);
      const plantages = dernierParJour(historique.plantages);
      const dansLaPeriode = jours.filter((j) => j.jour >= du && j.jour <= au);
      const publies = new Set(jours.map((j) => j.store));

      const stores = parStore((s) => {
        const deSt = dansLaPeriode.filter((j) => j.store === s);
        return deSt.length > 0 ? additionner(deSt) : null;
      });
      const avecChiffres = STORES.filter((s) => stores[s] !== null);
      const joursDeLaPeriode = Array.from({ length: periode }, (_, i) => decaler(du, i));

      // Le taux d'inscription : les comptes créés (au dernier relevé de l'app) et les installations, sur les jours que
      // couvrent à la fois les comptes et les rapports des stores.
      const dernier = await depot.dernier();
      const inscriptions = new Map((dernier?.inscriptions ?? []).map((i) => [i.jour, i.nombre]));
      const joursCommuns = joursDeLaPeriode.filter((j) => inscriptions.has(j));
      const installationsCommunes = dansLaPeriode.filter((j) => inscriptions.has(j.jour)).reduce((s, j) => s + j.telechargements, 0);
      const comptes = joursCommuns.reduce((s, j) => s + (inscriptions.get(j) ?? 0), 0);

      return {
        ...vide,
        du,
        au,
        stores,
        ensemble: avecChiffres.length >= 2 ? additionner(dansLaPeriode) : null,
        installations: dansLaPeriode.reduce((s, j) => s + j.telechargements, 0),
        parJour: joursDeLaPeriode.map((jour) => {
          const duJour = dansLaPeriode.filter((j) => j.jour === jour);
          return {
            jour,
            parStore: Object.fromEntries(duJour.map((j) => [j.store, j.telechargements])),
            total: duJour.length > 0 ? duJour.reduce((s, j) => s + j.telechargements, 0) : null,
          };
        }),
        tauxDInscription:
          installationsCommunes > 0
            ? {
                taux: comptes / installationsCommunes,
                comptes,
                installations: installationsCommunes,
                du: joursCommuns[0],
                au: joursCommuns[joursCommuns.length - 1],
                stores: avecChiffres,
              }
            : null,
        plantages: parStore((s) => {
          if (!publies.has(s)) return null;
          const deSt = plantages.filter((p) => p.store === s && p.jour >= duPlantages && p.jour <= au);
          return {
            plantages: deSt.reduce((n, p) => n + p.plantages, 0),
            joursPublies: new Set(deSt.map((p) => p.jour)).size,
            jours: JOURS_DE_PLANTAGES,
            du: duPlantages,
            au,
          };
        }),
      };
    },
  };
}
