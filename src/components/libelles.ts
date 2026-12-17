// Présentation : les mots de l'écran pour les codes que rendent les services.

import type { MotifDEcart, NiveauDeConfort, SorteDeManque } from "@/services/monetisation";
import type { NomDeSource } from "@/services/etat-des-sources";
import type { NomDeStore } from "@/services/stores";
import type { MotifDEchecMeteo, OrigineDErreur, PlateformeDErreur, Rythme } from "@/services/sante";

export const SORTES_DE_MANQUE: Record<SorteDeManque, string> = {
  grammage: "Grammage",
  liner: "Liner",
  impermeable: "Imperméable",
  couvre_cou: "Couvre-cou",
};

/** Le motif d'un écart et sa couleur : l'échelle d'état avec son sens (« autre » n'est pas un état : brume). */
export const MOTIFS_D_ECART: Record<MotifDEcart, { libelle: string; couleur: string }> = {
  trop_chaud: { libelle: "Trop chaud", couleur: "var(--trop-chaud)" },
  trop_froid: { libelle: "Trop froid", couleur: "var(--froid)" },
  autre: { libelle: "Autre", couleur: "var(--brume)" },
};

/** Le niveau de confort et son cran de l'échelle d'état. */
export const NIVEAUX_DE_CONFORT: Record<NiveauDeConfort, { libelle: string; couleur: string }> = {
  trop_chaud: { libelle: "Trop chaud", couleur: "var(--trop-chaud)" },
  bien_chaud: { libelle: "Bien chaud", couleur: "var(--bien-chaud)" },
  adapte: { libelle: "Adapté", couleur: "var(--adapte)" },
  tiede: { libelle: "Tiède", couleur: "var(--tiede)" },
  froid: { libelle: "Froid", couleur: "var(--froid)" },
};

/** Les marques de l'app (`couverture_marque`), et les deux regroupements de la vue. */
const MARQUES: Record<string, string> = {
  br: "BR",
  bucas: "Bucas",
  equitheme: "Équithème",
  eskadron: "Eskadron",
  felix_buhler: "Felix Bühler",
  fouganza: "Fouganza",
  harrys_horse: "Harry's Horse",
  hkm: "HKM",
  horseware: "Horseware",
  horze: "Horze",
  kentucky: "Kentucky",
  kingsland: "Kingsland",
  norton: "Norton",
  premier_equine: "Premier Equine",
  qhp: "QHP",
  tattini: "Tattini",
  thermo_master: "Thermo Master",
  waldhausen: "Waldhausen",
  weatherbeeta: "WeatherBeeta",
  autre: "Autre",
  autres: "Autres marques",
  non_renseignee: "Non renseignée",
};

export const nomDeMarque = (code: string) => MARQUES[code] ?? code;

/**
 * « 150 g », ou « Polaire ». Le nombre et « g » sont liés par une espace fine insécable (U+202F) : sur l'axe d'un
 * graphique serré, le libellé ne se coupe jamais entre les deux (le « g » passait sous le nombre).
 */
export const nomDeGrammage = (grammage: number | "polaire") => (grammage === "polaire" ? "Polaire" : `${grammage}\u202Fg`);

/** Les sources du relevé, sujets d'une phrase (« La base de l’app n’a pas répondu. »). */
export const SOURCES: Record<NomDeSource, string> = {
  app: "La base de l’app",
  app_store: "L’App Store",
  google_play: "Google Play",
  sauvegarde: "La sauvegarde",
};

/** Le nom court d'une source, dans le menu des sections (lot 12) : « App Store en échec ». */
export const SOURCES_COURTES: Record<NomDeSource, string> = {
  app: "Base de l’app",
  app_store: "App Store",
  google_play: "Google Play",
  sauvegarde: "Sauvegarde",
};

/** Une source qui n'a encore jamais répondu, accordée à son genre. */
export const JAMAIS_RELEVEE: Record<NomDeSource, string> = {
  app: "Elle n’a encore jamais été relevée.",
  app_store: "Il n’a encore jamais été relevé.",
  google_play: "Il n’a encore jamais été relevé.",
  sauvegarde: "Elle n’a encore jamais été relevée.",
};

/** Les stores (lot 7). */
export const STORES: Record<NomDeStore, string> = { app_store: "App Store", google_play: "Google Play" };

/** Ce qui manque à un store non branché (aucun accès configuré), en fin de phrase. */
export const STORES_NON_BRANCHES: Record<NomDeStore, string> = {
  app_store: "la clé App Store Connect n’est pas configurée.",
  google_play: "le compte de service Google n’est pas configuré.",
};

/**
 * Un store qui répond mais n'a rien publié sur la période, en fin de phrase. Google Play (lot 8) : l'app n'est pas
 * encore publique, ou la Play Console n'a pas encore déposé son premier export.
 */
export const STORES_SANS_RAPPORT: Record<NomDeStore, string> = {
  app_store: "Apple publie les premiers rapports 1 à 2 jours après la demande.",
  google_play: "la Play Console n’a encore publié aucun export pour l’app (3 à 7 jours après les premières installations).",
};

/** Qui a publié le dernier jour de la période (lot 8, les jours communs) : « les deux stores », « l’App Store ». */
export const PUBLIE_PAR: Record<NomDeStore, string> = { app_store: "l’App Store", google_play: "Google Play" };

/** Les plateformes d'une erreur. */
export const PLATEFORMES: Record<PlateformeDErreur, string> = { ios: "iOS", android: "Android", web: "Web" };

