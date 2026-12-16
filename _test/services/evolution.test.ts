// Couche service : l'évolution des chiffres sur 7, 30 ou 90 jours (lot 4). Un jour compte une fois, avec son dernier
// relevé ; l'historique commence au tout premier relevé ; la période finit le jour du dernier relevé.
import { describe, expect, it } from "vitest";
import { type ContenuDuReleve, type DepotReleves, creerDepotEnMemoire } from "@/data/depot-releves";
import { creerServiceAudience, inscriptionsParJour } from "@/services/audience";
import { CHIFFRES_SUIVIS, creerServiceEvolution, lirePeriode } from "@/services/evolution";
import { creerServiceMonetisation } from "@/services/monetisation";
import { monetisationVide } from "../fixtures/releve";

const DERNIER_JOUR = "2026-12-15";

/** Le jour (AAAA-MM-JJ) `n` jours avant le 15 déc. 2026. */
function jourAvant(n: number): string {
  return new Date(Date.parse(`${DERNIER_JOUR}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
}

/** Le contenu fictif d'un relevé : chaque chiffre grandit avec `n`. */
function contenu(n: number): ContenuDuReleve {
  return {
    audience: {
      utilisateurs: 200 + n,
      utilisateursActifs: 100 + n,
      chevaux: 300 + 2 * n,
      utilisateursNotifsActives: 150 + n,
      notificationsEnvoyees: 450 + 3 * n,
    },
    monetisation: {
      ...monetisationVide(),
      chevauxAvecManquePeriode: 80 + n,
      chevauxAvecManqueActuel: 30 + n,
      useesSansRemplacante: 20 + n,
      usees: 70,
      couverturesAjoutees: 40 + n,
      couvertures: 600,
      chevauxAuPre: 190 + n,
      chevauxTondus: 70 + n,
    },
  };
}

/** Un relevé quotidien à 06:00 pour chaque décalage (en jours avant le 15 déc.), dans l'ordre donné. */
async function depotAvec(decalages: number[]): Promise<DepotReleves> {
  const depot = creerDepotEnMemoire();
  for (const d of decalages) await depot.enregistrer(`${jourAvant(d)}T06:00:00`, contenu(100 - d));
  return depot;
}

/** Les décalages de `de` à `a` jours avant le 15 déc., du plus ancien au plus récent. */
const jours = (de: number, a = 0) => Array.from({ length: de - a + 1 }, (_, i) => de - i);

describe("la période choisie", () => {
  it("vaut 7, 30 ou 90 jours, et 30 jours pour toute autre valeur", () => {
    expect(lirePeriode("7")).toBe(7);
    expect(lirePeriode("30")).toBe(30);
    expect(lirePeriode("90")).toBe(90);
    expect(lirePeriode(undefined)).toBe(30);
    expect(lirePeriode("12")).toBe(30);
    expect(lirePeriode("sept")).toBe(30);
    expect(lirePeriode(["7", "90"])).toBe(30);
  });
});

describe("l'évolution des chiffres", () => {
  it("n'existe pas sans relevé", async () => {
    expect(await creerServiceEvolution(creerDepotEnMemoire()).lire("30")).toBeNull();
  });

  it("Étant donné 30 relevés quotidiens, quand je choisis 30 jours, alors chaque chiffre montre son évolution sur 30 jours", async () => {
    const vue = await creerServiceEvolution(await depotAvec(jours(29))).lire("30");
    expect(vue?.periode).toBe(30);
    expect(vue?.depuis).toBeNull();
    expect(Object.keys(vue?.chiffres ?? {}).sort()).toEqual([...CHIFFRES_SUIVIS].sort());
    for (const cle of CHIFFRES_SUIVIS) {
      const evolution = vue?.chiffres[cle];
      expect(evolution?.points).toHaveLength(30);
      expect(evolution?.points[0].jour).toBe("2026-11-16");
      expect(evolution?.points[29].jour).toBe(DERNIER_JOUR);
      expect(evolution?.points.every((p) => p.valeur !== null)).toBe(true);
      expect(evolution?.variation).not.toBeNull();
    }
    expect(vue?.chiffres.utilisateurs.variation).toBe(29);
    expect(vue?.chiffres.chevaux.variation).toBe(58);
    expect(vue?.chiffres.couverturesAjoutees.variation).toBe(29);
  });

  it("borne l'évolution à la période choisie : 7 jours parmi 40 relevés", async () => {
    const vue = await creerServiceEvolution(await depotAvec(jours(39))).lire("7");
    expect(vue?.periode).toBe(7);
    expect(vue?.chiffres.utilisateurs.points.map((p) => p.jour)).toEqual(jours(6).map(jourAvant));
    expect(vue?.chiffres.utilisateurs.variation).toBe(6);
  });

  it("donne la nature de chaque chiffre : un compte, une part ou un rapport", async () => {
    const vue = await creerServiceEvolution(await depotAvec(jours(2))).lire("30");
    expect(vue?.chiffres.utilisateurs.nature).toBe("compte");
    expect(vue?.chiffres.utilisateursActifs.nature).toBe("compte");
    expect(vue?.chiffres.notificationsActivees.nature).toBe("part");
    expect(vue?.chiffres.notificationsEnvoyees.nature).toBe("rapport");
    expect(vue?.chiffres.auPre.nature).toBe("part");
    expect(vue?.chiffres.tondus.nature).toBe("part");
    expect(vue?.chiffres.chevauxAvecManqueAujourdhui.nature).toBe("compte");
  });

  it("calcule la variation sur les valeurs exactes, pas sur des valeurs arrondies", async () => {
    const vue = await creerServiceEvolution(await depotAvec(jours(1))).lire("30");
    // Activées : 249/299 la veille (n = 99), puis 250/300.
    expect(vue?.chiffres.notificationsActivees.variation).toBeCloseTo(250 / 300 - 249 / 299, 12);
    expect(vue?.chiffres.notificationsEnvoyees.variation).toBeCloseTo(750 / 250 - 747 / 249, 12);
  });

  it("finit sur la valeur de la carte : le dernier point de chaque chiffre est celui de l'écran", async () => {
    const depot = await depotAvec(jours(4));
    const [vue, audience, monetisation] = await Promise.all([
      creerServiceEvolution(depot).lire("7"),
      creerServiceAudience(depot).lire(),
      creerServiceMonetisation(depot).lire(),
    ]);
    const dernier = (cle: (typeof CHIFFRES_SUIVIS)[number]) => vue?.chiffres[cle].points.at(-1)?.valeur;
    expect(dernier("utilisateurs")).toBe(audience?.utilisateurs.valeur);
    expect(dernier("utilisateursActifs")).toBe(audience?.utilisateursActifs.valeur);
    expect(dernier("chevaux")).toBe(audience?.chevaux.valeur);
    expect(dernier("notificationsActivees")).toBe(audience?.notificationsActivees.part);
    expect(dernier("notificationsEnvoyees")).toBe(audience?.notificationsEnvoyeesParUtilisateur);
    expect(dernier("chevauxAvecManque")).toBe(monetisation?.chevauxAvecManque);
    expect(dernier("chevauxAvecManqueAujourdhui")).toBe(monetisation?.chevauxAvecManqueAujourdhui);
    expect(dernier("useesSansRemplacante")).toBe(monetisation?.useesSansRemplacante);
    expect(dernier("couverturesAjoutees")).toBe(monetisation?.couverturesAjoutees.valeur);
    expect(dernier("auPre")).toBe(monetisation?.auPre.part);
    expect(dernier("tondus")).toBe(monetisation?.tondus.part);
  });
});

describe("une période plus longue que l'historique", () => {
  it("Étant donné 10 relevés seulement, quand je choisis 30 jours, alors l'évolution montre les 10 jours connus et dit que l'historique commence là", async () => {
    const vue = await creerServiceEvolution(await depotAvec(jours(9))).lire("30");
    expect(vue?.periode).toBe(30);
    expect(vue?.depuis).toBe("2026-12-06");
    for (const cle of CHIFFRES_SUIVIS) {
      expect(vue?.chiffres[cle].points.map((p) => p.jour)).toEqual(jours(9).map(jourAvant));
    }
    expect(vue?.chiffres.utilisateurs.variation).toBe(9);
    expect(vue?.options).toEqual([
      { periode: 7, du: "2026-12-09", au: DERNIER_JOUR, historiqueCommenceLe: null },
      { periode: 30, du: "2026-11-16", au: DERNIER_JOUR, historiqueCommenceLe: "2026-12-06" },
      { periode: 90, du: "2026-09-17", au: DERNIER_JOUR, historiqueCommenceLe: "2026-12-06" },
    ]);
  });

  it("ne prend pas un trou pour le début de l'historique : il commence au tout premier relevé", async () => {
    const vue = await creerServiceEvolution(await depotAvec([40, ...jours(9)])).lire("30");
    expect(vue?.depuis).toBeNull();
    expect(vue?.options.find((o) => o.periode === 30)?.historiqueCommenceLe).toBeNull();
    expect(vue?.options.find((o) => o.periode === 90)?.historiqueCommenceLe).toBe(jourAvant(40));
    const points = vue?.chiffres.utilisateurs.points ?? [];
    expect(points).toHaveLength(30);
    expect(points.slice(0, 20).every((p) => p.valeur === null)).toBe(true);
    expect(points.slice(20).every((p) => p.valeur !== null)).toBe(true);
  });

  it("n'a pas de variation avec un seul relevé", async () => {
    const vue = await creerServiceEvolution(await depotAvec([0])).lire("30");
    expect(vue?.depuis).toBe(DERNIER_JOUR);
    expect(vue?.chiffres.utilisateurs.points).toEqual([{ jour: DERNIER_JOUR, valeur: 200 + 100 }]);
    expect(vue?.chiffres.utilisateurs.variation).toBeNull();
  });
});

describe("un jour sans relevé", () => {
  it("laisse un point vide ce jour-là, sans le relier à ses voisins", async () => {
    const vue = await creerServiceEvolution(await depotAvec(jours(29).filter((d) => d !== 11))).lire("30");
    const points = vue?.chiffres.utilisateurs.points ?? [];
    expect(points).toHaveLength(30);
    expect(points.find((p) => p.jour === jourAvant(11))?.valeur).toBeNull();
    expect(points.filter((p) => p.valeur === null)).toHaveLength(1);
    expect(vue?.chiffres.utilisateurs.variation).toBe(29);
  });
});

describe("deux relevés le même jour", () => {
  it("Étant donné deux relevés le même jour, quand je regarde l'évolution, alors ce jour compte une seule fois, avec le dernier relevé", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer(`${jourAvant(1)}T06:00:00`, contenu(10));
    await depot.enregistrer(`${DERNIER_JOUR}T06:00:00`, contenu(20));
    await depot.enregistrer(`${DERNIER_JOUR}T14:30:00`, contenu(25));
    // Écrit après, mais fait plus tôt dans la journée : ce n'est pas le dernier relevé du jour.
    await depot.enregistrer(`${DERNIER_JOUR}T09:00:00`, contenu(22));
    const vue = await creerServiceEvolution(depot).lire("30");
    expect(vue?.chiffres.utilisateurs.points).toEqual([
      { jour: jourAvant(1), valeur: 210 },
      { jour: DERNIER_JOUR, valeur: 225 },
    ]);
    expect(vue?.chiffres.utilisateurs.variation).toBe(15);
  });

  it("garde le dernier écrit quand deux relevés ont la même heure", async () => {
    const depot = creerDepotEnMemoire();
    await depot.enregistrer(`${DERNIER_JOUR}T06:00:00`, contenu(20));
    await depot.enregistrer(`${DERNIER_JOUR}T06:00:00`, contenu(21));
    const vue = await creerServiceEvolution(depot).lire("7");
    expect(vue?.chiffres.utilisateurs.points).toEqual([{ jour: DERNIER_JOUR, valeur: 221 }]);
  });
});

describe("les nouveaux utilisateurs de la période (lot 11)", () => {
  const COMPTES = [
    { id: "u1", creeLe: "2026-12-12T10:00:00Z" },
    { id: "u2", creeLe: "2026-11-20T10:00:00Z" },
    { id: "u3", creeLe: "2026-10-01T10:00:00Z" },
  ];
  /** `n` relevés quotidiens jusqu'au 16 déc. ; le dernier porte les comptes créés par jour, s'il le faut. */
  async function depotJusquAu16(n: number, avecInscriptions = true): Promise<DepotReleves> {
    const depot = creerDepotEnMemoire();
    for (let i = n - 1; i >= 0; i--) {
      const faitLe = `${new Date(Date.parse("2026-12-16T00:00:00Z") - i * 86_400_000).toISOString().slice(0, 10)}T06:00:00`;
      const inscriptions = i === 0 && avecInscriptions ? inscriptionsParJour(COMPTES, faitLe) : undefined;
      await depot.enregistrer(faitLe, { ...contenu(100 - i), ...(inscriptions ? { inscriptions } : {}) });
    }
    return depot;
  }

  it("Étant donné des comptes créés le 12 déc., le 20 nov. et le 1er oct., et un dernier relevé le 16 déc., quand je choisis 7, 30 puis 90 jours, alors ils sont 1, 2 puis 3", async () => {
    const service = creerServiceEvolution(await depotJusquAu16(90));
    expect((await service.lire("7"))?.nouveauxUtilisateurs).toBe(1);
    expect((await service.lire("30"))?.nouveauxUtilisateurs).toBe(2);
    expect((await service.lire("90"))?.nouveauxUtilisateurs).toBe(3);
  });

  it("Étant donné 10 relevés seulement, quand je choisis 90 jours, alors ils comptent tout de même les comptes créés sur 90 jours", async () => {
    const vue = await creerServiceEvolution(await depotJusquAu16(10)).lire("90");
    expect(vue?.depuis).toBe("2026-12-07");
    expect(vue?.nouveauxUtilisateurs).toBe(3);
  });

  it("ne disent rien tant que le dernier relevé n'a pas compté les comptes créés (relevé d'avant le lot 11)", async () => {
    const vue = await creerServiceEvolution(await depotJusquAu16(3, false)).lire("30");
    expect(vue?.nouveauxUtilisateurs).toBeNull();
  });
});
