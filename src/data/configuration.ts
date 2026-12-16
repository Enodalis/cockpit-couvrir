// Couche données : la configuration du cockpit, lue dans l'environnement (lot 10). La démonstration est le mode par
// défaut : seule la valeur exacte « personnel » ouvre la version personnelle. Un oubli ou une faute de frappe montre
// donc le jeu fictif, avec sa mention, et jamais une tentative de lire la vraie base.
//
// Lot 6 : l'adresse de la base de l'app (le pooler de Supabase, rôle `cockpit_lecture`) se lit dans
// COCKPIT_APP_DB_URL, sans valeur par défaut. Absente, la source de l'app n'est pas branchée.

export type ModeDuCockpit = "demonstration" | "personnel";

export type Configuration = { mode: ModeDuCockpit; appDbUrl: string | null };

export function lireConfiguration(env: Record<string, string | undefined> = process.env): Configuration {
  const appDbUrl = env.COCKPIT_APP_DB_URL?.trim() ? env.COCKPIT_APP_DB_URL : null;
  return { mode: env.COCKPIT_MODE === "personnel" ? "personnel" : "demonstration", appDbUrl };
}
