// Couche service : la sauvegarde de la base de l'app sur le NAS (lot 9). Le relevé lit le reçu du dernier tirage et
// l'écrit à l'heure de Paris ; l'écran lit la date du dernier fichier écrit sur le NAS. Le reçu ne nomme que le fichier
// du dernier tirage, ou aucun : quand ce tirage n'a rien écrit, la date vient du dernier relevé qui en a vu un. Fonctions
// pures : le reçu et l'historique arrivent en paramètre.

import type { AvecReleve, DepotReleves, SauvegardeEnregistree } from "@/data/depot-releves";
import type { SourceSauvegarde } from "@/data/sources/sauvegarde";
import { aParis } from "@/lib/horloge";
import type { SourceDuReleve } from "./releve";

/** La source « sauvegarde » du relevé : le reçu du dernier tirage, ses instants à l'heure de Paris. */
export function sourceDeLaSauvegarde(source: SourceSauvegarde): SourceDuReleve {
  return {
    nom: "sauvegarde",
    async relever() {
      const { recuLe, fichierLe } = await source.lire();
      return { sauvegarde: { recuLe: aParis(recuLe), fichierLe: fichierLe ? aParis(fichierLe) : null } };
    },
  };
}

/** Ce que l'écran montre de la sauvegarde. Les moments sont à l'heure de Paris (AAAA-MM-JJTHH:MM:SS). */
export type VueSauvegarde = {
  /** Le dernier fichier écrit sur le NAS qu'un reçu a nommé, ou rien si aucun n'en a nommé. */
  derniere: string | null;
  /** Le dernier reçu lu. */
  dernierRecu: string;
  /** Le premier reçu lu : depuis quand le cockpit regarde. */
  premierRecu: string;
  /** Le dernier tirage n'a écrit aucun fichier. */
  tirageVide: boolean;
};

/** La vue, d'après le reçu lu à chaque relevé (du plus ancien au plus récent) ; rien tant qu'aucun n'a été lu. */
export function vueDeLaSauvegarde(historique: AvecReleve<SauvegardeEnregistree>[]): VueSauvegarde | null {
  const dernier = historique.at(-1);
  if (!dernier) return null;
  const avecFichier = historique.filter((s) => s.fichierLe !== null).at(-1);
  return {
    derniere: avecFichier?.fichierLe ?? null,
    dernierRecu: dernier.recuLe,
    premierRecu: historique[0].recuLe,
    tirageVide: dernier.fichierLe === null,
  };
}

export type ServiceSauvegarde = { lire(): Promise<VueSauvegarde | null> };

export function creerServiceSauvegarde(depot: DepotReleves): ServiceSauvegarde {
  return {
    async lire() {
      return vueDeLaSauvegarde(await depot.sauvegardes());
    },
  };
}
