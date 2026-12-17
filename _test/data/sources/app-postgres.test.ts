// Couche données : le lecteur de la vraie base de l'app (lot 6), par le rôle `cockpit_lecture`. Il ne lit que les vues
// du schéma `cockpit`, en une transaction en lecture seule, et rend la forme `LignesApp` attendue par les services.
// Les tests n'appellent jamais la vraie base : un requêteur factice sur des réponses écrites à la main, ou une base
// PGlite en mémoire remplie du jeu fictif.
import { describe, expect, it, vi } from "vitest";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";
import type { LignesApp } from "@/data/sources/app";
import { REQUETES, bornesDeLecture, creerSourceAppPostgres, lireLignesApp } from "@/data/sources/app-postgres";
import type { Connexion, Requeteur } from "@/data/sources/connexion-postgres";
import { calculerAudience, inscriptionsParJour } from "@/services/audience";
import { calculerMonetisation } from "@/services/monetisation";
import { calculerSante } from "@/services/sante";
import { baseAppFictive, connexionPGlite } from "../../fixtures/base-app-pglite";
import { REPONSES } from "../../fixtures/reponses-app-postgres";

vi.setConfig({ testTimeout: 60_000 });

const MAINTENANT = "2026-12-15T06:00:00";

/** Un requêteur qui rend la réponse écrite à la main pour chaque requête, et note les paramètres reçus. */
function requeteurFactice(
  parametresRecus: Record<string, readonly unknown[]> = {},
  remplacees: Record<string, Record<string, unknown>[]> = {},
): Requeteur {
  return async (sql, parametres = []) => {
    const nom = Object.entries(REQUETES).find(([, texte]) => texte === sql)?.[0];
    if (!nom) throw new Error(`requête inconnue : ${sql}`);
    parametresRecus[nom] = parametres;
    return structuredClone(remplacees[nom] ?? REPONSES[nom]);
  };
}

/** Une connexion factice : note le mode de chaque transaction et la fermeture. */
function connexionFactice(requeteur: Requeteur, journal: string[] = []): Connexion {
  return {
    async transaction(mode, travail) {
      journal.push(`transaction ${mode}`);
      return travail(requeteur);
    },
    async fermer() {
      journal.push("fermeture");
    },
  };
}

describe("les requêtes du lecteur", () => {
  const textes = Object.entries(REQUETES);

  it("ne sont que des select qui nomment leurs colonnes, sur le seul schéma cockpit", () => {
    for (const [nom, sql] of textes) {
      expect(sql, nom).toMatch(/^select /);
      expect(sql, nom).not.toMatch(/\*/);
      expect(sql, nom).not.toMatch(/\b(insert|update|delete|merge|truncate|alter|drop|create|grant|copy)\b/i);
      for (const table of sql.matchAll(/\b(?:from|join)\s+([a-z_.]+)/g)) expect(table[1], nom).toMatch(/^cockpit\./);
    }
  });

  it("ne lisent jamais une adresse e-mail ni les schémas public, auth ou cron", () => {
    for (const [nom, sql] of textes) {
      expect(sql, nom).not.toMatch(/email|\bpublic\.|\bauth\.|\bcron\./i);
    }
  });

  it("lisent chacune des quinze vues du rôle, et la taille de la base", () => {
    const vues = new Set(textes.flatMap(([, sql]) => [...sql.matchAll(/cockpit\.([a-z_]+)/g)].map((m) => m[1])));
    expect([...vues].sort()).toEqual(
      [
        "chevaux", "couvertures", "ecarts_au_conseil", "envois_notifications", "erreurs_app", "etat_porte",
        "evaluations", "jetons_notifications", "job", "job_run_details", "liners", "lieux", "meteo_receptions",
        "recommandations", "users",
      ].sort(),
    );
    expect(REQUETES.taille).toContain("pg_database_size(current_database())");
  });

  it("ne filtrent par date que les conseils et les passages des tâches, les deux grandes tables", () => {
    for (const [nom, sql] of textes) {
      const filtre = /\bwhere\b[^]*\$1/.test(sql);
      expect(filtre, nom).toBe(nom === "conseils" || nom === "passages");
    }
    // Les inscriptions par jour (lot 11) lisent 90 jours de comptes : les comptes ne sont jamais filtrés.
    expect(REQUETES.comptes).not.toMatch(/where/);
    expect(REQUETES.taches).toMatch(/where active/);
  });

  it("gardent 31 jours de conseils et de passages avant le jour du relevé, un de plus que la plus longue fenêtre", () => {
    expect(bornesDeLecture("2026-12-15T06:00:00")).toEqual({ conseilsDepuis: "2026-11-14", passagesDepuis: "2026-11-13T00:00:00.000Z" });
  });
});

