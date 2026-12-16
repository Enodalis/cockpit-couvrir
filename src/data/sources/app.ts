// Couche données : ce que le relevé lit dans la base de l'app, aux colonnes près. Jamais une adresse e-mail : les
// comptes ne sont connus que par leur identifiant et leur date de création. Ces lignes ne quittent pas le relevé :
// seuls des comptes agrégés sont écrits dans la base du cockpit.
//
// Deux implémentations : le jeu fictif (src/data/fictif/), et le lecteur de la vraie base au lot 6.

/**
 * Une mention de ce que l'app dit d'un conseil (`recommandations.ce_que_l_app_dit.mentions`), réduite à ce dont le
 * cockpit a besoin. `trop_loin` sans `manque` : une tenue inadaptée sans manque au stock.
 */
export type MentionDuConseil =
  | { mention: "trop_loin"; manque?: { grammes: number; liner?: { grammes: number } } }
  | { mention: "non_impermeable" }
  | { mention: "couvre_cou_manquant"; grammes: number }
  | { mention: "usee" };

/** Le cran de confort d'une évaluation (`bareme_etat` dans l'app). */
export type NiveauDeConfort = "trop_chaud" | "bien_chaud" | "adapte" | "tiede" | "froid";

/** Le motif d'un écart au conseil (`ecart_motif` dans l'app). */
export type MotifDEcart = "trop_chaud" | "trop_froid" | "autre";

/** D'où vient une erreur de l'app (`erreur_app_origine`). */
export type OrigineDErreur = "rendu" | "requete" | "mutation" | "promesse" | "exception";

/** La plateforme d'une erreur de l'app (`erreur_app_plateforme`). */
export type PlateformeDErreur = "android" | "ios" | "web";

/** L'issue d'une tentative de réception de la météo (`meteo_reception_statut`). */
export type StatutDeReception = "en_cours" | "reussie" | "quota" | "cle_refusee" | "delai" | "erreur" | "abandonnee";

/** L'état d'un passage d'un travail planifié (`cron.job_run_details.status`). */
export type StatutDePassage = "starting" | "running" | "sending" | "connecting" | "succeeded" | "failed";

/**
 * La santé technique de l'app, aux colonnes près. Les erreurs (`erreurs_app`) ne sont lues que par leurs colonnes de
 * diagnostic : ni le compte, ni le message, ni la pile, ni la route. L'app les efface au bout de 15 jours ; les
 * passages des travaux (`cron.job_run_details`) et les réceptions de la météo (`meteo_receptions`), au bout de 30.
 */
export type LignesSante = {
  /** `versionApp` : `<version>+<environnement>`, vide si l'app ne l'a pas renseignée. */
  erreurs: { recuLe: string; versionApp: string | null; plateforme: PlateformeDErreur; origine: OrigineDErreur }[];
  /**
   * Les travaux planifiés (`cron.job`) : leur nom, leur expression cron, et s'ils appellent une fonction du serveur
   * (calculé par la base : la commande elle-même n'est jamais rapatriée).
   */
  taches: { nom: string; planification: string; appelleUneFonction: boolean }[];
  passages: { nom: string; statut: StatutDePassage; debutLe: string }[];
  receptionsMeteo: { origine: "planifiee" | "a_la_demande"; statut: StatutDeReception; demandeeLe: string }[];
  /** La taille de la base (`pg_database_size`), en octets. */
  tailleBaseOctets: number;
};

/** Les dates sont des instants ISO 8601, tels que la base de l'app les rend ; un jour visé s'écrit AAAA-MM-JJ. */
export type LignesApp = {
  comptes: { id: string; creeLe: string }[];
  chevaux: {
    id: string;
    userId: string;
    modeDeVie: "pre" | "box";
    /** Vide si l'app ne l'a pas renseignée : un tel cheval n'est jamais compté tondu. */
    coupe: "pas_de_tonte" | "partielle" | "integrale" | null;
  }[];
  jetons: { userId: string; actives: boolean }[];
  envois: { id: string; userId: string; groupe: string; reel: boolean; passeLe: string }[];
  evaluations: { id: string; userId: string; confort: NiveauDeConfort; reponduLe: string }[];
  ecarts: { id: string; userId: string; motif: MotifDEcart; reponduLe: string }[];
  /** Le lieu d'un compte (un au plus) : sa commune, et le centre de la commune, tel que l'app l'enregistre. */
  lieux: { id: string; userId: string; codeInsee: string; nom: string; latitude: number; longitude: number }[];
  changementsPorte: { id: string; userId: string; origine: "choix" | "retrait_du_stock"; porteLe: string }[];
  couvertures: {
    id: string;
    userId: string;
    /** Vide pour une polaire, qui n'a pas de grammage. */
    grammage: number | null;
    polaire: boolean;
    type: "normale" | "high_neck" | "integrale";
    impermeable: boolean;
    usee: boolean;
    retireeLe: string | null;
    /** Le code de la marque dans l'app (`horseware`, `autre`…), vide si elle n'est pas renseignée. */
    marque: string | null;
    creeLe: string;
  }[];
  liners: { id: string; userId: string; couvertureId: string; grammage: number; retireeLe: string | null }[];
  conseils: {
    id: string;
    userId: string;
    chevalId: string;
    jourVise: string;
    calculeeLe: string;
    mentions: MentionDuConseil[];
  }[];
  sante: LignesSante;
};

export interface SourceApp {
  readonly nom: "app";
  lire(): Promise<LignesApp>;
}
