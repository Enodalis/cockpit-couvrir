// Couche données : ce que le relevé lit dans les rapports d'analyse d'App Store Connect (lot 7), aux colonnes près. Des
// lignes de rapport, telles qu'Apple les publie jour par jour : aucune ne désigne un utilisateur. Les compter est une
// règle de service (src/services/stores.ts).
//
// Deux implémentations : le jeu fictif (src/data/fictif/app-store-fictive.ts) et le lecteur d'App Store Connect
// (src/data/sources/app-store-connect.ts).

/** Une ligne du rapport « App Store Discovery and Engagement » (Standard) : un événement sur une page, un jour. */
export type LigneDeDecouverte = {
  /** Le jour (AAAA-MM-JJ). */
  date: string;
  /** « Impression », « Page view », « Tap »… tel qu'Apple l'écrit. */
  evenement: string;
  /** « Product page », « Store sheet »… */
  typeDePage: string;
  comptes: number;
  comptesUniques: number;
};

/** Une ligne du rapport « App Store Downloads » (Standard). */
export type LigneDeTelechargement = {
  date: string;
  /** « First-time download », « Redownload »… */
  typeDeTelechargement: string;
  /** La page d'où le téléchargement est parti (« Product page », « Search »…). */
  typeDePage: string;
  comptes: number;
};

/** Une ligne du rapport « App Crashes ». Apple ne publie pas un jour où moins de 5 utilisateurs sont concernés. */
export type LigneDePlantages = { date: string; version: string; plantages: number };

/** Les lignes des trois rapports, pour les jours lus ; un jour qu'Apple n'a pas publié n'a aucune ligne. */
export type LignesAppStore = {
  decouverte: LigneDeDecouverte[];
  telechargements: LigneDeTelechargement[];
  plantages: LigneDePlantages[];
};

export interface SourceAppStore {
  readonly nom: "app_store";
  /** Les lignes des jours à partir de `depuis` (AAAA-MM-JJ) compris. */
  lire(depuis: string): Promise<LignesAppStore>;
}

/** Les trois rapports que le relevé lit, par leur rôle. */
export type RapportLu = "decouverte" | "telechargements" | "plantages";

/** L'état de la demande de rapports continue de l'app, et les rapports qu'elle publie. */
export type EtatDeLaDemande = {
  demande: "active" | "arretee" | "absente";
  rapports: Record<RapportLu, boolean>;
};

/** Ce que la vérification de la propriétaire lit (pnpm verifier:appstore) : la demande, puis les lignes. */
export interface InspectionAppStore extends SourceAppStore {
  inspecter(): Promise<EtatDeLaDemande>;
}

/** La demande de rapports continue, faite une fois (pnpm appstore:demander) : une écriture dans App Store Connect. */
export interface DemandeurDeRapports {
  demander(): Promise<"creee" | "existante">;
}