describe("la conversion des réponses en lignes de l'app", () => {
  it("rend chaque ligne à la forme de LignesApp : instants ISO, jour visé AAAA-MM-JJ, nombres", async () => {
    const recus: Record<string, readonly unknown[]> = {};
    const lignes = await lireLignesApp(requeteurFactice(recus), MAINTENANT);
    expect(lignes.comptes).toEqual([
      { id: "compte-a", creeLe: "2026-09-01T08:00:00.000Z" },
      { id: "compte-b", creeLe: "2026-12-10T19:30:00.000Z" },
    ]);
    expect(lignes.chevaux[0]).toEqual({ id: "cheval-1", userId: "compte-a", modeDeVie: "pre", coupe: "partielle" });
    expect(lignes.jetons).toEqual([{ userId: "compte-a", actives: true }]);
    expect(lignes.envois).toEqual([{ id: "envoi-1", userId: "compte-a", groupe: "groupe-1", reel: true, passeLe: "2026-12-14T07:00:00.000Z" }]);
    expect(lignes.evaluations).toEqual([{ id: "eval-1", userId: "compte-a", confort: "adapte", reponduLe: "2026-12-13T18:00:00.000Z" }]);
    expect(lignes.ecarts).toEqual([{ id: "ecart-1", userId: "compte-b", motif: "trop_froid", reponduLe: "2026-12-12T07:15:00.000Z" }]);
    expect(lignes.changementsPorte).toEqual([{ id: "porte-1", userId: "compte-a", origine: "choix", porteLe: "2026-12-14T06:30:00.000Z" }]);
    expect(lignes.couvertures).toEqual([
      {
        id: "couv-1", userId: "compte-a", grammage: 150, polaire: false, type: "normale", impermeable: true, usee: true,
        retireeLe: null, marque: "horseware", creeLe: "2026-09-02T10:00:00.000Z",
      },
      {
        id: "couv-2", userId: "compte-b", grammage: null, polaire: true, type: "normale", impermeable: false, usee: false,
        retireeLe: "2026-12-01T09:00:00.000Z", marque: null, creeLe: "2026-12-11T10:00:00.000Z",
      },
    ]);
    expect(lignes.liners).toEqual([{ id: "liner-1", userId: "compte-a", couvertureId: "couv-1", grammage: 100, retireeLe: null }]);
    expect(lignes.lieux).toEqual([{ id: "lieu-1", userId: "compte-a", codeInsee: "60141", nom: "Chantilly", latitude: 49.194, longitude: 2.471 }]);
    expect(recus.conseils).toEqual(["2026-11-14"]);
    expect(recus.passages).toEqual(["2026-11-13T00:00:00.000Z"]);
  });

  it("ne garde des mentions d'un conseil que ce que le cockpit lit, et ignore une mention inconnue", async () => {
    const { conseils } = await lireLignesApp(requeteurFactice(), MAINTENANT);
    expect(conseils).toEqual([
      {
        id: "conseil-1",
        userId: "compte-a",
        chevalId: "cheval-1",
        jourVise: "2026-12-15",
        calculeeLe: "2026-12-15T03:15:00.000Z",
        mentions: [
          { mention: "trop_loin", manque: { grammes: 200, liner: { grammes: 100 } } },
          { mention: "trop_loin" },
          { mention: "non_impermeable" },
          { mention: "couvre_cou_manquant", grammes: 150 },
          { mention: "usee" },
        ],
      },
      { id: "conseil-2", userId: "compte-b", chevalId: "cheval-2", jourVise: "2026-12-14", calculeeLe: "2026-12-14T03:15:00.000Z", mentions: [] },
    ]);
  });

  it("rend la santé technique : erreurs, tâches actives, passages, réceptions et taille de la base en nombre", async () => {
    const { sante } = await lireLignesApp(requeteurFactice(), MAINTENANT);
    expect(sante).toEqual({
      erreurs: [{ recuLe: "2026-12-14T12:00:00.000Z", versionApp: "1.3.1+production", plateforme: "ios", origine: "requete" }],
      taches: [{ nom: "reception-meteo", planification: "12 2,5,8,11,14,17,20,23 * * *", appelleUneFonction: false }],
      passages: [{ nom: "reception-meteo", statut: "failed", debutLe: "2026-12-14T03:00:00.000Z" }],
      receptionsMeteo: [{ origine: "planifiee", statut: "delai", demandeeLe: "2026-12-14T04:00:00.000Z" }],
      tailleBaseOctets: 148_897_792,
    });
  });
});

