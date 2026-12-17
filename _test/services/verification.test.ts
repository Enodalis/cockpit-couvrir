// Couche service : les vérifications que la propriétaire lance sur la vraie base (lot 6).
//  - critère 2 : « l'écran montre les mêmes chiffres qu'une requête faite à la main » : le dernier relevé est comparé à
//    des comptes faits à la main, chiffre par chiffre, et seul « égal » ou « différent » sort, jamais une valeur ;
//  - critère 1 : chaque essai du rôle est conforme quand son issue est celle attendue.
import { describe, expect, it } from "vitest";
import { ErreurAffichable } from "@/lib/erreurs";
import type { ComptesALaMain } from "@/data/controle-des-comptes";
import type { IssueDEssai } from "@/data/controle-du-role";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";
import { creerServiceReleve, sourceDeLApp, sourceNonBranchee } from "@/services/releve";
import type { EtatDeLaDemande, InspectionAppStore, LignesAppStore } from "@/data/sources/app-store";
import type { InspectionDeGooglePlay, InspectionGooglePlay } from "@/data/sources/google-play";
import { bornesDuReleve, creerServiceVerification } from "@/services/verification";

const MAINTENANT = "2026-12-15T06:00:00";

/** Les comptes « à la main » qui correspondent au relevé, calculés ici sur le jeu fictif. */
const COMPTES: ComptesALaMain = {
  utilisateurs: 0, utilisateursActifs: 0, chevaux: 0, utilisateursNotifsActives: 0, notificationsEnvoyees: 0,
  couvertures: 0, usees: 0, couverturesAjoutees: 0, chevauxAuPre: 0, chevauxTondus: 0, communes: 0,
};

async function depotAvecUnReleve() {
  const depot = creerDepotEnMemoire();
  const source = creerSourceAppFictive({ graine: 2026, maintenant: () => MAINTENANT });
  await creerServiceReleve({ depot, sources: [sourceDeLApp(source), sourceNonBranchee("sauvegarde")], maintenant: () => MAINTENANT }).relever();
  const dernier = await depot.dernier();
  if (!dernier?.monetisation) throw new Error("relevé attendu");
  const { audience: a, monetisation: m } = dernier;
  const comptes: ComptesALaMain = {
    utilisateurs: a.utilisateurs,
    utilisateursActifs: a.utilisateursActifs,
    chevaux: a.chevaux,
    utilisateursNotifsActives: a.utilisateursNotifsActives,
    notificationsEnvoyees: a.notificationsEnvoyees,
    couvertures: m.couvertures,
    usees: m.usees,
    couverturesAjoutees: m.couverturesAjoutees,
    chevauxAuPre: m.chevauxAuPre,
    chevauxTondus: m.chevauxTondus,
    communes: m.pointsCarte.length,
  };
  return { depot, comptes };
}

describe("les bornes d'un relevé", () => {
  it("arrêtent les comptes à l'instant du relevé, avec la fenêtre de 30 jours et les comptes de plus de 7 jours", () => {
    const fin = new Date(Date.parse(MAINTENANT));
    const jours = (n: number) => new Date(fin.getTime() - n * 86_400_000).toISOString();
    expect(bornesDuReleve(MAINTENANT)).toEqual({ fin: fin.toISOString(), debut: jours(30), inscritAvant: jours(7) });
  });
});

