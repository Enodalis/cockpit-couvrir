// Couche données : les deux contrôles que la propriétaire lance sur la vraie base (lot 6). Ici, jamais sur la vraie
// base : sur PGlite en mémoire, remplie du jeu fictif, avec un rôle aux droits de `cockpit_lecture`.
//  - les comptes faits à la main (critère 2) : des count(*) écrits sans rien reprendre du lecteur ;
//  - les essais du rôle (critère 1) : une écriture et une lecture des e-mails doivent être refusées.
import type { PGlite } from "@electric-sql/pglite";
import { describe, expect, it, vi } from "vitest";
import { REQUETES_DE_CONTROLE, creerControleDesComptes } from "@/data/controle-des-comptes";
import { ESSAIS_DU_ROLE, creerControleDuRole } from "@/data/controle-du-role";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";
import { creerSourceAppPostgres } from "@/data/sources/app-postgres";
import type { Connexion, Requeteur } from "@/data/sources/connexion-postgres";
import { creerServiceReleve, sourceDeLApp, sourceNonBranchee } from "@/services/releve";
import { creerServiceVerification } from "@/services/verification";
import { baseAppFictive, connexionPGlite } from "../fixtures/base-app-pglite";

vi.setConfig({ testTimeout: 60_000 });

const MAINTENANT = "2026-12-15T06:00:00";

describe("les comptes faits à la main", () => {
  it("ne sont que des select sur le schéma cockpit, sans e-mail", () => {
    for (const [nom, sql] of Object.entries(REQUETES_DE_CONTROLE)) {
      expect(sql, nom).toMatch(/^select count\(/);
      expect(sql, nom).not.toMatch(/\*\)?\s*from\s+(?!cockpit\.)|email|\bpublic\.|\bauth\./i);
    }
  });

  it("comptent sur la base fictive, aux bornes données, dans une transaction en lecture seule", async () => {
    const lignes = await creerSourceAppFictive({ graine: 2026, maintenant: () => MAINTENANT }).lire();
    const db = await baseAppFictive(lignes);
    const journal: string[] = [];
    const comptes = await creerControleDesComptes(() => connexionPGlite(db, journal)).compter({
      fin: "2026-12-15T05:00:00.000Z",
      debut: "2026-11-15T05:00:00.000Z",
      inscritAvant: "2026-12-08T05:00:00.000Z",
    });
    await db.close();
    expect(journal).toEqual(["lecture"]);
    expect(comptes.utilisateurs).toBe(lignes.comptes.length);
    expect(comptes.chevaux).toBe(lignes.chevaux.length);
    expect(comptes.communes).toBe(new Set(lignes.lieux.map((l) => l.codeInsee)).size);
    expect(Object.values(comptes).every((n) => Number.isInteger(n) && n >= 0)).toBe(true);
  });
});

describe("la vérification du relevé sur la base fictive (critère 2, de bout en bout)", () => {
  it("dit « égal » pour chaque chiffre : le relevé lu par le vrai lecteur et les comptes faits à la main concordent", async () => {
    const lignes = await creerSourceAppFictive({ graine: 2026, maintenant: () => MAINTENANT, historique: 90 }).lire();
    const db = await baseAppFictive(lignes);
    const depot = creerDepotEnMemoire();
    const connexion = () => connexionPGlite(db);
    await creerServiceReleve({
      depot,
      sources: [sourceDeLApp(creerSourceAppPostgres({ connexion, maintenant: () => MAINTENANT })), sourceNonBranchee("sauvegarde")],
      maintenant: () => MAINTENANT,
    }).relever();
    const verification = await creerServiceVerification({
      depot,
      controleDesComptes: creerControleDesComptes(connexion),
      controleDuRole: null,
    }).verifierReleve();
    await db.close();
    if (verification.etat !== "verifie") throw new Error(`vérification attendue : ${verification.etat}`);
    expect(verification.chiffres.filter((c) => !c.egal)).toEqual([]);
    expect(verification.chiffres).toHaveLength(11);
  });

  it("concorde aussi avec des valeurs vides : le lecteur et les comptes à la main les écartent de la même façon", async () => {
    const lignes = await creerSourceAppFictive({ graine: 2026, maintenant: () => MAINTENANT }).lire();
    const db = await baseAppFictive(lignes, { valeursVides: true });
    const depot = creerDepotEnMemoire();
    const connexion = () => connexionPGlite(db);
    await creerServiceReleve({
      depot,
      sources: [sourceDeLApp(creerSourceAppPostgres({ connexion, maintenant: () => MAINTENANT })), sourceNonBranchee("sauvegarde")],
      maintenant: () => MAINTENANT,
    }).relever();
    const verification = await creerServiceVerification({
      depot,
      controleDesComptes: creerControleDesComptes(connexion),
      controleDuRole: null,
    }).verifierReleve();
    await db.close();
    if (verification.etat !== "verifie") throw new Error(`vérification attendue : ${verification.etat}`);
    expect(verification.chiffres.filter((c) => !c.egal)).toEqual([]);
  });
});