describe("la source de la vraie base", () => {
  it("lit tout dans une seule transaction en lecture seule, puis ferme sa connexion", async () => {
    const journal: string[] = [];
    const source = creerSourceAppPostgres({ connexion: () => connexionFactice(requeteurFactice(), journal), maintenant: () => MAINTENANT });
    expect(source.nom).toBe("app");
    await source.lire();
    expect(journal).toEqual(["transaction lecture", "fermeture"]);
  });

  it("dit son échec par un message fixe, sans le texte du pilote, et ferme quand même sa connexion", async () => {
    const journal: string[] = [];
    const refus: Requeteur = async () => {
      throw Object.assign(new Error('password authentication failed for user "cockpit_lecture.secret" at hote.invalide'), { code: "28P01" });
    };
    const source = creerSourceAppPostgres({ connexion: () => connexionFactice(refus, journal), maintenant: () => MAINTENANT });
    const erreur = await source.lire().catch((e: Error) => e);
    expect(erreur).toBeInstanceOf(Error);
    expect((erreur as Error).message).toBe("La base de l’app a refusé la connexion (28P01).");
    expect(journal).toContain("fermeture");
  });

  it("dit une base injoignable, une lecture refusée, et une erreur sans code", async () => {
    const echec = async (erreur: unknown) => {
      const source = creerSourceAppPostgres({
        connexion: () => connexionFactice(async () => Promise.reject(erreur)),
        maintenant: () => MAINTENANT,
      });
      return (await source.lire().catch((e: Error) => e)) as Error;
    };
    expect((await echec(Object.assign(new Error("connect ECONNREFUSED 10.0.0.1:5432"), { code: "ECONNREFUSED" }))).message).toBe(
      "La base de l’app est injoignable (ECONNREFUSED).",
    );
    expect((await echec(Object.assign(new Error("write CONNECT_TIMEOUT hote:5432"), { code: "CONNECT_TIMEOUT" }))).message).toBe(
      "La base de l’app est injoignable (CONNECT_TIMEOUT).",
    );
    expect((await echec(Object.assign(new Error("permission denied for view users"), { code: "42501" }))).message).toBe(
      "La base de l’app a refusé une lecture (42501, requête comptes).",
    );
    expect((await echec(new Error("quelque chose d'imprévu avec un détail"))).message).toBe("La base de l’app a renvoyé une erreur (requête comptes).");
  });
});

