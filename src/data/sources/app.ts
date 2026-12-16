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

/** Les dates sont des instants ISO 8601, tels que la base de l'app les rend ; un jour visé s'écrit AAAA-MM-JJ. */
export type LignesApp = {
  comptes: { id: string; creeLe: string }[];
  chevaux: {
    id: string;
    userId: string;
    modeDeVie: "pre" | "box";
    coupe: "pas_de_tonte" | "partielle" | "integrale";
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
};

export interface SourceApp {
  readonly nom: "app";
  lire(): Promise<LignesApp>;
}
