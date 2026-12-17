// Couche données : le fichier du compte de service Google (lot 8), rangé hors du dépôt, au chemin de
// GOOGLE_SERVICE_ACCOUNT_PATH. Il est lu au relevé, jamais écrit, jamais affiché : une erreur ne répète ni son chemin ni
// son contenu. Le champ de l'adresse est celui que Google écrit dans ce fichier (`client_` suivi de l'adresse) : c'est
// l'adresse du compte de service, jamais celle d'un utilisateur. Ce module vit hors de src/data/sources/, où le mot est
// proscrit (contrôle de .claude/rules/donnees.md : la lecture de l'app ne touche jamais une adresse).

import { readFile } from "node:fs/promises";
import { ErreurGoogle } from "./jeton-google";

/** Ce que le relevé garde du fichier : l'adresse du compte de service et sa clé privée (PEM). */
export type CompteDeService = { adresse: string; cle: string };

/** Lit le texte du fichier JSON téléchargé dans Google Cloud. */
export function lireCompteDeService(texte: string): CompteDeService {
  let fichier: { client_email?: unknown; private_key?: unknown };
  try {
    fichier = JSON.parse(texte);
  } catch {
    throw new ErreurGoogle("fichier_illisible");
  }
  const adresse = fichier?.client_email, cle = fichier?.private_key;
  if (typeof adresse !== "string" || !adresse || typeof cle !== "string" || !cle) throw new ErreurGoogle("fichier_illisible");
  return { adresse, cle };
}

/** Charge le fichier au chemin donné. */
export async function chargerCompteDeService(
  chemin: string,
  lire: (chemin: string) => Promise<string> = (c) => readFile(c, "utf8"),
): Promise<CompteDeService> {
  let texte: string;
  try {
    texte = await lire(chemin);
  } catch {
    throw new ErreurGoogle("fichier_illisible");
  }
  return lireCompteDeService(texte);
}
