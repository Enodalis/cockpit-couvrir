// Couche données : la configuration du cockpit, lue dans l'environnement (lot 10). La démonstration est le mode par
// défaut : seule la valeur exacte « personnel » ouvre la version personnelle. Un oubli ou une faute de frappe montre
// donc le jeu fictif, avec sa mention, et jamais une tentative de lire la vraie base.
//
// Lot 6 : l'adresse de la base de l'app (le pooler de Supabase, rôle `cockpit_lecture`) se lit dans
// COCKPIT_APP_DB_URL, sans valeur par défaut. Absente, la source de l'app n'est pas branchée.
//
// Lot 9 : sur le VPS, le chemin de la copie du reçu de la sauvegarde (COCKPIT_RECU_SAUVEGARDE) et celui de la copie de
// la base faite après chaque relevé (COCKPIT_COPIE_DB), sans valeur par défaut. Les unités systemd les posent.

export type ModeDuCockpit = "demonstration" | "personnel";

export type Configuration = {
  mode: ModeDuCockpit;
  appDbUrl: string | null;
  recuSauvegarde: string | null;
  copieDb: string | null;
};

/** La valeur d'une variable, ou rien quand elle est absente ou blanche. */
const valeur = (texte: string | undefined) => (texte?.trim() ? texte : null);

export function lireConfiguration(env: Record<string, string | undefined> = process.env): Configuration {
  return {
    mode: env.COCKPIT_MODE === "personnel" ? "personnel" : "demonstration",
    appDbUrl: valeur(env.COCKPIT_APP_DB_URL),
    recuSauvegarde: valeur(env.COCKPIT_RECU_SAUVEGARDE),
    copieDb: valeur(env.COCKPIT_COPIE_DB),
  };
}
