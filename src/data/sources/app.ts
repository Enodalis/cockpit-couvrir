// Couche données : ce que le relevé lit dans la base de l'app, aux colonnes près. Jamais une adresse e-mail : les
// comptes ne sont connus que par leur identifiant et leur date de création. Ces lignes ne quittent pas le relevé :
// seuls des comptes agrégés sont écrits dans la base du cockpit.
//
// Deux implémentations : le jeu fictif (src/data/fictif/), et le lecteur de la vraie base au lot 6.

/** Les dates sont des instants ISO 8601, tels que la base de l'app les rend. */
export type LignesApp = {
  comptes: { id: string; creeLe: string }[];
  chevaux: { id: string; userId: string }[];
  jetons: { userId: string; actives: boolean }[];
  envois: { id: string; userId: string; groupe: string; reel: boolean; passeLe: string }[];
  evaluations: { id: string; userId: string; reponduLe: string }[];
  ecarts: { id: string; userId: string; reponduLe: string }[];
  changementsPorte: { id: string; userId: string; origine: "choix" | "retrait_du_stock"; porteLe: string }[];
};

export interface SourceApp {
  readonly nom: "app";
  lire(): Promise<LignesApp>;
}