describe("les valeurs vides (NULL) rendues par la base", () => {
  const lire = (remplacees: Record<string, Record<string, unknown>[]>) =>
    creerSourceAppPostgres({
      connexion: () => connexionFactice(requeteurFactice({}, remplacees)),
      maintenant: () => MAINTENANT,
    })
      .lire()
      .catch((e: Error) => e);

  it("une colonne obligatoire vide fait échouer la lecture, avec la requête et la colonne, jamais la valeur", async () => {
    const chevaux = [{ id: "cheval-secret-1", user_id: "compte-secret-a", mode_de_vie: null, coupe: "partielle" }];
    const direct = await lireLignesApp(requeteurFactice({}, { chevaux }), MAINTENANT).catch((e: Error) => e);
    expect(direct).toMatchObject({ requete: "chevaux", colonne: "mode_de_vie" });
    const erreur = await lire({ chevaux });
    expect((erreur as Error).message).toBe("La base de l’app a rendu une valeur vide (requête chevaux, colonne mode_de_vie).");
    expect((erreur as Error).message).not.toMatch(/secret/);
    const instants = await lire({ comptes: [{ id: "compte-a", created_at: null }] });
    expect((instants as Error).message).toBe("La base de l’app a rendu une valeur vide (requête comptes, colonne created_at).");
    const nombres = await lire({ liners: [{ id: "l", user_id: "u", couverture_id: "c", grammage: null, retiree_le: null }] });
    expect((nombres as Error).message).toBe("La base de l’app a rendu une valeur vide (requête liners, colonne grammage).");
  });

  it("une coupe vide reste vide : jamais « null », jamais un cheval tondu", async () => {
    const chevaux = [{ id: "cheval-9", user_id: "compte-a", mode_de_vie: "pre", coupe: null }];
    const lignes = await lireLignesApp(requeteurFactice({}, { chevaux }), MAINTENANT);
    expect(lignes.chevaux).toEqual([{ id: "cheval-9", userId: "compte-a", modeDeVie: "pre", coupe: null }]);
    expect(calculerMonetisation(lignes, MAINTENANT).chevauxTondus).toBe(0);
  });

  it("une version vide reste vide : jamais une version « null »", async () => {
    const erreurs = [{ recu_le: new Date("2026-12-14T12:00:00.000Z"), version_app: null, plateforme: "ios", origine: "requete" }];
    const { sante } = await lireLignesApp(requeteurFactice({}, { erreurs }), MAINTENANT);
    expect(sante.erreurs[0].versionApp).toBeNull();
    const calculee = calculerSante(sante, MAINTENANT);
    expect(calculee.erreursParJour.map((e) => e.version)).not.toContain("null");
    expect(calculee.erreursParJour).toEqual([]);
  });
});

describe("le message d'un échec", () => {
  const echec = async (requeteEnEchec: keyof typeof REQUETES, erreur: unknown) => {
    const requeteur = requeteurFactice();
    const source = creerSourceAppPostgres({
      connexion: () =>
        connexionFactice(async (sql, parametres) => (sql === REQUETES[requeteEnEchec] ? Promise.reject(erreur) : requeteur(sql, parametres))),
      maintenant: () => MAINTENANT,
    });
    return ((await source.lire().catch((e: Error) => e)) as Error).message;
  };

  it("garde le nom de la requête en échec, jamais l'adresse ni le texte du pilote", async () => {
    const refus = Object.assign(new Error("permission denied for view lieux at postgres://role:mdp@hote.invalide:5432"), { code: "42501" });
    expect(await echec("lieux", refus)).toBe("La base de l’app a refusé une lecture (42501, requête lieux).");
    const autre = Object.assign(new Error("relation absente sur hote.invalide"), { code: "42P01" });
    expect(await echec("taches", autre)).toBe("La base de l’app a renvoyé une erreur (42P01, requête taches).");
    expect(await echec("erreurs", new Error("quelque chose sur hote.invalide"))).toBe("La base de l’app a renvoyé une erreur (requête erreurs).");
  });

  it("ouvre sa connexion dans le try : une connexion impossible à créer donne le message fixe", async () => {
    const source = creerSourceAppPostgres({
      connexion: () => {
        throw Object.assign(new Error("Invalid URL postgres://role:mdp@hote.invalide"), { code: "ERR_INVALID_URL" });
      },
      maintenant: () => MAINTENANT,
    });
    const erreur = (await source.lire().catch((e: Error) => e)) as Error;
    expect(erreur.message).toBe("La base de l’app a renvoyé une erreur (ERR_INVALID_URL).");
    expect(erreur.message).not.toMatch(/hote|mdp/);
  });
});