describe("la vérification du dernier relevé (critère 2)", () => {
  it("dit « égal » pour chaque chiffre quand les comptes à la main sont ceux du relevé", async () => {
    const { depot, comptes } = await depotAvecUnReleve();
    const bornesRecues: unknown[] = [];
    const service = creerServiceVerification({
      depot,
      controleDesComptes: { compter: async (bornes) => (bornesRecues.push(bornes), comptes) },
      controleDuRole: null,
    });
    const verification = await service.verifierReleve();
    expect(verification.etat).toBe("verifie");
    if (verification.etat !== "verifie") return;
    expect(verification.faitLe).toBe(MAINTENANT);
    expect(bornesRecues).toEqual([bornesDuReleve(MAINTENANT)]);
    expect(verification.chiffres.map((c) => c.chiffre)).toEqual([
      "Utilisateurs", "Utilisateurs actifs", "Chevaux", "Notifications activées", "Notifications envoyées",
      "Couvertures en service", "Couvertures usées", "Couvertures ajoutées", "Chevaux au pré", "Chevaux tondus",
      "Communes de la carte",
    ]);
    expect(verification.chiffres.every((c) => c.egal)).toBe(true);
  });

  it("dit « différent » pour le seul chiffre qui ne correspond pas, et ne rend jamais une valeur", async () => {
    const { depot, comptes } = await depotAvecUnReleve();
    const service = creerServiceVerification({
      depot,
      controleDesComptes: { compter: async () => ({ ...comptes, chevaux: comptes.chevaux + 1 }) },
      controleDuRole: null,
    });
    const verification = await service.verifierReleve();
    if (verification.etat !== "verifie") throw new Error("vérification attendue");
    expect(verification.chiffres.filter((c) => !c.egal).map((c) => c.chiffre)).toEqual(["Chevaux"]);
    for (const c of verification.chiffres) expect(Object.keys(c).sort()).toEqual(["chiffre", "egal"]);
  });

  it("dit qu'il n'y a rien à vérifier sans relevé, et que la base n'est pas branchée sans accès", async () => {
    expect(
      await creerServiceVerification({ depot: creerDepotEnMemoire(), controleDesComptes: { compter: async () => COMPTES }, controleDuRole: null }).verifierReleve(),
    ).toEqual({ etat: "aucun_releve" });
    expect(
      await creerServiceVerification({ depot: creerDepotEnMemoire(), controleDesComptes: null, controleDuRole: null }).verifierReleve(),
    ).toEqual({ etat: "non_branchee" });
  });
});

describe("la vérification du rôle (critère 1)", () => {
  const avec = (essais: IssueDEssai[], aucuneColonneDEmail: boolean | null = true) =>
    creerServiceVerification({
      depot: creerDepotEnMemoire(),
      controleDesComptes: null,
      controleDuRole: { essayer: async () => ({ essais, aucuneColonneDEmail }) },
    }).verifierRole();
  const DROITS = ["42501"];

  it("dit chaque essai conforme quand son issue est celle attendue, et non conforme sinon", async () => {
    expect(
      await avec([
        { essai: "Écriture dans cockpit.users", attendu: "refusée", issue: "refusée", code: "42501", refusConformes: DROITS },
        { essai: "Lecture de auth.users.email", attendu: "refusée", issue: "acceptée", code: null, refusConformes: DROITS },
        { essai: "Lecture de cockpit.users", attendu: "acceptée", issue: "acceptée", code: null, refusConformes: [] },
      ]),
    ).toEqual({
      etat: "verifie",
      verdict: "non_conforme",
      aucuneColonneDEmail: true,
      essais: [
        { essai: "Écriture dans cockpit.users", attendu: "refusée", issue: "refusée", code: "42501", verdict: "conforme" },
        { essai: "Lecture de auth.users.email", attendu: "refusée", issue: "acceptée", code: null, verdict: "non_conforme" },
        { essai: "Lecture de cockpit.users", attendu: "acceptée", issue: "acceptée", code: null, verdict: "conforme" },
      ],
    });
  });

  it("ne tient un refus pour conforme que sur un code attendu : tout autre code est « indéterminé »", async () => {
    const v = await avec([
      { essai: "Écriture dans cockpit.users", attendu: "refusée", issue: "refusée", code: "25006", refusConformes: DROITS },
      { essai: "Lecture de auth.users.email", attendu: "refusée", issue: "refusée", code: "3F000", refusConformes: DROITS },
      { essai: "Lecture de cockpit.users.email", attendu: "refusée", issue: "refusée", code: "42703", refusConformes: ["42501", "42703"] },
      { essai: "Lecture de public.chevaux", attendu: "refusée", issue: "refusée", code: null, refusConformes: DROITS },
    ]);
    if (v.etat !== "verifie") throw new Error("vérification attendue");
    expect(v.essais.map((e) => e.verdict)).toEqual(["indetermine", "indetermine", "conforme", "indetermine"]);
    expect(v.verdict).toBe("indetermine");
  });

  it("n'est conforme que si aucune vue du schéma cockpit n'a de colonne d'e-mail", async () => {
    const essai: IssueDEssai = { essai: "Écriture dans cockpit.users", attendu: "refusée", issue: "refusée", code: "42501", refusConformes: DROITS };
    expect(await avec([essai], true)).toMatchObject({ verdict: "conforme", aucuneColonneDEmail: true });
    expect(await avec([essai], false)).toMatchObject({ verdict: "non_conforme", aucuneColonneDEmail: false });
    expect(await avec([essai], null)).toMatchObject({ verdict: "indetermine", aucuneColonneDEmail: null });
  });

  it("dit que la base n'est pas branchée sans accès", async () => {
    expect(await creerServiceVerification({ depot: creerDepotEnMemoire(), controleDesComptes: null, controleDuRole: null }).verifierRole()).toEqual({
      etat: "non_branchee",
    });
  });
});

