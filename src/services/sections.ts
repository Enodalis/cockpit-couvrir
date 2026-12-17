// Couche service : les trois sections du cockpit et leur menu (lot 12, d'après docs/designs/lot-7.html, section 6, et
// docs/designs/lot-12.html). Une section a son adresse, son titre et les sources qui la nourrissent ; le menu dit, en
// mots, quelle section a une source en échec. Fonctions pures : l'état des sources et la période arrivent en paramètre.

import { type EtatDeSourceVu, type NomDeSource, SOURCES, type ServiceEcran, type VueEcran } from "./etat-des-sources";
import { PERIODES } from "./evolution";

export type CleDeSection = "telechargements" | "app" | "monitoring";

export type Section = {
  cle: CleDeSection;
  /** L'adresse de la section. */
  chemin: string;
  titre: string;
  /** Ce qu'elle contient, en une ligne sous son entrée du menu. */
  contenu: string;
  /** Les sources dont viennent ses chiffres, dans l'ordre des sources. */
  sources: readonly NomDeSource[];
  /** Un sélecteur de période, là où une évolution dépend de la période : pas sur Monitoring (30 jours fixes). */
  avecPeriode: boolean;
};

/** Les sections, dans l'ordre du menu. `/` mène à la première. */
export const SECTIONS: readonly Section[] = [
  {
    cle: "telechargements",
    chemin: "/telechargements",
    titre: "Téléchargements",
    contenu: "Stores, inscriptions",
    // Les inscriptions comptent les comptes créés, lus dans la base de l'app.
    sources: ["app", "app_store", "google_play"],
    avecPeriode: true,
  },
  {
    cle: "app",
    chemin: "/app",
    titre: "Dans l’app",
    contenu: "Comptes, notifications, monétisation",
    sources: ["app"],
    avecPeriode: true,
  },
  {
    cle: "monitoring",
    chemin: "/monitoring",
    titre: "Monitoring",
    contenu: "Météo, erreurs, plantages, tâches, base",
    // Les plantages viennent des stores ; la carte de la sauvegarde, du reçu lu sur le VPS.
    sources: ["app", "app_store", "google_play", "sauvegarde"],
    avecPeriode: false,
  },
];

type Sources = Partial<Record<NomDeSource, EtatDeSourceVu | null>>;

/** La section d'une clé. */
export const sectionDe = (cle: CleDeSection): Section => SECTIONS.find((s) => s.cle === cle) as Section;

/**
 * Les sources en échec qui nourrissent une section, dans l'ordre des sources. Une source jamais relevée compte, comme
 * l'état de l'écran la dit « n'a pas répondu » ; une source non branchée n'est pas un incident.
 */
export function sourcesEnEchec(section: Section, sources: Sources): NomDeSource[] {
  return SOURCES.filter((s) => {
    if (!section.sources.includes(s)) return false;
    const etat = sources[s]?.etat;
    return etat === "en_echec" || etat === "pas_encore_relevee";
  });
}

/** L'adresse d'une section, la période gardée quand elle est l'une des trois (`?periode=7`) ; sinon sans période. */
export function adresseDeSection(cle: CleDeSection, periode: unknown): string {
  const brut = Array.isArray(periode) ? periode[0] : periode;
  const valide = PERIODES.some((p) => String(p) === brut);
  return valide ? `${sectionDe(cle).chemin}?periode=${brut}` : sectionDe(cle).chemin;
}

export type EntreeDuMenu = {
  cle: CleDeSection;
  titre: string;
  contenu: string;
  adresse: string;
  /** Les sources en échec qui la nourrissent : le menu le dit à la place de sa ligne de contenu. */
  enEchec: NomDeSource[];
  courante: boolean;
};

export type VueDuMenu = {
  entrees: EntreeDuMenu[];
  /**
   * Une source en échec nourrit une autre section que la courante : au téléphone, le bouton du menu le dit (l'état de
   * l'écran dit déjà celle de la section courante).
   */
  echecAilleurs: boolean;
};

/** Le menu vu depuis une section : chaque entrée, son adresse avec la période, ses sources en échec. */
export function vueDuMenu({ courante, sources, periode }: { courante: CleDeSection; sources: Sources; periode?: unknown }): VueDuMenu {
  const entrees = SECTIONS.map((s) => ({
    cle: s.cle,
    titre: s.titre,
    contenu: s.contenu,
    adresse: adresseDeSection(s.cle, periode),
    enEchec: sourcesEnEchec(s, sources),
    courante: s.cle === courante,
  }));
  return { entrees, echecAilleurs: entrees.some((e) => !e.courante && e.enEchec.length > 0) };
}

/** Ce qu'une section lit en tête : l'écran (date du dernier relevé, état, sources) et son menu. */
export type VueDeSection = { ecran: VueEcran; menu: VueDuMenu };

export type ServiceSections = { lire(courante: CleDeSection, periode?: unknown): Promise<VueDeSection> };

export function creerServiceSections(serviceEcran: ServiceEcran): ServiceSections {
  return {
    async lire(courante, periode) {
      const ecran = await serviceEcran.lire();
      return { ecran, menu: vueDuMenu({ courante, sources: ecran.sources, periode }) };
    },
  };
}
