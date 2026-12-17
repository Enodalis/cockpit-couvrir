// Couche données : la connexion à la base de l'app par le client `postgres` (lot 6), essayée pour de vrai : une base
// PGlite servie sur un port local par `@electric-sql/pglite-socket`, remplie du jeu fictif, derrière un relais TLS
// (_test/fixtures/tls.ts) dont le certificat est signé par une autorité tirée pour le test. Jamais la vraie base.
//  - en lecture, la transaction est en lecture seule et en lecture répétable, avec ses délais ;
//  - une écriture y est refusée par la base (25006) ;
//  - une seule connexion à la fois, fermée après une lecture réussie comme après une erreur ;
//  - TLS toujours : vérifié avec le certificat racine (COCKPIT_APP_DB_CA), chiffré sans lui, jamais en clair.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { afterEach, describe, expect, it, vi } from "vitest";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";
import { creerSourceAppPostgres } from "@/data/sources/app-postgres";
import { connexionPostgres, etatTls, reglageTls } from "@/data/sources/connexion-postgres";
import { baseAppFictive } from "../../fixtures/base-app-pglite";
import { autoriteFictive, certificatDeServeur, relaisTls } from "../../fixtures/tls";

vi.setConfig({ testTimeout: 60_000 });

const MAINTENANT = "2026-12-15T06:00:00";
const AUTORITE = autoriteFictive();
const SERVEUR_LOCALHOST = certificatDeServeur(AUTORITE, ["localhost"]);

let aFermer: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const fermer of aFermer.reverse()) await fermer();
  aFermer = [];
});

/** Écrit un certificat racine dans un fichier provisoire, comme COCKPIT_APP_DB_CA sur le VPS ; rend son chemin. */
function fichierCa(pem: string): string {
  const dossier = mkdtempSync(join(tmpdir(), "cockpit-ca-"));
  aFermer.push(async () => rmSync(dossier, { recursive: true, force: true }));
  const chemin = join(dossier, "racine.crt");
  writeFileSync(chemin, pem);
  return chemin;
}
const CA = () => fichierCa(AUTORITE.certificat);

/**
 * Sert cette base sur un port libre de la machine, derrière un relais TLS (ou en clair, `enClair`) ; rend son adresse
 * et le serveur, pour compter ses connexions.
 */
async function servir(db: PGlite, { identite = SERVEUR_LOCALHOST, enClair = false, hote = "localhost" } = {}) {
  const serveur = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 4 });
  await serveur.start();
  aFermer.push(async () => {
    await serveur.stop();
    await db.close();
  });
  let connexions = 0;
  serveur.addEventListener("connection", () => connexions++);
  const portDeLaBase = Number(serveur.getServerConn().split(":")[1]);
  let port = portDeLaBase;
  if (!enClair) {
    const relais = await relaisTls({ hote: "127.0.0.1", port: portDeLaBase }, identite);
    aFermer.push(relais.arreter);
    port = relais.port;
  }
  return { url: `postgres://cockpit:fictif@${hote}:${port}/postgres`, serveur, connexions: () => connexions };
}

const actives = (serveur: PGLiteSocketServer) => serveur.getStats().activeConnections;