// Lot 7 · pnpm verifier:appstore : l'état et la forme de la lecture d'App Store Connect, jamais une valeur ni une clé.
describe("la vérification de l'App Store", () => {
  const ACTIVE: EtatDeLaDemande = { demande: "active", rapports: { decouverte: true, telechargements: true, plantages: true } };
  const LIGNES: LignesAppStore = {
    decouverte: [
      { date: "2026-12-13", evenement: "Page view", typeDePage: "Product page", comptes: 10, comptesUniques: 9 },
      { date: "2026-12-14", evenement: "Page view", typeDePage: "Product page", comptes: 8, comptesUniques: 8 },
    ],
    telechargements: [
      { date: "2026-12-13", typeDeTelechargement: "First-time download", typeDePage: "Product page", comptes: 3 },
      { date: "2026-12-14", typeDeTelechargement: "Redownload", typeDePage: "Product page", comptes: 1 },
    ],
    plantages: [],
  };
  const inspection = (etat: EtatDeLaDemande, lire: InspectionAppStore["lire"] = async () => LIGNES): InspectionAppStore & { depuis: string[] } => {
    const depuis: string[] = [];
    return {
      nom: "app_store",
      depuis,
      inspecter: async () => etat,
      lire: async (jour) => {
        depuis.push(jour);
        return lire(jour);
      },
    };
  };
  const service = (appStore: InspectionAppStore | null) =>
    creerServiceVerification({ depot: creerDepotEnMemoire(), controleDesComptes: null, controleDuRole: null, appStore, maintenant: () => "2026-12-16T09:00:00" });

  it("dit l'App Store non branché sans accès configuré", async () => {
    expect(await service(null).verifierAppStore()).toEqual({ etat: "non_branchee" });
  });

  it("lit 35 jours et dit la demande, les rapports, les jours lus et ce qu'ils contiennent : conforme", async () => {
    const appStore = inspection(ACTIVE);
    expect(await service(appStore).verifierAppStore()).toEqual({
      etat: "verifie",
      demande: "active",
      rapports: { decouverte: true, telechargements: true, plantages: true },
      jours: 2,
      du: "2026-12-13",
      au: "2026-12-14",
      vues: true,
      installations: true,
      joursDePlantages: 0,
      conforme: true,
    });
    expect(appStore.depuis).toEqual(["2026-11-11"]);
  });

  it("n'est pas conforme sans demande active, et ne lit alors aucun jour", async () => {
    const appStore = inspection({ demande: "absente", rapports: { decouverte: false, telechargements: false, plantages: false } });
    expect(await service(appStore).verifierAppStore()).toMatchObject({ etat: "verifie", demande: "absente", jours: 0, conforme: false });
    expect(appStore.depuis).toEqual([]);
  });

  it("n'est pas conforme quand aucun jour n'est encore publié (demande toute neuve)", async () => {
    const vide = inspection(ACTIVE, async () => ({ decouverte: [], telechargements: [], plantages: [] }));
    expect(await service(vide).verifierAppStore()).toMatchObject({ jours: 0, du: null, au: null, vues: false, installations: false, conforme: false });
  });

  it("dit l'échec de la lecture avec son message", async () => {
    const panne = inspection(ACTIVE, async () => Promise.reject(new ErreurAffichable("App Store Connect a répondu 401.")));
    expect(await service(panne).verifierAppStore()).toEqual({ etat: "en_echec", message: "App Store Connect a répondu 401." });
  });
});


