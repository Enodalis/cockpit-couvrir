// Couche service : les règles de l'audience (lot 1) et la vue que lit l'écran. Fonctions pures : le moment du relevé
// arrive en paramètre, les lignes de l'app aussi.

import type { AudienceEnregistree, DepotReleves, InscriptionsDuJour } from "@/data/depot-releves";
import type { LignesApp } from "@/data/sources/app";
import { jourDeParis } from "./sante";

const JOUR = 86_400_000;
/** La fenêtre des chiffres d'activité, en jours avant le relevé. */
export const FENETRE_JOURS = 30;

/** L'audience au moment `maintenant` (AAAA-MM-JJTHH:MM:SS). */
export function calculerAudience(lignes: LignesApp, maintenant: string): AudienceEnregistree {
  const fin = Date.parse(maintenant);
  const debut = fin - FENETRE_JOURS * JOUR;
  const dansLaFenetre = (date: string) => {
    const instant = Date.parse(date);
    return instant >= debut && instant <= fin;
  };

  // Actif (approché) : un signe d'usage sur la fenêtre. L'app ne mesure pas l'activité ; on la déduit des
  // évaluations, des réponses au conseil et des changements de couverture faits par l'utilisateur.
  const actifs = new Set([
    ...lignes.evaluations.filter((e) => dansLaFenetre(e.reponduLe)).map((e) => e.userId),
    ...lignes.ecarts.filter((e) => dansLaFenetre(e.reponduLe)).map((e) => e.userId),
    ...lignes.changementsPorte
      .filter((p) => p.origine === "choix" && dansLaFenetre(p.porteLe))
      .map((p) => p.userId),
  ]);

  // Une notification partie vers plusieurs téléphones est une seule notification : on compte les groupes.
  const notificationsEnvoyees = new Set(
    lignes.envois.filter((e) => e.reel && dansLaFenetre(e.passeLe)).map((e) => e.groupe),
  );

  return {
    utilisateurs: lignes.comptes.length,
    utilisateursActifs: actifs.size,
    chevaux: lignes.chevaux.length,
    utilisateursNotifsActives: new Set(lignes.jetons.filter((j) => j.actives).map((j) => j.userId)).size,
    notificationsEnvoyees: notificationsEnvoyees.size,
  };
}

/** Les jours de comptes créés que garde chaque relevé : la plus longue période des évolutions. */
export const JOURS_D_INSCRIPTIONS = 90;

/** Le jour (AAAA-MM-JJ) à `decalage` jours de `jour`. */
function decaler(jour: string, decalage: number): string {
  const [a, m, j] = jour.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j + decalage)).toISOString().slice(0, 10);
}

/**
 * Les comptes créés chaque jour de Paris, sur les 90 jours qui finissent le jour du relevé `faitLe`
 * (AAAA-MM-JJTHH:MM:SS, heure de Paris), du plus ancien au plus récent, jours sans compte compris (lot 11). Un compte
 * supprimé n'est plus dans les lignes : il n'est pas compté.
 */
export function inscriptionsParJour(comptes: LignesApp["comptes"], faitLe: string): InscriptionsDuJour[] {
  const aujourdhui = faitLe.slice(0, 10);
  const jours = Array.from({ length: JOURS_D_INSCRIPTIONS }, (_, i) => decaler(aujourdhui, i - JOURS_D_INSCRIPTIONS + 1));
  const nombres = new Map(jours.map((j) => [j, 0]));
  for (const c of comptes) {
    const jour = jourDeParis(c.creeLe);
    const n = nombres.get(jour);
    if (n !== undefined) nombres.set(jour, n + 1);
  }
  return jours.map((jour) => ({ jour, nombre: nombres.get(jour) ?? 0 }));
}

/** Un chiffre tel que l'écran le montre : sa valeur, et s'il est approché. */
export type ChiffreVu = { valeur: number; approche: boolean };

/** L'audience du dernier relevé, prête pour l'écran : les rapports sont calculés ici, jamais dans l'écran. */
export type VueAudience = {
  faitLe: string;
  utilisateurs: ChiffreVu;
  utilisateursActifs: ChiffreVu;
  chevaux: ChiffreVu;
  chevauxParUtilisateur: number;
  notificationsActivees: ChiffreVu & { part: number };
  /** Notifications envoyées sur la fenêtre, par utilisateur qui les a activées. */
  notificationsEnvoyeesParUtilisateur: number;
};

const rapport = (a: number, b: number) => (b === 0 ? 0 : a / b);

export type ServiceAudience = { lire(): Promise<VueAudience | null> };

export function creerServiceAudience(depot: DepotReleves): ServiceAudience {
  return {
    async lire() {
      const dernier = await depot.dernier();
      if (!dernier) return null;
      const { releve, audience } = dernier;
      return {
        faitLe: releve.faitLe,
        utilisateurs: { valeur: audience.utilisateurs, approche: false },
        utilisateursActifs: { valeur: audience.utilisateursActifs, approche: true },
        chevaux: { valeur: audience.chevaux, approche: false },
        chevauxParUtilisateur: rapport(audience.chevaux, audience.utilisateurs),
        notificationsActivees: {
          valeur: audience.utilisateursNotifsActives,
          part: rapport(audience.utilisateursNotifsActives, audience.utilisateurs),
          approche: false,
        },
        notificationsEnvoyeesParUtilisateur: rapport(audience.notificationsEnvoyees, audience.utilisateursNotifsActives),
      };
    },
  };
}
