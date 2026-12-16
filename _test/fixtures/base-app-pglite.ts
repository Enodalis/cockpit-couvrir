// Une base de l'app fictive, en mémoire (PGlite : Postgres compilé en WebAssembly, sans réseau). Elle reproduit le
// schéma `cockpit` que lit le rôle du cockpit : les quinze vues livrées par l'app (story s29), ici des tables de mêmes
// noms et mêmes colonnes. On y charge le jeu fictif ; jamais une donnée réelle.
import { PGlite } from "@electric-sql/pglite";
import type { Connexion, Requeteur } from "@/data/sources/connexion-postgres";
import type { LignesApp } from "@/data/sources/app";

/**
 * Le schéma `cockpit`, colonne par colonne, aux types de la base de l'app. Les colonnes sans `not null` peuvent être
 * vides dans la base de l'app : le lecteur les lit comme absentes, ou les écarte.
 */
const SCHEMA = `
create schema cockpit;
create table cockpit.users (id text not null, created_at timestamptz);
create table cockpit.chevaux (id text not null, user_id text not null, mode_de_vie text not null, coupe text);
create table cockpit.jetons_notifications (user_id text not null, actives boolean);
create table cockpit.envois_notifications (id text not null, user_id text not null, groupe text not null, reel boolean,
  passe_le timestamptz not null);
create table cockpit.evaluations (id text not null, user_id text not null, confort text not null,
  repondu_le timestamptz not null);
create table cockpit.ecarts_au_conseil (id text not null, user_id text not null, motif text not null,
  repondu_le timestamptz not null);
create table cockpit.etat_porte (id text not null, user_id text not null, origine text not null,
  porte_le timestamptz not null);
create table cockpit.couvertures (id text not null, user_id text not null, grammage smallint, polaire boolean,
  type text not null, impermeable boolean, usee boolean, retiree_le timestamptz, marque text, cree_le timestamptz not null);
create table cockpit.liners (id text not null, user_id text not null, couverture_id text not null, grammage smallint not null,
  retiree_le timestamptz);
create table cockpit.recommandations (id text not null, user_id text not null, cheval_id text not null,
  jour_vise date not null, calculee_le timestamptz not null, ce_que_l_app_dit jsonb);
create table cockpit.lieux (id text not null, user_id text not null, code_insee text, nom text, latitude double precision,
  longitude double precision);
create table cockpit.erreurs_app (recu_le timestamptz not null, version_app text, plateforme text not null,
  origine text not null);
create table cockpit.meteo_receptions (statut text not null, origine text not null, demandee_le timestamptz not null);
create table cockpit.job (jobid bigint not null, jobname text, schedule text not null, active boolean not null,
  command text not null);
create table cockpit.job_run_details (jobid bigint, status text, start_time timestamptz, end_time timestamptz);
`;

/** Remplit une table d'un coup, à partir d'un tableau d'objets aux noms des colonnes. */
async function remplir(db: PGlite, table: string, colonnes: string, lignes: object[]) {
  if (lignes.length === 0) return;
  await db.query(`insert into cockpit.${table} select * from jsonb_to_recordset($1::jsonb) as x(${colonnes})`, [
    JSON.stringify(lignes),
  ]);
}

/**
 * Une base de l'app en mémoire, remplie de ces lignes. `taches` : chaque tâche est active, sauf celles nommées dans
 * `inactives`. Le conseil porte ses mentions comme l'app les écrit, dans `ce_que_l_app_dit.mentions`.
 */
