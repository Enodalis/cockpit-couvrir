// Couche données : la connexion à la base de l'app par le client `postgres` (lot 6), essayée pour de vrai : une base
// PGlite servie sur un port local par `@electric-sql/pglite-socket`, remplie du jeu fictif. Jamais la vraie base.
//  - en lecture, la transaction est en lecture seule et en lecture répétable, avec ses délais ;
//  - une écriture y est refusée par la base (25006) ;
//  - une seule connexion à la fois, fermée après une lecture réussie comme après une erreur.
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { afterEach, describe, expect, it, vi } from "vitest";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";
import { creerSourceAppPostgres } from "@/data/sources/app-postgres";
import { connexionPostgres } from "@/data/sources/connexion-postgres";
import { baseAppFictive } from "../../fixtures/base-app-pglite";

vi.setConfig({ testTimeout: 60_000 });

const MAINTENANT = "2026-12-15T06:00:00";

let ouverts: { serveur: PGLiteSocketServer; db: PGlite }[] = [];

afterEach(async () => {
  for (const { serveur, db } of ouverts) {
    await serveur.stop();
    await db.close();
  }
  ouverts = [];
});

/** Sert cette base sur un port libre de la machine ; rend son adresse et le serveur, pour compter ses connexions. */
async function servir(db: PGlite) {
  const serveur = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 4 });
  await serveur.start();
  ouverts.push({ serveur, db });
  let connexions = 0;
  serveur.addEventListener("connection", () => connexions++);
  return { url: `postgres://cockpit:fictif@${serveur.getServerConn()}/postgres`, serveur, connexions: () => connexions };
}

const actives = (serveur: PGLiteSocketServer) => serveur.getStats().activeConnections;

describe("la connexion à la base de l'app, sur une base servie par un vrai port", () => {
  it("lit en lecture seule, en lecture répétable, avec un délai par requête et par verrou", async () => {
    const { url } = await servir(new PGlite());
    const c = connexionPostgres(url);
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
    const c = connexionPostgres(url);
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
    const c = connexionPostgres(url);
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
    const lu = await creerSourceAppPostgres({ connexion: () => connexionPostgres(url), maintenant: () => MAINTENANT }).lire();
    expect(lu.comptes).toHaveLength(fictif.comptes.length);
    expect(connexions()).toBe(1);
    await vi.waitFor(() => expect(actives(serveur)).toBe(0));
  });

  it("le lecteur ferme sa connexion après une erreur, et dit la requête sans l'adresse", async () => {
    const fictif = await creerSourceAppFictive({ graine: 2026, maintenant: () => MAINTENANT }).lire();
    const db = await baseAppFictive(fictif);
    await db.exec("drop table cockpit.lieux");
    const { url, serveur, connexions } = await servir(db);
    const erreur = (await creerSourceAppPostgres({ connexion: () => connexionPostgres(url), maintenant: () => MAINTENANT })
      .lire()
      .catch((e: Error) => e)) as Error;
    expect(erreur.message).toBe("La base de l’app a renvoyé une erreur (42P01, requête lieux).");
    expect(erreur.message).not.toContain("127.0.0.1");
    expect(connexions()).toBe(1);
    await vi.waitFor(() => expect(actives(serveur)).toBe(0));
  });
});
