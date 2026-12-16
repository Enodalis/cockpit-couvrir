// Couche service : les règles de la santé technique (lot 5) et la vue que lit l'écran.
import { describe, expect, it } from "vitest";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import type { LignesApp, SourceApp } from "@/data/sources/app";
import { creerServiceReleve, sourceDeLApp } from "@/services/releve";
import { calculerSante, creerServiceSante, jourDeParis, momentDeParis, rythme } from "@/services/sante";
import { MAINTENANT, erreur, lignesVides, passage, reception, santeVide, tache } from "../fixtures/lignes-app";

const MIO = 1024 * 1024;
const LIMITE = 500 * MIO;

/** Le jour (AAAA-MM-JJ) à `n` jours du 15 décembre 2026. */
const jourDu = (n: number) => new Date(Date.UTC(2026, 11, 15 + n)).toISOString().slice(0, 10);

const sante = (autres: Partial<LignesApp["sante"]>): LignesApp["sante"] => ({ ...santeVide(), ...autres });

/** Relève ces lignes au moment donné, dans ce dépôt. */
async function relever(depot: ReturnType<typeof creerDepotEnMemoire>, lignes: LignesApp, maintenant = MAINTENANT) {
  const source: SourceApp = { nom: "app", lire: async () => lignes };
  await creerServiceReleve({ depot, sources: [sourceDeLApp(source)], maintenant: () => maintenant }).relever();
}

describe("l'heure de Paris", () => {
  it("rapporte un instant au jour de Paris, en hiver comme en été", () => {
    expect(jourDeParis("2026-12-13T23:30:00Z")).toBe("2026-12-14");
    expect(jourDeParis("2026-07-01T22:30:00Z")).toBe("2026-07-02");
  });

  it("écrit un instant à l'heure de Paris, au format des relevés", () => {
    expect(momentDeParis("2026-12-15T02:21:00Z")).toBe("2026-12-15T03:21:00");
    expect(momentDeParis("2026-07-01T02:21:00.123Z")).toBe("2026-07-01T04:21:00");
  });
});

describe("le rythme d'une tâche planifiée, lu dans son expression cron", () => {
  it("compte les passages par jour, ou dit « toutes les heures »", () => {
    expect(rythme("12 2,5,8,11,14,17,20,23 * * *")).toEqual({ type: "par_jour", fois: 8 });
    expect(rythme("48 4 * * *")).toEqual({ type: "par_jour", fois: 1 });
    expect(rythme("8 * * * *")).toEqual({ type: "par_heure" });
  });

  it("rend l'expression telle quelle quand elle n'a pas l'une de ces formes", () => {
    expect(rythme("*/5 * * * *")).toEqual({ type: "autre", expression: "*/5 * * * *" });
  });
});

