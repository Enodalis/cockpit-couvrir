// Couche service : les stores (lot 7, écrit pour plusieurs stores ; Google Play au lot 8). Fonctions pures : les lignes
// des rapports, le dépôt et le moment du relevé arrivent en paramètre.
//  - au relevé, les lignes d'un rapport deviennent des comptes par jour publié (vues de la fiche, premiers téléchargements,
//    ceux faits depuis la fiche, plantages par version). L'App Store relit les cinq derniers jours connus, qu'Apple
//    corrige, et 35 jours au premier passage (ce qu'Apple garde) ; Google Play relit 90 jours à chaque passage (Google
//    garde ses fichiers mensuels) et Android vitals sur 30 jours, plantages et blocages (ANR), chaque jour couvert écrit ;
//  - à l'écran, chaque jour d'un store se prend dans le dernier relevé qui l'a recopié ; la période choisie s'arrête au
//    dernier jour publié par tous les stores qui ont publié (les jours communs, lot 8), pour que l'ensemble, le graphique
//    empilé et le taux additionnent les mêmes jours. Un jour non publié n'est jamais un zéro ; un jour qu'Android vitals
//    couvre sans rapport, si (un vrai zéro). Les plantages de chaque store ont leurs propres 30 jours.

import type { DepotReleves, JourDeStore, NomDeStore, PlantagesDuJour, StoreEnregistre } from "@/data/depot-releves";
import type { LignesAppStore, SourceAppStore } from "@/data/sources/app-store";
import type { LignesGooglePlay, SourceGooglePlay } from "@/data/sources/google-play";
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
/** Ce que Google Play relit à chaque relevé : la plus longue période de l'écran (lot 8). */
export const JOURS_RELUS_GOOGLE_PLAY = 90;
/** Android vitals n'est pas réparti par version : ses plantages portent une version vide. */
const SANS_VERSION = "";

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

/**
 * Les comptes par jour de Google Play : les jours de l'export à partir de `depuis` (installations, visiteurs de la
 * fiche, acquisitions depuis la fiche), et chaque jour qu'Android vitals couvre, avec ses plantages et ses blocages.
 */
export function calculerGooglePlay(lignes: LignesGooglePlay, depuis: string): StoreEnregistre {
  return {
    jours: lignes.export
      .filter((j) => j.jour >= depuis)
      .map((j) => ({ jour: j.jour, vuesFiche: j.vuesFiche, telechargements: j.installations, telechargementsDepuisLaFiche: j.installationsDepuisFiche })),
    plantages: lignes.androidVitals.map((j) => ({ jour: j.jour, version: SANS_VERSION, plantages: j.plantages, blocages: j.blocages })),
  };
}

/** Google Play, source du relevé : 90 jours d'export et 30 jours d'Android vitals, recopiés dans le relevé. */
export function sourceDeGooglePlay(source: SourceGooglePlay): SourceDuReleve {
  return {
    nom: "google_play",
    async relever(faitLe) {
      const jusquAu = faitLe.slice(0, 10);
      const depuis = decaler(jusquAu, -JOURS_RELUS_GOOGLE_PLAY);
      const lignes = await source.lire({ depuis, jusquAu, joursAndroidVitals: JOURS_DE_PLANTAGES });
      return { stores: { google_play: calculerGooglePlay(lignes, depuis) } };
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

/**
 * L'ensemble des stores : il additionne des vues et des conversions de définitions voisines (Apple : vues uniques de la
 * fiche ; Google : visiteurs qui n'avaient pas l'app), donc approché (lot 8).
 */
export type EnsembleDesStores = ChiffresDeStore & { approche: true };

/**
 * Les plantages d'un store sur ses 30 derniers jours de plantages, et les jours qu'il a publiés. Les blocages (ANR) et
 * le vrai zéro sont ceux d'Android vitals, qui écrit chaque jour couvert (lot 8) ; Apple ne publie ni l'un ni l'autre.
 */
export type PlantagesDeStore = {
  plantages: number;
  /** Null pour un store qui ne publie pas de blocages (l'App Store). */
  blocages: number | null;
  joursPublies: number;
  joursAvecPlantages: number;
  joursAvecBlocages: number | null;
  /** Vrai quand un jour publié sans plantage vaut 0 (Android vitals) ; faux quand le store tait ces jours (Apple). */
  vraiZero: boolean;
  jours: number;
  du: string;
  au: string;
};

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
  /** L'ensemble des stores, dès que deux ont des chiffres ; approché. */
  ensemble: EnsembleDesStores | null;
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
      const [derniersJours, derniersPlantages] = await Promise.all([
        Promise.all(STORES.map((s) => depot.dernierJourDeStore(s))),
        Promise.all(STORES.map((s) => depot.dernierJourDePlantages(s))),
      ]);
      // Les jours communs : la période finit au dernier jour publié par tous les stores qui ont publié.
      const au = derniersJours.filter((j): j is string => j !== null).sort()[0] ?? null;
      // Les plantages d'un store finissent à son dernier jour connu : son dernier jour publié, ou le dernier qu'Android
      // vitals couvre, au-delà de l'export.
      const auDesPlantages = parStore((s) => {
        const i = STORES.indexOf(s);
        return [derniersJours[i], derniersPlantages[i]].filter((j): j is string => j !== null).sort().at(-1) ?? null;
      });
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
      const bornes = [
        ...(au ? [decaler(au, -(periode - 1))] : []),
        ...STORES.flatMap((s) => {
          const fin = auDesPlantages[s];
          return fin ? [decaler(fin, -(JOURS_DE_PLANTAGES - 1))] : [];
        }),
      ].sort();
      if (bornes.length === 0) return vide;

      const historique = await depot.historiqueStores(bornes[0]);
      const plantages = dernierParJour(historique.plantages);
      const vuePlantages = parStore((s): PlantagesDeStore | null => {
        const fin = auDesPlantages[s];
        if (!fin) return null;
        const debut = decaler(fin, -(JOURS_DE_PLANTAGES - 1));
        const parJour = new Map<string, { plantages: number; blocages: number | null }>();
        for (const p of plantages) {
          if (p.store !== s || p.jour < debut || p.jour > fin) continue;
          const j = parJour.get(p.jour) ?? { plantages: 0, blocages: null };
          j.plantages += p.plantages;
          if (p.blocages !== undefined && p.blocages !== null) j.blocages = (j.blocages ?? 0) + p.blocages;
          parJour.set(p.jour, j);
        }
        const jours = [...parJour.values()];
        const avecBlocages = jours.some((j) => j.blocages !== null);
        return {
          plantages: jours.reduce((n, j) => n + j.plantages, 0),
          blocages: avecBlocages ? jours.reduce((n, j) => n + (j.blocages ?? 0), 0) : null,
          joursPublies: jours.length,
          joursAvecPlantages: jours.filter((j) => j.plantages > 0).length,
          joursAvecBlocages: avecBlocages ? jours.filter((j) => (j.blocages ?? 0) > 0).length : null,
          vraiZero: avecBlocages,
          jours: JOURS_DE_PLANTAGES,
          du: debut,
          au: fin,
        };
      });
      if (!au) return { ...vide, plantages: vuePlantages };

      const du = decaler(au, -(periode - 1));
      const jours = dernierParJour(historique.jours);
      const dansLaPeriode = jours.filter((j) => j.jour >= du && j.jour <= au);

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
        ensemble: avecChiffres.length >= 2 ? { ...additionner(dansLaPeriode), approche: true } : null,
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
        plantages: vuePlantages,
      };
    },
  };
}
