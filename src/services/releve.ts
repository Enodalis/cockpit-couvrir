// Couche service : l'orchestration du relevé. Sans React, sans base, sans réseau : le dépôt, les sources et l'heure
// arrivent en paramètre. Chaque source est relevée à part : l'échec de l'une est enregistré (source, date, message) et
// n'empêche pas les autres ; une source sans accès est « non branchée ». Les lignes lues restent en mémoire le temps du
// calcul ; seuls des agrégats sont écrits.

import type { ContenuDuReleve, DepotReleves, EtatEnregistre, NomDeSource } from "@/data/depot-releves";
import type { SourceApp } from "@/data/sources/app";
import { calculerAudience, inscriptionsParJour } from "./audience";
import { calculerMonetisation } from "./monetisation";
import { calculerSante } from "./sante";

/** Ce qu'une source apporte au relevé, une fois ses lignes calculées. */
export type PartieDuReleve = Omit<ContenuDuReleve, "etats">;

/**
 * Une erreur dont le message est une phrase fixe, écrite par un service, que la commande peut répéter telle quelle.
 * Tout autre message (celui d'un pilote, d'un fichier) peut nommer un chemin, une adresse ou un jeton : il ne sort pas.
 */
export class ErreurAffichable extends Error {}

/** Une source du relevé : `relever` est absent quand elle n'est pas branchée (aucun accès configuré). */
export type SourceDuReleve = { nom: NomDeSource; relever: ((faitLe: string) => Promise<PartieDuReleve>) | null };

/** La base de l'app : l'audience, la monétisation et la santé technique. */
export function sourceDeLApp(source: SourceApp): SourceDuReleve {
  return {
    nom: "app",
    async relever(faitLe) {
      const lignes = await source.lire();
      return {
        audience: calculerAudience(lignes, faitLe),
        inscriptions: inscriptionsParJour(lignes.comptes, faitLe),
        monetisation: calculerMonetisation(lignes, faitLe),
        sante: calculerSante(lignes.sante, faitLe),
      };
    },
  };
}

/** Une source qui n'a pas encore d'accès. */
export const sourceNonBranchee = (nom: NomDeSource): SourceDuReleve => ({ nom, relever: null });

/** La longueur d'un message d'échec gardé dans la base du cockpit. */
const LONGUEUR_DU_MESSAGE = 200;

export type EtatDeSource =
  | { nom: NomDeSource; etat: "relevée" }
  | { nom: NomDeSource; etat: "non branchée" }
  | { nom: NomDeSource; etat: "en échec"; message: string };

export type ResultatDuReleve = { faitLe: string; sources: EtatDeSource[] };

export type DependancesDuReleve = {
  depot: DepotReleves;
  sources: SourceDuReleve[];
  /** Le moment présent, au format AAAA-MM-JJTHH:MM:SS. */
  maintenant: () => string;
};

export type ServiceReleve = { relever(): Promise<ResultatDuReleve> };

export function creerServiceReleve({ depot, sources, maintenant }: DependancesDuReleve): ServiceReleve {
  return {
    async relever() {
      const faitLe = maintenant();
      const issues = await Promise.all(
        sources.map(async ({ nom, relever }) => {
          if (!relever) return { nom, etat: "non_branchee" as const, partie: {} };
          try {
            return { nom, etat: "relevee" as const, partie: await relever(faitLe) };
          } catch (erreur) {
            const message = (erreur instanceof Error ? erreur.message : String(erreur)).slice(0, LONGUEUR_DU_MESSAGE);
            return { nom, etat: "en_echec" as const, message, partie: {} };
          }
        }),
      );

      const etats: EtatEnregistre[] = issues.map((i) => ({
        source: i.nom,
        etat: i.etat,
        message: i.etat === "en_echec" ? i.message : null,
      }));
      // Les stores se réunissent : chacun apporte les siens, sans effacer ceux d'un autre (lots 7 et 8).
      const stores = Object.assign({}, ...issues.map((i) => (i.partie as PartieDuReleve).stores ?? {}));
      const contenu: ContenuDuReleve = Object.assign({ etats }, ...issues.map((i) => i.partie));
      await depot.enregistrer(faitLe, Object.keys(stores).length > 0 ? { ...contenu, stores } : contenu);

      return {
        faitLe,
        sources: issues.map((i): EtatDeSource => {
          if (i.etat === "en_echec") return { nom: i.nom, etat: "en échec", message: i.message };
          return { nom: i.nom, etat: i.etat === "relevee" ? "relevée" : "non branchée" };
        }),
      };
    },
  };
}