export async function baseAppFictive(
  lignes: LignesApp,
  { inactives = [] as string[], valeursVides = false } = {},
): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SCHEMA);
  await remplir(db, "users", "id text, created_at timestamptz", lignes.comptes.map((c) => ({ id: c.id, created_at: c.creeLe })));
  await remplir(
    db,
    "chevaux",
    "id text, user_id text, mode_de_vie text, coupe text",
    lignes.chevaux.map((c) => ({ id: c.id, user_id: c.userId, mode_de_vie: c.modeDeVie, coupe: c.coupe })),
  );
  await remplir(db, "jetons_notifications", "user_id text, actives boolean", lignes.jetons.map((j) => ({ user_id: j.userId, actives: j.actives })));
  await remplir(
    db,
    "envois_notifications",
    "id text, user_id text, groupe text, reel boolean, passe_le timestamptz",
    lignes.envois.map((e) => ({ id: e.id, user_id: e.userId, groupe: e.groupe, reel: e.reel, passe_le: e.passeLe })),
  );
  await remplir(
    db,
    "evaluations",
    "id text, user_id text, confort text, repondu_le timestamptz",
    lignes.evaluations.map((e) => ({ id: e.id, user_id: e.userId, confort: e.confort, repondu_le: e.reponduLe })),
  );
  await remplir(
    db,
    "ecarts_au_conseil",
    "id text, user_id text, motif text, repondu_le timestamptz",
    lignes.ecarts.map((e) => ({ id: e.id, user_id: e.userId, motif: e.motif, repondu_le: e.reponduLe })),
  );
  await remplir(
    db,
    "etat_porte",
    "id text, user_id text, origine text, porte_le timestamptz",
    lignes.changementsPorte.map((p) => ({ id: p.id, user_id: p.userId, origine: p.origine, porte_le: p.porteLe })),
  );
  await remplir(
    db,
    "couvertures",
    "id text, user_id text, grammage smallint, polaire boolean, type text, impermeable boolean, usee boolean, retiree_le timestamptz, marque text, cree_le timestamptz",
    // Une polaire n'a pas de grammage, dans l'app comme dans le cockpit.
    lignes.couvertures.map((c) => ({
      id: c.id,
      user_id: c.userId,
      grammage: c.grammage,
      polaire: c.polaire,
      type: c.type,
      impermeable: c.impermeable,
      usee: c.usee,
      retiree_le: c.retireeLe,
      marque: c.marque,
      cree_le: c.creeLe,
    })),
  );
  await remplir(
    db,
    "liners",
    "id text, user_id text, couverture_id text, grammage smallint, retiree_le timestamptz",
    lignes.liners.map((l) => ({ id: l.id, user_id: l.userId, couverture_id: l.couvertureId, grammage: l.grammage, retiree_le: l.retireeLe })),
  );
  await remplir(
    db,
    "recommandations",
    "id text, user_id text, cheval_id text, jour_vise date, calculee_le timestamptz, ce_que_l_app_dit jsonb",
    lignes.conseils.map((c) => ({
      id: c.id,
      user_id: c.userId,
      cheval_id: c.chevalId,
      jour_vise: c.jourVise,
      calculee_le: c.calculeeLe,
      ce_que_l_app_dit: { mentions: c.mentions, manque: null, a_verifier: null },
    })),
  );
  await remplir(
    db,
    "lieux",
    "id text, user_id text, code_insee text, nom text, latitude double precision, longitude double precision",
    lignes.lieux.map((l) => ({ id: l.id, user_id: l.userId, code_insee: l.codeInsee, nom: l.nom, latitude: l.latitude, longitude: l.longitude })),
  );
  const { sante } = lignes;
  await remplir(
    db,
    "erreurs_app",
    "recu_le timestamptz, version_app text, plateforme text, origine text",
    sante.erreurs.map((e) => ({ recu_le: e.recuLe, version_app: e.versionApp, plateforme: e.plateforme, origine: e.origine })),
  );
  await remplir(
    db,
    "meteo_receptions",
    "statut text, origine text, demandee_le timestamptz",
    sante.receptionsMeteo.map((r) => ({ statut: r.statut, origine: r.origine, demandee_le: r.demandeeLe })),
  );
  const jobids = new Map(sante.taches.map((t, i) => [t.nom, i + 1]));
  await remplir(
    db,
    "job",
    "jobid bigint, jobname text, schedule text, active boolean, command text",
    sante.taches.map((t) => ({
      jobid: jobids.get(t.nom),
      jobname: t.nom,
      schedule: t.planification,
      active: !inactives.includes(t.nom),
      command: t.appelleUneFonction ? "select net.http_post(url := 'https://exemple.invalid/x', body := '{}'::jsonb)" : "select 1",
    })),
  );
  await remplir(
    db,
    "job_run_details",
    "jobid bigint, status text, start_time timestamptz, end_time timestamptz",
    sante.passages.map((p) => ({ jobid: jobids.get(p.nom), status: p.statut, start_time: p.debutLe, end_time: p.debutLe })),
  );
  if (valeursVides) await ajouterValeursVides(db, lignes.comptes[0]?.id ?? "compte-fictif");
  return db;
}

/**
 * Des lignes aux colonnes facultatives vides, comme la base de l'app peut en rendre : un cheval sans coupe, un lieu sans
 * commune et un sans centre, une erreur sans version, une tâche sans nom et un passage sans état.
 */
async function ajouterValeursVides(db: PGlite, compte: string) {
  await db.query("insert into cockpit.chevaux values ('cheval-sans-coupe', $1, 'pre', null)", [compte]);
  await db.query(
    "insert into cockpit.lieux values ('lieu-sans-commune', $1, null, null, null, null), ('lieu-sans-centre', $1, '75056', 'Paris', null, null)",
    [compte],
  );
  await db.exec(`
    insert into cockpit.erreurs_app values ('2026-12-14T10:00:00Z', null, 'ios', 'requete');
    insert into cockpit.job values (99, null, '0 6 * * *', true, 'select 1');
    insert into cockpit.job_run_details values (99, null, '2026-12-14T09:00:00Z', null),
      (99, 'succeeded', '2026-12-14T10:00:00Z', '2026-12-14T10:00:01Z');
  `);
}

/** Les transactions ouvertes, dans l'ordre, avec leur mode : ce que les tests vérifient. */
export type JournalDesTransactions = string[];

/** Une connexion du cockpit branchée sur cette base en mémoire, au lieu du pooler de Supabase. */
export function connexionPGlite(db: PGlite, journal: JournalDesTransactions = []): Connexion {
  return {
    async transaction(mode, travail) {
      journal.push(mode);
      return db.transaction(async (tx) => {
        await tx.exec(mode === "lecture" ? "set transaction isolation level repeatable read, read only" : "set transaction read write");
        const requeteur: Requeteur = async (sql, parametres = []) =>
          (await tx.query<Record<string, unknown>>(sql, [...parametres])).rows;
        return travail(requeteur);
      });
    },
    async fermer() {},
  };
}