describe("le calcul de la santé technique au relevé", () => {
  const erreurs = [
    erreur("2026-12-14T10:00:00Z"),
    erreur("2026-12-14T11:00:00Z", { plateforme: "android", versionApp: "1.3.0+production", origine: "rendu" }),
    // 00:30 à Paris, le 14 : le jour de Paris fait foi.
    erreur("2026-12-13T23:30:00Z"),
    erreur("2026-12-14T12:00:00Z", { versionApp: "1.3.1+preview" }),
    erreur("2026-12-14T12:00:00Z", { versionApp: "1.3.1+development" }),
    // Aujourd'hui : le jour n'est pas complet.
    erreur("2026-12-15T04:00:00Z"),
    // J−15 : l'app a commencé à l'effacer.
    erreur("2026-11-30T10:00:00Z"),
    // J−14 : le plus ancien jour recopié.
    erreur("2026-12-01T10:00:00Z", { plateforme: "android", versionApp: "1.3.0+production", origine: "mutation" }),
  ];

  it("recopie les erreurs de production des jours complets J−14 à J−1, par jour de Paris, version, plateforme et origine", () => {
    expect(calculerSante(sante({ erreurs }), MAINTENANT).erreursParJour).toEqual([
      { jour: "2026-12-01", version: "1.3.0", plateforme: "android", origine: "mutation", nombre: 1 },
      { jour: "2026-12-14", version: "1.3.0", plateforme: "android", origine: "rendu", nombre: 1 },
      { jour: "2026-12-14", version: "1.3.1", plateforme: "ios", origine: "requete", nombre: 2 },
    ]);
  });

  it("ne compte pas une erreur sans version : son environnement est inconnu, et jamais une version « null »", () => {
    const sansVersion = [erreur("2026-12-14T10:00:00Z", { versionApp: null }), erreur("2026-12-14T10:00:00Z")];
    expect(calculerSante(sante({ erreurs: sansVersion }), MAINTENANT).erreursParJour).toEqual([
      { jour: "2026-12-14", version: "1.3.1", plateforme: "ios", origine: "requete", nombre: 1 },
    ]);
  });

  it("une tâche dont le dernier passage a échoué est en échec, avec la date de cet échec", () => {
    const resultat = calculerSante(
      sante({
        taches: [
          tache("reception-meteo", "12 2,5,8,11,14,17,20,23 * * *", true),
          tache("purge-cache", "25 * * * *"),
          tache("purge-envois", "10 4 * * *"),
          tache("purge-erreurs", "48 4 * * *"),
        ],
        passages: [
          passage("purge-envois", "2026-12-13T02:21:00Z"),
          passage("purge-envois", "2026-12-14T02:21:00Z"),
          passage("purge-envois", "2026-12-15T02:21:00Z", "failed"),
          passage("purge-cache", "2026-11-01T10:17:00Z", "failed"),
          passage("purge-cache", "2026-12-09T12:17:00Z", "failed"),
          passage("purge-cache", "2026-12-09T13:17:00Z", "failed"),
          passage("purge-cache", "2026-12-15T04:17:00Z"),
          passage("reception-meteo", "2026-12-15T04:00:00Z"),
          { nom: "reception-meteo", statut: "running", debutLe: "2026-12-15T04:59:00Z" },
        ],
      }),
      MAINTENANT,
    );
    expect(resultat.taches).toEqual([
      {
        nom: "reception-meteo",
        planification: "12 2,5,8,11,14,17,20,23 * * *",
        appelleUneFonction: true,
        passages: 1,
        echecs: 0,
        dernierPassage: "2026-12-15T05:00:00",
        dernierPassageEchoue: false,
        dernierEchec: null,
      },
      {
        nom: "purge-cache",
        planification: "25 * * * *",
        appelleUneFonction: false,
        passages: 3,
        echecs: 2,
        dernierPassage: "2026-12-15T05:17:00",
        dernierPassageEchoue: false,
        dernierEchec: "2026-12-09T14:17:00",
      },
      {
        nom: "purge-envois",
        planification: "10 4 * * *",
        appelleUneFonction: false,
        passages: 3,
        echecs: 1,
        dernierPassage: "2026-12-15T03:21:00",
        dernierPassageEchoue: true,
        dernierEchec: "2026-12-15T03:21:00",
      },
      {
        nom: "purge-erreurs",
        planification: "48 4 * * *",
        appelleUneFonction: false,
        passages: 0,
        echecs: 0,
        dernierPassage: null,
        dernierPassageEchoue: false,
        dernierEchec: null,
      },
    ]);
  });

  const receptions = [
    reception("2026-12-12T16:00:00Z", "delai"),
    reception("2026-12-12T16:00:00Z"),
    reception("2026-12-12T16:00:00Z"),
    reception("2026-12-14T10:00:00Z", "erreur", "a_la_demande"),
    reception("2026-12-14T10:30:00Z", "abandonnee"),
    reception("2026-12-15T04:59:00Z", "en_cours"),
    reception("2026-11-10T10:00:00Z", "delai"),
  ];

  it("recopie les réceptions de la météo des jours J−29 à J−1, par statut, planifiées et à la demande, sans celles en cours", () => {
    expect(calculerSante(sante({ receptionsMeteo: receptions }), MAINTENANT).receptionsParJour).toEqual([
      { jour: "2026-12-12", statut: "delai", nombre: 1 },
      { jour: "2026-12-12", statut: "reussie", nombre: 2 },
      { jour: "2026-12-14", statut: "abandonnee", nombre: 1 },
      { jour: "2026-12-14", statut: "erreur", nombre: 1 },
    ]);
  });

  it("garde le dernier échec de réception des 30 derniers jours, abandons compris, à l'heure de Paris", () => {
    const resultat = calculerSante(sante({ receptionsMeteo: receptions }), MAINTENANT);
    expect(resultat.dernierEchecMeteo).toEqual({ le: "2026-12-14T11:30:00", statut: "abandonnee" });
    expect(calculerSante(sante({ receptionsMeteo: [reception("2026-11-10T10:00:00Z", "delai")] }), MAINTENANT).dernierEchecMeteo).toBeNull();
  });

  it("garde la taille de la base", () => {
    expect(calculerSante(sante({ tailleBaseOctets: 142 * MIO }), MAINTENANT).tailleBaseOctets).toBe(142 * MIO);
  });
});