/** Les origines d'une erreur : où elle est survenue dans l'app. */
export const ORIGINES_D_ERREUR: Record<OrigineDErreur, string> = {
  rendu: "Rendu",
  requete: "Requête",
  mutation: "Mutation",
  promesse: "Promesse",
  exception: "Exception",
};

/** Le motif d'un échec de réception de la météo : court sous une barre, long dans une phrase. */
export const MOTIFS_D_ECHEC_METEO: Record<MotifDEchecMeteo, { court: string; long: string }> = {
  delai: { court: "Délai", long: "délai dépassé" },
  erreur: { court: "Erreur", long: "erreur du fournisseur" },
  abandonnee: { court: "Abandon", long: "tentative abandonnée" },
  quota: { court: "Quota", long: "quota atteint" },
  cle_refusee: { court: "Clé refusée", long: "clé refusée" },
};

/**
 * Les travaux planifiés connus, nommés en clair (ceux du jeu fictif). Un travail inconnu, dont ceux de la vraie base,
 * reste lisible : son nom technique, tirets et soulignés en espaces, avec une majuscule.
 */
const TACHES: Record<string, string> = {
  "reception-meteo": "Réception de la météo",
  "calcul-conseils": "Calcul des conseils",
  "envoi-rappels": "Envoi des rappels",
  "veille-reception": "Veille de la réception",
  "purge-cache": "Purge du cache",
  "purge-envois": "Purge des envois",
  "purge-erreurs": "Purge des erreurs",
  "nettoyage-journal": "Nettoyage du journal",
  "rotation-journaux": "Rotation des journaux",
};

function nomTechniqueLisible(nom: string): string {
  const mots = nom.replace(/[-_]+/g, " ").trim();
  return mots ? mots.charAt(0).toLocaleUpperCase("fr") + mots.slice(1) : nom;
}

export const nomDeTache = (nom: string) => TACHES[nom] ?? nomTechniqueLisible(nom);

/** « 8 fois par jour », « chaque jour », « toutes les heures », ou l'expression cron telle quelle. */
export function nomDuRythme(rythme: Rythme): string {
  if (rythme.type === "par_heure") return "toutes les heures";
  if (rythme.type === "autre") return rythme.expression;
  return rythme.fois === 1 ? "chaque jour" : `${rythme.fois} fois par jour`;
}

/** Le titre de l'onglet : il nomme la démonstration (lot 10). */
export function titreDeLOnglet(demonstration: boolean, section?: string): string {
  const titre = demonstration ? "Cockpit · démonstration · Couvrir or not" : "Cockpit · Couvrir or not";
  // Lot 12 : le nom de la section devant.
  return section ? `${section} · ${titre}` : titre;
}

// Les couleurs des graphiques (lot 11, design system « Graphiques · Couleurs ») : un jeton par catégorie, choisi une
// fois pour toutes. Une catégorie sans ordre prend une couleur de série fixe, dans l'ordre où les catégories sont
// déclarées, jamais selon leur rang ou leur valeur ; au-delà de quatre, brume. Une grandeur ordonnée prend la rampe.

/** Un jeton de couleur des graphiques : `var(--${jeton})` pour un tracé, `bg-${jeton}` pour un carré de légende. */
export type JetonDeGraphique =
  | "serie-1"
  | "serie-2"
  | "serie-3"
  | "serie-4"
  | "rampe-1"
  | "rampe-2"
  | "rampe-3"
  | "rampe-4"
  | "rampe-5"
  | "brume";

/** Les plateformes : la même couleur dans chaque graphique, qu'une autre plateforme ait des erreurs ou non. */
export const COULEURS_DES_PLATEFORMES: Record<PlateformeDErreur, JetonDeGraphique> = {
  ios: "serie-1",
  android: "serie-2",
  web: "serie-3",
};

/** Les stores : la couleur de leur plateforme (App Store = iOS, Google Play = Android). */
export const COULEURS_DES_STORES: Record<NomDeStore, JetonDeGraphique> = { app_store: "serie-1", google_play: "serie-2" };

/** Les sortes de manque, catégories sans ordre. */
export const COULEURS_DES_SORTES: Record<SorteDeManque, JetonDeGraphique> = {
  grammage: "serie-1",
  liner: "serie-2",
  impermeable: "serie-3",
  couvre_cou: "serie-4",
};

/** Les motifs d'échec de la météo, catégories sans ordre : le cinquième en brume. */
export const COULEURS_DES_MOTIFS_METEO: Record<MotifDEchecMeteo, JetonDeGraphique> = {
  delai: "serie-1",
  erreur: "serie-2",
  abandonnee: "serie-3",
  quota: "serie-4",
  cle_refusee: "brume",
};

/**
 * Le pas de la rampe d'un grammage, du plus léger (sombre) au plus lourd (clair) : 0–50 g, 100–150 g, 200–250 g,
 * 300–350 g, 400 g et plus. La polaire n'a pas de grammage : hors de l'échelle, en brume.
 */
export function couleurDeGrammage(grammage: number | "polaire"): JetonDeGraphique {
  if (grammage === "polaire") return "brume";
  if (grammage <= 50) return "rampe-1";
  if (grammage <= 150) return "rampe-2";
  if (grammage <= 250) return "rampe-3";
  if (grammage <= 350) return "rampe-4";
  return "rampe-5";
}

/** La couleur d'un jeton, pour une bibliothèque qui l'attend en JavaScript (Recharts). */
export const couleur = (jeton: JetonDeGraphique) => `var(--${jeton})`;