// Lot 8 · pnpm verifier:googleplay : l'état et la forme de chaque lecture de Google Play, jamais une valeur ni un identifiant.
describe("la vérification de Google Play", () => {
  const OK = { ok: true } as const;
  const EXPORT = [
    { jour: "2026-12-11", installations: 3, vuesFiche: 14, installationsDepuisFiche: 2 },
    { jour: "2026-12-12", installations: 0, vuesFiche: 5, installationsDepuisFiche: 0 },
  ];
  const VITALS = [
    { jour: "2026-12-13", plantages: 0, blocages: 0 },
    { jour: "2026-12-14", plantages: 2, blocages: 1 },
  ];
  const TOUT_LU: InspectionDeGooglePlay = {
    compte: OK,
    jeton: OK,
    export: { ok: true, jours: EXPORT, fichiers: { installations: 4, fiche: 4 } },
    androidVitals: { ok: true, jours: VITALS },
  };
  const googlePlay = (inspection: InspectionDeGooglePlay): InspectionGooglePlay & { demandes: unknown[] } => {
    const demandes: unknown[] = [];
    return {
      nom: "google_play",
      demandes,
      lire: async () => Promise.reject(new Error("la vérification n'appelle que inspecter")),
      inspecter: async (d) => (demandes.push(d), inspection),
    };
  };
  const service = (gp: InspectionGooglePlay | null) =>
    creerServiceVerification({ depot: creerDepotEnMemoire(), controleDesComptes: null, controleDuRole: null, googlePlay: gp, maintenant: () => "2026-12-16T09:00:00" });

  it("dit Google Play non branché sans accès configuré", async () => {
    expect(await service(null).verifierGooglePlay()).toEqual({ etat: "non_branchee" });
  });

  it("lit comme le relevé (90 jours d'export, 30 d'Android vitals) et ne dit que la forme de chaque étape : conforme", async () => {
    const gp = googlePlay(TOUT_LU);
    expect(await service(gp).verifierGooglePlay()).toEqual({
      etat: "verifie",
      compte: OK,
      jeton: OK,
      export: { ok: true, fichiers: { installations: 4, fiche: 4 }, jours: 2, du: "2026-12-11", au: "2026-12-12", installations: true, vues: true },
      androidVitals: { ok: true, jours: 2, du: "2026-12-13", au: "2026-12-14" },
      conforme: true,
    });
    expect(gp.demandes).toEqual([{ depuis: "2026-09-17", jusquAu: "2026-12-16", joursAndroidVitals: 30 }]);
  });

  it("n'est pas conforme quand une étape échoue, et la dit avec sa phrase et son code", async () => {
    const refus = { ok: false as const, statut: 403, message: "Google refuse la lecture." };
    const v = await service(googlePlay({ ...TOUT_LU, export: refus })).verifierGooglePlay();
    expect(v).toMatchObject({ etat: "verifie", export: refus, androidVitals: { ok: true, jours: 2 }, conforme: false });
  });

  it("n'est pas conforme quand rien n'est encore publié (app pas encore publique, premier export à venir)", async () => {
    const v = await service(googlePlay({ ...TOUT_LU, export: { ok: true, jours: [], fichiers: { installations: 0, fiche: 0 } }, androidVitals: { ok: true, jours: [] } })).verifierGooglePlay();
    expect(v).toMatchObject({
      export: { ok: true, jours: 0, du: null, au: null, installations: false, vues: false },
      androidVitals: { ok: true, jours: 0, du: null, au: null },
      conforme: false,
    });
  });
});

describe("les vérifications, revue de sécurité", () => {
  it("disent l'état de TLS vers la base de l'app que container.ts leur donne, ou rien sans accès", () => {
    const sans = creerServiceVerification({ depot: creerDepotEnMemoire(), controleDesComptes: null, controleDuRole: null });
    expect(sans.tls).toBeNull();
    const avec = creerServiceVerification({ depot: creerDepotEnMemoire(), controleDesComptes: null, controleDuRole: null, tls: "chiffre_non_verifie" });
    expect(avec.tls).toBe("chiffre_non_verifie");
  });

  it("ne répètent d'un échec de l'App Store que la phrase fixe d'une erreur connue", async () => {
    const appStore = {
      nom: "app_store",
      lire: async () => Promise.reject(new Error("brut /chemin/AuthKey_FICTIVE.p8")),
      inspecter: async () => Promise.reject(new Error("brut /chemin/AuthKey_FICTIVE.p8")),
    } as unknown as InspectionAppStore;
    const v = await creerServiceVerification({ depot: creerDepotEnMemoire(), controleDesComptes: null, controleDuRole: null, appStore }).verifierAppStore();
    expect(v).toEqual({ etat: "en_echec", message: "Erreur imprévue." });
  });
});