describe("sur une base Postgres remplie du jeu fictif", () => {
  it("le relevé calculé sur les lignes lues est celui du jeu fictif lu directement", async () => {
    const fictif = await creerSourceAppFictive({ graine: 2026, maintenant: () => MAINTENANT, historique: 90 }).lire();
    const db = await baseAppFictive(fictif);
    const journal: string[] = [];
    const lu = await creerSourceAppPostgres({ connexion: () => connexionPGlite(db, journal), maintenant: () => MAINTENANT }).lire();
    await db.close();

    expect(journal).toEqual(["lecture"]);
    const parId = <T extends { id: string }>(l: T[]) => [...l].sort((a, b) => a.id.localeCompare(b.id));
    expect(parId(lu.comptes)).toEqual(parId(fictif.comptes));
    expect(parId(lu.couvertures)).toEqual(parId(fictif.couvertures));
    expect(parId(lu.lieux)).toEqual(parId(fictif.lieux));

    const releve = (l: LignesApp) => ({
      audience: calculerAudience(l, MAINTENANT),
      inscriptions: inscriptionsParJour(l.comptes, MAINTENANT),
      monetisation: calculerMonetisation(l, MAINTENANT),
      sante: calculerSante({ ...l.sante, tailleBaseOctets: 0 }, MAINTENANT),
    });
    expect(releve(lu)).toEqual(releve(fictif));
    // Les conseils plus vieux que la fenêtre ne sont pas rapatriés : ils ne changent rien au relevé.
    expect(lu.conseils.length).toBeLessThan(fictif.conseils.length);
  });

  it("ne lit pas les tâches désactivées", async () => {
    const fictif = await creerSourceAppFictive({ graine: 2026, maintenant: () => MAINTENANT }).lire();
    const db = await baseAppFictive(fictif, { inactives: ["purge-cache"] });
    const lu = await creerSourceAppPostgres({ connexion: () => connexionPGlite(db), maintenant: () => MAINTENANT }).lire();
    await db.close();
    expect(lu.sante.taches.map((t) => t.nom)).not.toContain("purge-cache");
    expect(lu.sante.passages.map((p) => p.nom)).not.toContain("purge-cache");
    expect(lu.sante.taches).toHaveLength(fictif.sante.taches.length - 1);
  });
  it("calcule en SQL si une tâche appelle une fonction, sans rapatrier sa commande", async () => {
    const fictif = await creerSourceAppFictive({ graine: 2026, maintenant: () => MAINTENANT }).lire();
    const db = await baseAppFictive(fictif);
    const lignes = (await db.query<Record<string, unknown>>(REQUETES.taches)).rows;
    const lu = await creerSourceAppPostgres({ connexion: () => connexionPGlite(db), maintenant: () => MAINTENANT }).lire();
    await db.close();
    expect(Object.keys(lignes[0]).sort()).toEqual(["appelle_une_fonction", "jobname", "schedule"]);
    expect(lu.sante.taches).toEqual(fictif.sante.taches);
    expect(lu.sante.taches.filter((t) => t.appelleUneFonction).length).toBeGreaterThan(0);
  });

  it("des valeurs vides : ni lieu à 0/0, ni coupe tondue, ni version « null », ni passage sans état", async () => {
    const fictif = await creerSourceAppFictive({ graine: 2026, maintenant: () => MAINTENANT }).lire();
    const db = await baseAppFictive(fictif, { valeursVides: true });
    const lu = await creerSourceAppPostgres({ connexion: () => connexionPGlite(db), maintenant: () => MAINTENANT }).lire();
    await db.close();
    expect(lu.chevaux.find((c) => c.id === "cheval-sans-coupe")?.coupe).toBeNull();
    expect(lu.lieux.map((l) => l.id)).not.toContain("lieu-sans-commune");
    expect(lu.lieux.map((l) => l.id)).not.toContain("lieu-sans-centre");
    const m = calculerMonetisation(lu, MAINTENANT);
    expect(m.chevauxTondus).toBe(calculerMonetisation(fictif, MAINTENANT).chevauxTondus);
    expect(m.pointsCarte.some((p) => p.latitude === 0 || p.longitude === 0)).toBe(false);
    expect(lu.sante.erreurs.filter((e) => e.versionApp === null)).toHaveLength(1);
    // Une tâche sans nom prend un nom tiré de son identifiant ; un passage sans état n'est pas lu.
    expect(lu.sante.taches.map((t) => t.nom)).toContain("tache-99");
    expect(lu.sante.passages.filter((p) => p.nom === "tache-99")).toEqual([
      { nom: "tache-99", statut: "succeeded", debutLe: "2026-12-14T10:00:00.000Z" },
    ]);
  });
});
