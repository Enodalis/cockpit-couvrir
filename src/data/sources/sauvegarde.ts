// Couche données : le lecteur du reçu de la sauvegarde (lot 9). Après chaque tirage, le NAS envoie au VPS un reçu en
// `clé=valeur` ; une unité systemd en fait une copie lisible par le cockpit (deploiement/copier-recu.sh). Le lecteur
// n'en garde que deux clés : le moment du reçu (`recu_le`) et le fichier écrit sur le NAS (`fichier`, horodaté en UTC,
// ou `aucun` quand le tirage n'a rien écrit). Les autres clés sont ignorées : le reçu appartient à la chaîne de
// sauvegarde, qui peut en ajouter. Le chemin de la copie se lit dans COCKPIT_RECU_SAUVEGARDE (configuration.ts).
//
// Revue de sécurité : la copie s'ouvre sans suivre de lien symbolique et sans attendre (un tube nommé ne bloque pas),
// elle doit être un fichier ordinaire, et 4 097 octets au plus en sont lus.

import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { ErreurAffichable } from "@/lib/erreurs";

/** Un reçu lu : deux instants UTC, au format AAAA-MM-JJTHH:MM:SSZ ; `fichierLe` est vide quand le tirage n'a rien écrit. */
export type RecuDeSauvegarde = { recuLe: string; fichierLe: string | null };

export interface SourceSauvegarde {
  lire(): Promise<RecuDeSauvegarde>;
}

/** La taille la plus grande d'un reçu, celle qu'accepte la chaîne de sauvegarde : 4 Kio. */
export const TAILLE_MAX_DU_RECU = 4096;

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const NOM_DU_FICHIER = /^couvrir-(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z\.sql\.gz\.age$/;

const refus = (raison: string) => new ErreurAffichable(`Le reçu de la sauvegarde est mal formé : ${raison}.`);

/** Lit le texte d'un reçu ; lève une erreur au premier écart sur les deux clés lues. */
export function lireRecu(texte: string): RecuDeSauvegarde {
  const valeurs = new Map<string, string>();
  for (const ligne of texte.split(/\r?\n/)) {
    if (ligne === "") continue;
    const egal = ligne.indexOf("=");
    if (egal < 1) throw refus("une ligne sans clé");
    const cle = ligne.slice(0, egal);
    if (cle !== "recu_le" && cle !== "fichier") continue;
    if (valeurs.has(cle)) throw refus(`la clé ${cle} en double`);
    valeurs.set(cle, ligne.slice(egal + 1));
  }

  const recuLe = valeurs.get("recu_le");
  const fichier = valeurs.get("fichier");
  if (recuLe === undefined) throw refus("sans recu_le");
  if (fichier === undefined) throw refus("sans fichier");
  if (!INSTANT.test(recuLe)) throw refus("recu_le n'est pas un instant UTC");
  if (fichier === "aucun") return { recuLe, fichierLe: null };
  const m = NOM_DU_FICHIER.exec(fichier);
  if (!m) throw refus("le nom du fichier n'est pas celui d'une copie");
  return { recuLe, fichierLe: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` };
}

/** Un fichier qui n'en est pas un (dossier, tube, périphérique) : refusé. */
class PasUnFichier extends Error {}

/**
 * Lit au plus `max` octets d'un fichier ordinaire, sans suivre de lien symbolique (O_NOFOLLOW : un lien donne ELOOP)
 * et sans attendre (O_NONBLOCK : un tube nommé est ouvert sans écrivain, puis refusé).
 */
export async function lireSansSuivreDeLien(chemin: string, max: number): Promise<Buffer> {
  const fichier = await open(chemin, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    if (!(await fichier.stat()).isFile()) throw new PasUnFichier();
    const tampon = Buffer.alloc(max);
    let lus = 0;
    while (lus < max) {
      const { bytesRead } = await fichier.read(tampon, lus, max - lus, null);
      if (bytesRead === 0) break;
      lus += bytesRead;
    }
    return tampon.subarray(0, lus);
  } finally {
    await fichier.close();
  }
}

/** La source qui lit la copie du reçu sur le disque du VPS. `lireFichier` est remplacé dans les tests. */
export function creerSourceSauvegardeFichier({
  chemin,
  lireFichier = (c) => lireSansSuivreDeLien(c, TAILLE_MAX_DU_RECU + 1),
}: {
  chemin: string;
  lireFichier?: (chemin: string) => Promise<Buffer>;
}): SourceSauvegarde {
  return {
    async lire() {
      let contenu: Buffer;
      try {
        contenu = await lireFichier(chemin);
      } catch (erreur) {
        if (erreur instanceof PasUnFichier) throw new ErreurAffichable("Le reçu de la sauvegarde n’est pas un fichier ordinaire.");
        const code = (erreur as NodeJS.ErrnoException).code;
        if (code === "ENOENT") throw new ErreurAffichable("Le reçu de la sauvegarde est absent.");
        // Le message du système porterait le chemin : seul son code est gardé.
        const codeSur = typeof code === "string" && /^[A-Z0-9_]{1,32}$/.test(code) ? code : "erreur inconnue";
        throw new ErreurAffichable(`Le reçu de la sauvegarde est illisible (${codeSur}).`);
      }
      if (contenu.length > TAILLE_MAX_DU_RECU) throw new ErreurAffichable("Le reçu de la sauvegarde dépasse 4 Kio.");
      return lireRecu(contenu.toString("utf8"));
    },
  };
}
