// Couche données : les comptes « faits à la main » du critère 2 du lot 6 (« l'écran montre les mêmes chiffres qu'une
// requête faite à la main »). Des count(*) écrits ici sans rien reprendre du lecteur (src/data/sources/app-postgres.ts),
// sur les vues du rôle du cockpit, arrêtés aux bornes du relevé vérifié. `pnpm verifier:releve` les compare au dernier
// relevé et n'écrit que « égal » ou « différent » : aucune valeur ne sort.

import type { Connexion } from "./sources/connexion-postgres";

export type ComptesALaMain = {
  utilisateurs: number;
  utilisateursActifs: number;
  chevaux: number;
  utilisateursNotifsActives: number;
  notificationsEnvoyees: number;
  couvertures: number;
  usees: number;
  couverturesAjoutees: number;
  chevauxAuPre: number;
  chevauxTondus: number;
  communes: number;
};

/** Les instants (ISO) du relevé vérifié : sa fin, le début de sa fenêtre, et l'inscription la plus récente admise. */
export type BornesDuControle = { fin: string; debut: string; inscritAvant: string };

export type ControleDesComptes = { compter(bornes: BornesDuControle): Promise<ComptesALaMain> };

const DANS_LA_FENETRE = "between $2::timestamptz and $1::timestamptz";

/** $1 : la fin, $2 : le début de la fenêtre, $3 : l'inscription la plus récente admise. */
export const REQUETES_DE_CONTROLE: Record<keyof ComptesALaMain, string> = {
  utilisateurs: "select count(*) as n from cockpit.users where created_at <= $1::timestamptz",
  utilisateursActifs:
    "select count(distinct user_id) as n from (" +
    `select user_id from cockpit.evaluations where repondu_le ${DANS_LA_FENETRE} ` +
    `union select user_id from cockpit.ecarts_au_conseil where repondu_le ${DANS_LA_FENETRE} ` +
    `union select user_id from cockpit.etat_porte where origine = 'choix' and porte_le ${DANS_LA_FENETRE}` +
    ") as signes",
  chevaux: "select count(*) as n from cockpit.chevaux",
  utilisateursNotifsActives: "select count(distinct user_id) as n from cockpit.jetons_notifications where actives",
  notificationsEnvoyees: `select count(distinct groupe) as n from cockpit.envois_notifications where reel and passe_le ${DANS_LA_FENETRE}`,
  couvertures: "select count(*) as n from cockpit.couvertures where retiree_le is null",
  usees: "select count(*) as n from cockpit.couvertures where retiree_le is null and usee",
  couverturesAjoutees:
    "select count(*) as n from cockpit.couvertures c join cockpit.users u on u.id = c.user_id " +
    `where c.cree_le ${DANS_LA_FENETRE} and u.created_at < $3::timestamptz`,
  chevauxAuPre: "select count(*) as n from cockpit.chevaux where mode_de_vie = 'pre'",
  // Une coupe vide n'est jamais tondue ; un lieu sans commune, sans nom ou sans centre n'est pas sur la carte : les
  // mêmes valeurs vides que le lecteur écarte (src/data/sources/app-postgres.ts).
  chevauxTondus: "select count(*) as n from cockpit.chevaux where coupe in ('partielle', 'integrale')",
  communes:
    "select count(distinct code_insee) as n from cockpit.lieux " +
    "where code_insee is not null and nom is not null and latitude is not null and longitude is not null",
};

/** Les paramètres d'une requête, dans l'ordre de ses $n. */
function parametres(sql: string, { fin, debut, inscritAvant }: BornesDuControle): string[] {
  if (sql.includes("$3")) return [fin, debut, inscritAvant];
  if (sql.includes("$2")) return [fin, debut];
  if (sql.includes("$1")) return [fin];
  return [];
}

export function creerControleDesComptes(connexion: () => Connexion): ControleDesComptes {
  return {
    async compter(bornes) {
      // La connexion se crée dans le try : elle n'est fermée que si elle a été ouverte.
      let c: Connexion | null = null;
      try {
        c = connexion();
        return await c.transaction("lecture", async (requeteur) => {
          const comptes = {} as ComptesALaMain;
          for (const [nom, sql] of Object.entries(REQUETES_DE_CONTROLE) as [keyof ComptesALaMain, string][]) {
            const [ligne] = await requeteur(sql, parametres(sql, bornes));
            comptes[nom] = Number(ligne?.n);
          }
          return comptes;
        });
      } finally {
        await c?.fermer().catch(() => {});
      }
    },
  };
}