describe("la vue de la santé technique", () => {
  it("est vide tant qu'aucun relevé n'a lu la santé technique", async () => {
    expect(await creerServiceSante(creerDepotEnMemoire(), { limiteBaseOctets: LIMITE }).lire()).toBeNull();
  });

  it("étant donné des erreurs de deux versions sur les deux plateformes, les montre par jour, par version, par plateforme et par origine", async () => {
    const depot = creerDepotEnMemoire();
    await relever(depot, {
      ...lignesVides(),
      sante: sante({
        erreurs: [
          erreur("2026-12-14T10:00:00Z"),
          erreur("2026-12-14T10:05:00Z"),
          erreur("2026-12-14T11:00:00Z", { plateforme: "android", versionApp: "1.3.0+production", origine: "rendu" }),
          erreur("2026-12-01T10:00:00Z", { plateforme: "android", versionApp: "1.3.0+production", origine: "mutation" }),
        ],
      }),
    });
    const vue = await creerServiceSante(depot, { limiteBaseOctets: LIMITE }).lire();
    expect(vue?.faitLe).toBe(MAINTENANT);
    expect(vue?.erreurs.total).toBe(4);
    expect(vue?.erreurs.hier).toEqual({ jour: "2026-12-14", nombre: 3 });
    expect(vue?.erreurs.parJour).toHaveLength(30);
    expect(vue?.erreurs.parJour[0].jour).toBe("2026-11-15");
    expect(vue?.erreurs.parJour.at(-1)).toEqual({ jour: "2026-12-14", parPlateforme: { ios: 2, android: 1, web: 0 } });
    expect(vue?.erreurs.parJour.find((j) => j.jour === "2026-12-01")?.parPlateforme).toEqual({ ios: 0, android: 1, web: 0 });
    expect(vue?.erreurs.parPlateforme).toEqual({ ios: 2, android: 2, web: 0 });
    // Par version et par origine, chacune répartie par plateforme (lot 11 : barres empilées par plateforme).
    const de = (ios: number, android: number) => ({ ios, android, web: 0 });
    expect(vue?.erreurs.parVersion).toEqual([
      { version: "1.3.0", nombre: 2, parPlateforme: de(0, 2) },
      { version: "1.3.1", nombre: 2, parPlateforme: de(2, 0) },
    ]);
    expect(vue?.erreurs.parOrigine).toEqual([
      { origine: "rendu", nombre: 1, parPlateforme: de(0, 1) },
      { origine: "requete", nombre: 2, parPlateforme: de(2, 0) },
      { origine: "mutation", nombre: 1, parPlateforme: de(0, 1) },
      { origine: "promesse", nombre: 0, parPlateforme: de(0, 0) },
      { origine: "exception", nombre: 0, parPlateforme: de(0, 0) },
    ]);
  });

  it("range les versions dans l'ordre des numéros, pas dans celui du texte", async () => {
    const depot = creerDepotEnMemoire();
    await relever(depot, {
      ...lignesVides(),
      sante: sante({
        erreurs: [
          erreur("2026-12-14T10:00:00Z", { versionApp: "1.10.0+production" }),
          erreur("2026-12-14T10:00:00Z", { versionApp: "1.9.2+production" }),
        ],
      }),
    });
    const vue = await creerServiceSante(depot, { limiteBaseOctets: LIMITE }).lire();
    expect(vue?.erreurs.parVersion.map((v) => v.version)).toEqual(["1.9.2", "1.10.0"]);
  });

  it("étant donné 30 relevés quotidiens, garde l'évolution des erreurs sur 30 jours bien que l'app les efface au bout de 15", async () => {
    const depot = creerDepotEnMemoire();
    for (let i = -29; i <= 0; i++) {
      const aujourdhui = jourDu(i);
      // L'app ne garde que ses 15 derniers jours : une erreur par jour, à 10:00 UTC.
      const erreurs = Array.from({ length: 15 }, (_, k) => erreur(`${jourDu(i - 1 - k)}T10:00:00Z`));
      await relever(depot, { ...lignesVides(), sante: sante({ erreurs }) }, `${aujourdhui}T06:00:00`);
    }
    const vue = await creerServiceSante(depot, { limiteBaseOctets: LIMITE }).lire();
    expect(vue?.erreurs.parJour.map((j) => j.jour)).toEqual(Array.from({ length: 30 }, (_, k) => jourDu(k - 30)));
    expect(vue?.erreurs.parJour.every((j) => j.parPlateforme.ios === 1)).toBe(true);
    expect(vue?.erreurs.total).toBe(30);
  });

  it("compte une seule fois un jour recopié par plusieurs relevés, avec le dernier", async () => {
    const depot = creerDepotEnMemoire();
    const lignes = { ...lignesVides(), sante: sante({ erreurs: [erreur("2026-12-10T10:00:00Z")] }) };
    await relever(depot, lignes, "2026-12-14T06:00:00");
    await relever(depot, lignes, "2026-12-15T06:00:00");
    const vue = await creerServiceSante(depot, { limiteBaseOctets: LIMITE }).lire();
    expect(vue?.erreurs.total).toBe(1);
  });

  it("montre chaque tâche en échec avec son nom et la date de son dernier échec, dans l'ordre fixe des tâches", async () => {
    const depot = creerDepotEnMemoire();
    await relever(depot, {
      ...lignesVides(),
      sante: sante({
        taches: [
          tache("tache-inconnue", "0 1 * * *"),
          tache("purge-envois", "10 4 * * *"),
          tache("reception-meteo", "12 2,5,8,11,14,17,20,23 * * *", true),
        ],
        passages: [
          passage("purge-envois", "2026-12-14T02:21:00Z"),
          passage("purge-envois", "2026-12-15T02:21:00Z", "failed"),
          passage("reception-meteo", "2026-12-15T04:00:00Z"),
        ],
      }),
    });
    const vue = await creerServiceSante(depot, { limiteBaseOctets: LIMITE }).lire();
    expect(vue?.taches.liste.map((t) => t.nom)).toEqual(["reception-meteo", "purge-envois", "tache-inconnue"]);
    expect(vue?.taches.liste[1]).toEqual({
      nom: "purge-envois",
      rythme: { type: "par_jour", fois: 1 },
      appelleUneFonction: false,
      enEchec: true,
      dernierPassage: "2026-12-15T03:21:00",
      dernierEchec: "2026-12-15T03:21:00",
      echecs: 1,
    });
    expect(vue?.taches).toMatchObject({ enEchec: 1, total: 3, echecs: 1, passages: 3 });
  });

  it("montre les échecs de réception de la météo par jour et par motif, et le dernier", async () => {
    const depot = creerDepotEnMemoire();
    await relever(depot, {
      ...lignesVides(),
      sante: sante({
        receptionsMeteo: [
          reception("2026-12-12T16:00:00Z", "delai"),
          reception("2026-12-12T16:00:00Z"),
          reception("2026-12-12T16:00:00Z"),
          reception("2026-12-14T10:00:00Z", "erreur", "a_la_demande"),
          reception("2026-12-14T10:30:00Z", "abandonnee"),
        ],
      }),
    });
    const vue = await creerServiceSante(depot, { limiteBaseOctets: LIMITE }).lire();
    expect(vue?.meteo.tentatives).toBe(5);
    expect(vue?.meteo.echecs).toBe(3);
    expect(vue?.meteo.parJour).toHaveLength(30);
    expect(vue?.meteo.parJour.filter((j) => j.echecs > 0)).toEqual([
      { jour: "2026-12-12", echecs: 1 },
      { jour: "2026-12-14", echecs: 2 },
    ]);
    expect(vue?.meteo.parMotif).toEqual([
      { motif: "delai", nombre: 1 },
      { motif: "erreur", nombre: 1 },
      { motif: "abandonnee", nombre: 1 },
      { motif: "quota", nombre: 0 },
      { motif: "cle_refusee", nombre: 0 },
    ]);
    expect(vue?.meteo.dernierEchec).toEqual({ le: "2026-12-14T11:30:00", motif: "abandonnee" });
  });

  it("rapporte la taille de la base à la limite de l'offre gratuite", async () => {
    const depot = creerDepotEnMemoire();
    await relever(depot, { ...lignesVides(), sante: sante({ tailleBaseOctets: 142 * MIO }) });
    const vue = await creerServiceSante(depot, { limiteBaseOctets: LIMITE }).lire();
    expect(vue?.base).toEqual({ tailleOctets: 142 * MIO, limiteOctets: LIMITE, part: 0.284 });
  });
});