describe("la connexion à la base de l'app, sur une base servie par un vrai port", () => {
  it("lit en lecture seule, en lecture répétable, avec un délai par requête et par verrou", async () => {
    const { url } = await servir(new PGlite());
    const c = connexionPostgres(url, { cheminCa: CA() });
    try {
      const vu = await c.transaction("lecture", async (requeteur) => ({
        lectureSeule: (await requeteur("show transaction_read_only"))[0].transaction_read_only,
        isolation: (await requeteur("show transaction_isolation"))[0].transaction_isolation,
        requete: (await requeteur("show statement_timeout"))[0].statement_timeout,
        verrou: (await requeteur("show lock_timeout"))[0].lock_timeout,
      }));
      expect(vu).toEqual({ lectureSeule: "on", isolation: "repeatable read", requete: "20s", verrou: "5s" });
    } finally {
      await c.fermer();
    }
  });

  it("refuse une écriture dans la transaction de lecture (25006)", async () => {
    const db = new PGlite();
    await db.exec("create table essai (n int)");
    const { url } = await servir(db);
    const c = connexionPostgres(url, { cheminCa: CA() });
    try {
      const erreur = await c.transaction("lecture", (requeteur) => requeteur("insert into essai values (1)")).catch((e: unknown) => e);
      expect(erreur).toMatchObject({ code: "25006" });
      expect((await db.query<{ n: number }>("select count(*)::int as n from essai")).rows[0].n).toBe(0);
    } finally {
      await c.fermer();
    }
  });

  it("n'ouvre qu'une connexion à la fois, même pour deux transactions lancées ensemble", async () => {
    const { url, serveur, connexions } = await servir(new PGlite());
    const c = connexionPostgres(url, { cheminCa: CA() });
    const pics: number[] = [];
    const travail = () =>
      c.transaction("lecture", async (requeteur) => {
        pics.push(actives(serveur));
        await requeteur("select pg_sleep(0.05)");
        pics.push(actives(serveur));
      });
    try {
      await Promise.all([travail(), travail()]);
    } finally {
      await c.fermer();
    }
    expect(Math.max(...pics)).toBe(1);
    expect(connexions()).toBe(1);
  });

  it("le lecteur ferme sa connexion après une lecture réussie", async () => {
    const fictif = await creerSourceAppFictive({ graine: 2026, maintenant: () => MAINTENANT }).lire();
    const { url, serveur, connexions } = await servir(await baseAppFictive(fictif));
    const cheminCa = CA();
    const lu = await creerSourceAppPostgres({ connexion: () => connexionPostgres(url, { cheminCa }), maintenant: () => MAINTENANT }).lire();
    expect(lu.comptes).toHaveLength(fictif.comptes.length);
    expect(connexions()).toBe(1);
    await vi.waitFor(() => expect(actives(serveur)).toBe(0));
  });

  it("le lecteur ferme sa connexion après une erreur, et dit la requête sans l'adresse", async () => {
    const fictif = await creerSourceAppFictive({ graine: 2026, maintenant: () => MAINTENANT }).lire();
    const db = await baseAppFictive(fictif);
    await db.exec("drop table cockpit.lieux");
    const { url, serveur, connexions } = await servir(db);
    const cheminCa = CA();
    const erreur = (await creerSourceAppPostgres({ connexion: () => connexionPostgres(url, { cheminCa }), maintenant: () => MAINTENANT })
      .lire()
      .catch((e: Error) => e)) as Error;
    expect(erreur.message).toBe("La base de l’app a renvoyé une erreur (42P01, requête lieux).");
    expect(erreur.message).not.toContain("localhost");
    expect(connexions()).toBe(1);
    await vi.waitFor(() => expect(actives(serveur)).toBe(0));
  });
});

