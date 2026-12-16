// Couche service : les règles de l'audience (lot 1) et la vue que lit l'écran. Fonctions pures : le moment du relevé
// arrive en paramètre, les lignes de l'app aussi.

import type { AudienceEnregistree, DepotReleves } from "@/data/depot-releves";
import type { LignesApp } from "@/data/sources/app";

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