describe("la connexion des deux contrôles", () => {
  it("se crée dans le try : une connexion impossible à créer rend son erreur, sans fermer une connexion absente", async () => {
    const impossible = () => {
      throw new Error("adresse illisible");
    };
    const bornes = { fin: "2026-12-15T05:00:00.000Z", debut: "2026-11-15T05:00:00.000Z", inscritAvant: "2026-12-08T05:00:00.000Z" };
    await expect(creerControleDesComptes(impossible).compter(bornes)).rejects.toThrow("adresse illisible");
    await expect(creerControleDuRole(impossible).essayer()).rejects.toThrow("adresse illisible");
  });

  it("se ferme après une erreur de lecture", async () => {
    const journal: string[] = [];
    const enEchec: Connexion = {
      transaction: async () => Promise.reject(Object.assign(new Error("refus"), { code: "42501" })),
      fermer: async () => {
        journal.push("fermeture");
      },
    };
    const bornes = { fin: "2026-12-15T05:00:00.000Z", debut: "2026-11-15T05:00:00.000Z", inscritAvant: "2026-12-08T05:00:00.000Z" };
    await expect(creerControleDesComptes(() => enEchec).compter(bornes)).rejects.toThrow("refus");
    await creerControleDuRole(() => enEchec).essayer();
    expect(journal).toEqual(["fermeture", "fermeture"]);
  });
});

/** Le rôle du cockpit tel que l'app l'a créé : `usage` sur `cockpit`, `select` sur ses tables, rien d'autre. */
async function avecRoleDuCockpit(db: PGlite) {
  await db.exec(`
    create schema auth; create table auth.users (id text, email text);
    create table public.chevaux (id text, user_id text, nom text);
    create role cockpit_lecture nologin;
    grant usage on schema cockpit to cockpit_lecture;
    grant select on all tables in schema cockpit to cockpit_lecture;
  `);
}

/** Une connexion qui joue chaque transaction sous le rôle du cockpit, comme une session ouverte avec lui. */
function connexionSousLeRole(db: PGlite): Connexion {
  const base = connexionPGlite(db);
  return {
    transaction: (mode, travail) =>
      base.transaction(mode, async (requeteur) => {
        await requeteur("set local role cockpit_lecture");
        return travail(requeteur);
      }),
    fermer: base.fermer,
  };
}

describe("les essais du rôle", () => {
  it("tentent une écriture et des lectures interdites, et une lecture permise", () => {
    expect(ESSAIS_DU_ROLE.map((e) => [e.essai, e.attendu])).toEqual([
      ["Écriture dans cockpit.users", "refusée"],
      ["Écriture dans public.chevaux", "refusée"],
      ["Lecture de auth.users.email", "refusée"],
      ["Lecture de cockpit.users.email", "refusée"],
      ["Lecture de public.chevaux", "refusée"],
      ["Lecture de cockpit.users", "acceptée"],
    ]);
  });

  it("ne tiennent un refus pour conforme que sur un manque de droits (42501), ou une colonne absente pour l'e-mail des vues", () => {
    const codes = Object.fromEntries(ESSAIS_DU_ROLE.map((e) => [e.essai, e.refusConformes]));
    expect(codes["Écriture dans cockpit.users"]).toEqual(["42501"]);
    expect(codes["Lecture de auth.users.email"]).toEqual(["42501"]);
    expect(codes["Lecture de cockpit.users.email"]).toEqual(["42501", "42703"]);
  });

  it("sous les droits du rôle, refusent l'écriture et les e-mails, et laissent lire les vues", async () => {
    const db = await baseAppFictive(await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire());
    await avecRoleDuCockpit(db);
    const { essais, aucuneColonneDEmail } = await creerControleDuRole(() => connexionSousLeRole(db)).essayer();
    const comptes = await db.query<{ n: number }>("select count(*)::int as n from cockpit.users");
    await db.close();
    expect(essais.map(({ essai, issue, code }) => [essai, issue, code])).toEqual([
      ["Écriture dans cockpit.users", "refusée", "42501"],
      ["Écriture dans public.chevaux", "refusée", "42501"],
      ["Lecture de auth.users.email", "refusée", "42501"],
      ["Lecture de cockpit.users.email", "refusée", "42703"],
      ["Lecture de public.chevaux", "refusée", "42501"],
      ["Lecture de cockpit.users", "acceptée", null],
    ]);
    expect(aucuneColonneDEmail).toBe(true);
    // Une écriture acceptée par erreur n'aurait rien laissé : chaque essai est annulé.
    expect(comptes.rows[0].n).toBeGreaterThan(0);
  });

  it("voient une colonne d'e-mail dans une vue du schéma cockpit, sans en rendre le nom ni la valeur", async () => {
    const db = await baseAppFictive(await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire());
    await avecRoleDuCockpit(db);
    await db.exec(`
      create view cockpit.profils as select id, 'personne@example.com'::text as adresse_mail from cockpit.users;
      grant select on cockpit.profils to cockpit_lecture;
    `);
    const resultat = await creerControleDuRole(() => connexionSousLeRole(db)).essayer();
    await db.close();
    expect(resultat.aucuneColonneDEmail).toBe(false);
    expect(JSON.stringify(resultat)).not.toMatch(/adresse_mail|example\.com/);
  });

  it("annulent chaque essai, même accepté, et ne rendent jamais une valeur lue", async () => {
    const vu: string[] = [];
    const toutPermis: Requeteur = async (sql) => {
      vu.push(sql);
      return [{ email: "ne-doit-pas-sortir@example.com" }];
    };
    const resultat = await creerControleDuRole(() => ({
      transaction: async (mode, travail) => {
        vu.push(`transaction ${mode}`);
        return travail(toutPermis);
      },
      fermer: async () => {},
    })).essayer();
    expect(resultat.essais.every((i) => i.issue === "acceptée" && i.code === null)).toBe(true);
    // Une réponse illisible au contrôle des colonnes n'est ni « oui » ni « non ».
    expect(resultat.aucuneColonneDEmail).toBeNull();
    expect(JSON.stringify(resultat)).not.toContain("example.com");
    expect(vu.filter((v) => v.startsWith("transaction"))).toEqual([...Array(6).fill("transaction ecriture"), "transaction lecture"]);
  });
});
