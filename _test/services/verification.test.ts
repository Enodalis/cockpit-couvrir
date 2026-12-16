// Couche service : les vérifications que la propriétaire lance sur la vraie base (lot 6).
//  - critère 2 : « l'écran montre les mêmes chiffres qu'une requête faite à la main » : le dernier relevé est comparé à
//    des comptes faits à la main, chiffre par chiffre, et seul « égal » ou « différent » sort, jamais une valeur ;
//  - critère 1 : chaque essai du rôle est conforme quand son issue est celle attendue.
import { describe, expect, it } from "vitest";
import type { ComptesALaMain } from "@/data/controle-des-comptes";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";
import { creerServiceReleve, sourceDeLApp, sourceNonBranchee } from "@/services/releve";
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
  it("dit chaque essai conforme quand son issue est celle attendue", async () => {
    const service = creerServiceVerification({
      depot: creerDepotEnMemoire(),
      controleDesComptes: null,
      controleDuRole: {
        essayer: async () => [
          { essai: "Écriture dans cockpit.users", attendu: "refusée", issue: "refusée", code: "42501" },
          { essai: "Lecture de auth.users.email", attendu: "refusée", issue: "acceptée", code: null },
          { essai: "Lecture de cockpit.users", attendu: "acceptée", issue: "acceptée", code: null },
        ],
      },
    });
    expect(await service.verifierRole()).toEqual({
      etat: "verifie",
      conforme: false,
      essais: [
        { essai: "Écriture dans cockpit.users", attendu: "refusée", issue: "refusée", code: "42501", conforme: true },
        { essai: "Lecture de auth.users.email", attendu: "refusée", issue: "acceptée", code: null, conforme: false },
        { essai: "Lecture de cockpit.users", attendu: "acceptée", issue: "acceptée", code: null, conforme: true },
      ],
    });
  });

  it("dit que la base n'est pas branchée sans accès", async () => {
    expect(await creerServiceVerification({ depot: creerDepotEnMemoire(), controleDesComptes: null, controleDuRole: null }).verifierRole()).toEqual({
      etat: "non_branchee",
    });
  });
});
