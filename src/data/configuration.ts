// Couche données : la configuration du cockpit, lue dans l'environnement (lot 10). La démonstration est le mode par
// défaut : seule la valeur exacte « personnel » ouvre la version personnelle. Un oubli ou une faute de frappe montre
// donc le jeu fictif, avec sa mention, et jamais une tentative de lire la vraie base.

export type ModeDuCockpit = "demonstration" | "personnel";

export type Configuration = { mode: ModeDuCockpit };

export function lireConfiguration(env: Record<string, string | undefined> = process.env): Configuration {
  return { mode: env.COCKPIT_MODE === "personnel" ? "personnel" : "demonstration" };
}