describe("TLS vers la base de l'app (revue de sécurité)", () => {
  const lire = (url: string, cheminCa: string | null) =>
    creerSourceAppPostgres({ connexion: () => connexionPostgres(url, { cheminCa }), maintenant: () => MAINTENANT })
      .lire()
      .then(
        () => "lue",
        (e: Error) => e.message,
      );
  const lireUneLigne = async (url: string, cheminCa: string | null) => {
    const c = connexionPostgres(url, { cheminCa });
    try {
      return await c.transaction("lecture", async (r) => (await r("select 1 as n"))[0].n);
    } finally {
      await c.fermer();
    }
  };

  it("avec le certificat racine : se connecte quand le certificat du serveur est signé par lui et porte le nom de l'hôte", async () => {
    const { url } = await servir(new PGlite());
    expect(await lireUneLigne(url, CA())).toBe(1);
  });

  it("avec le certificat racine : refuse un serveur signé par une autre autorité", async () => {
    const { url, connexions } = await servir(new PGlite(), { identite: certificatDeServeur(autoriteFictive("Autre autorite"), ["localhost"]) });
    const message = await lire(url, CA());
    expect(message).toMatch(/^La base de l’app a refusé la connexion TLS \([A-Z_]+\)\.$/);
    expect(connexions()).toBe(0);
  });

  it("avec le certificat racine : refuse un certificat qui ne porte pas le nom de l'hôte", async () => {
    const { url, connexions } = await servir(new PGlite(), { identite: certificatDeServeur(AUTORITE, ["autre-hote.invalid"]) });
    expect(await lire(url, CA())).toBe("La base de l’app a refusé la connexion TLS (ERR_TLS_CERT_ALTNAME_INVALID).");
    expect(connexions()).toBe(0);
  });

  it("sans le certificat racine : chiffre quand même (TLS obligatoire, certificat non vérifié)", async () => {
    const { url } = await servir(new PGlite(), { identite: certificatDeServeur(autoriteFictive("Autre autorite"), ["autre-hote.invalid"]) });
    expect(await lireUneLigne(url, null)).toBe(1);
  });

  it("sans le certificat racine : ne parle jamais en clair à un serveur qui refuse TLS", async () => {
    const { url, connexions } = await servir(new PGlite(), { enClair: true });
    expect(await lire(url, null)).toBe("La base de l’app n’accepte pas TLS (SSL_NOT_SUPPORTED) : la connexion en clair est refusée.");
    expect(connexions()).toBe(1);
  });

  it("refuse, par une phrase fixe et avant toute connexion, une adresse qui demande une connexion en clair", async () => {
    const { url, connexions } = await servir(new PGlite());
    for (const mode of ["disable", "allow", "prefer", "DISABLE"]) {
      expect(await lire(`${url}?sslmode=${mode}`, CA())).toBe(
        "L’adresse de la base de l’app demande une connexion sans TLS (sslmode) : elle est refusée.",
      );
    }
    expect(connexions()).toBe(0);
  });

  it("dit un certificat racine illisible par une phrase fixe, sans son chemin", async () => {
    const { url } = await servir(new PGlite());
    const message = await lire(url, "/chemin/fictif/absent.crt");
    expect(message).toBe("Le certificat racine de la base de l’app (COCKPIT_APP_DB_CA) est illisible (ENOENT).");
  });

  it("passe au client un TLS vérifié avec le certificat, ou chiffré sans vérification ; jamais rien d'autre", () => {
    const ca = Buffer.from(AUTORITE.certificat);
    expect(reglageTls("postgres://u:p@hote.invalid:5432/postgres", ca)).toEqual({ etat: "verifie", ssl: { ca, rejectUnauthorized: true } });
    expect(reglageTls("postgres://u:p@hote.invalid:5432/postgres", null)).toEqual({ etat: "chiffre_non_verifie", ssl: "require" });
    // sslmode=require ou absent : décidé par COCKPIT_APP_DB_CA ; verify-full sans certificat : les autorités du système.
    expect(reglageTls("postgres://u:p@hote.invalid:5432/postgres?sslmode=require", null).etat).toBe("chiffre_non_verifie");
    expect(reglageTls("postgres://u:p@hote.invalid:5432/postgres?sslmode=verify-full", null)).toEqual({
      etat: "verifie",
      ssl: { rejectUnauthorized: true },
    });
    expect(() => reglageTls("postgres://u:p@hote.invalid:5432/postgres?sslmode=disable", ca)).toThrow(/sans TLS/);
  });

  it("dit l'état de TLS sans lire le certificat ni rien dire de l'adresse", () => {
    const url = "postgres://u:p@hote.invalid:5432/postgres";
    expect(etatTls(url, "/chemin/fictif/racine.crt")).toBe("verifie");
    expect(etatTls(url, null)).toBe("chiffre_non_verifie");
    expect(etatTls(`${url}?sslmode=disable`, null)).toBe("refuse");
  });
});
