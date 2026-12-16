// Couche service : les règles de la monétisation (lot 2), sur des lignes écrites à la main, et la vue que lit l'écran.
import { describe, expect, it } from "vitest";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import type { LignesApp } from "@/data/sources/app";
import { calculerMonetisation, creerServiceMonetisation } from "@/services/monetisation";
import { MAINTENANT, cheval, compte, conseil, couverture, ilYA, lignesVides } from "../fixtures/lignes-app";
import { monetisationVide } from "../fixtures/releve";

const manqueDe = (grammes: number) => ({ mention: "trop_loin" as const, manque: { grammes } });

describe("les manques", () => {
  it("comptent les chevaux qui ont eu un manque sur la période, et à part ceux qui en ont un aujourd'hui", () => {
    const lignes: LignesApp = {
      ...lignesVides(),
      chevaux: [cheval("c1", "u1"), cheval("c2", "u1"), cheval("c3", "u1")],
      conseils: [
        conseil("r1", "c1", -10, [manqueDe(150)]), // un manque il y a dix jours, rien depuis
        conseil("r2", "c1", 1, []),
        conseil("r3", "c2", -3, [manqueDe(150)]),
        conseil("r4", "c2", 1, [manqueDe(150)]), // toujours en manque au dernier conseil
        conseil("r5", "c3", 1, []),
      ],
    };
    const m = calculerMonetisation(lignes, MAINTENANT);
    expect(m.chevauxAvecManquePeriode).toBe(2);
    expect(m.chevauxAvecManqueActuel).toBe(1);
  });

  it("répartissent le manque de grammage par grammage, un cheval une fois par grammage", () => {
    const lignes: LignesApp = {
      ...lignesVides(),
      chevaux: [cheval("c1", "u1"), cheval("c2", "u1")],
      conseils: [
        conseil("r1", "c1", -5, [manqueDe(150)]),
        conseil("r2", "c1", -4, [manqueDe(150)]),
        conseil("r3", "c1", -2, [manqueDe(200)]),
        conseil("r4", "c2", -1, [manqueDe(150)]),
      ],
    };
    expect(calculerMonetisation(lignes, MAINTENANT).manqueParGrammage).toEqual([
      { grammage: 150, chevaux: 2 },
      { grammage: 200, chevaux: 1 },
    ]);
  });

  it("comptent chaque sorte de manque à part, un cheval une fois par sorte", () => {
    const lignes: LignesApp = {
      ...lignesVides(),
      chevaux: [cheval("c1", "u1"), cheval("c2", "u1")],
      conseils: [
        conseil("r1", "c1", -3, [
          manqueDe(150),
          { mention: "non_impermeable" },
          { mention: "couvre_cou_manquant", grammes: 100 },
        ]),
        conseil("r2", "c1", -2, [manqueDe(150), { mention: "non_impermeable" }]),
        conseil("r3", "c2", -1, [{ mention: "trop_loin", manque: { grammes: 300, liner: { grammes: 150 } } }]),
        conseil("r4", "c2", 0, [{ mention: "usee" }, { mention: "trop_loin" }]), // ni l'une ni l'autre n'est un manque
      ],
    };
    const m = calculerMonetisation(lignes, MAINTENANT);
    expect(m.manquesParSorte).toEqual({ grammage: 1, liner: 1, impermeable: 1, couvre_cou: 1 });
    // Un liner manquant n'est pas un manque de grammage : la couverture du stock le reçoit.
    expect(m.manqueParGrammage).toEqual([{ grammage: 150, chevaux: 1 }]);
  });

  it("ignorent les conseils d'avant la période et un dernier conseil dépassé", () => {
    const lignes: LignesApp = {
      ...lignesVides(),
      chevaux: [cheval("c1", "u1")],
      conseils: [
        conseil("r1", "c1", -40, [manqueDe(150)]), // hors des 30 jours
        conseil("r2", "c1", -2, [manqueDe(150)]), // dernier conseil, mais le cheval n'en a plus reçu depuis
      ],
    };
    const m = calculerMonetisation(lignes, MAINTENANT);
    expect(m.chevauxAvecManquePeriode).toBe(1);
    expect(m.chevauxAvecManqueActuel).toBe(0);
  });
});

describe("les couvertures usées sans remplaçante équivalente", () => {
  const usee = couverture("k1", "u1", { usee: true });

  it("ne comptent pas une usée qui a une équivalente ni usée ni retirée dans le même stock", () => {
    const lignes = { ...lignesVides(), couvertures: [usee, couverture("k2", "u1")] };
    expect(calculerMonetisation(lignes, MAINTENANT).useesSansRemplacante).toBe(0);
  });

  it("comptent une usée sans autre couverture équivalente", () => {
    const lignes = { ...lignesVides(), couvertures: [usee] };
    expect(calculerMonetisation(lignes, MAINTENANT).useesSansRemplacante).toBe(1);
  });

  it("comptent une usée dont la seule voisine n'est pas imperméable", () => {
    const lignes = { ...lignesVides(), couvertures: [usee, couverture("k2", "u1", { impermeable: false })] };
    expect(calculerMonetisation(lignes, MAINTENANT).useesSansRemplacante).toBe(1);
  });

  it("ne cherchent l'équivalente que dans le même stock, parmi les couvertures en service, au même grammage et type", () => {
    const lignes = {
      ...lignesVides(),
      couvertures: [
        usee,
        couverture("k2", "u2"), // un autre stock
        couverture("k3", "u1", { retireeLe: ilYA(3) }),
        couverture("k4", "u1", { usee: true }),
        couverture("k5", "u1", { grammage: 200 }),
        couverture("k6", "u1", { type: "integrale" }),
      ],
    };
    const m = calculerMonetisation(lignes, MAINTENANT);
    expect(m.useesSansRemplacante).toBe(2); // k1 et k4, usées l'une comme l'autre
    expect(m.usees).toBe(2);
  });

  it("ignorent le couvre-cou amovible et la grande amplitude, et font se valoir deux polaires", () => {
    const polaire = { grammage: null, polaire: true };
    const lignes = {
      ...lignesVides(),
      couvertures: [couverture("p1", "u1", { ...polaire, usee: true }), couverture("p2", "u1", polaire)],
    };
    expect(calculerMonetisation(lignes, MAINTENANT).useesSansRemplacante).toBe(0);
  });

  it("ne comptent pas une usée déjà retirée", () => {
    const lignes = { ...lignesVides(), couvertures: [couverture("k1", "u1", { usee: true, retireeLe: ilYA(1) })] };
    const m = calculerMonetisation(lignes, MAINTENANT);
    expect(m.useesSansRemplacante).toBe(0);
    expect(m.usees).toBe(0);
  });
});

describe("le rythme d'ajout (approche du rythme d'achat)", () => {
  it("compte les couvertures ajoutées sur la période par les comptes de plus de 7 jours", () => {
    const lignes = {
      ...lignesVides(),
      comptes: [compte("ancien", 30), compte("nouveau", 3)],
      couvertures: [
        couverture("k1", "ancien", { creeLe: ilYA(1) }),
        couverture("k2", "nouveau", { creeLe: ilYA(1) }),
        couverture("k3", "ancien", { creeLe: ilYA(45) }), // avant la période
      ],
    };
    expect(calculerMonetisation(lignes, MAINTENANT).couverturesAjoutees).toBe(1);
  });
});

describe("le stock", () => {
  it("compte chaque couverture en service à son grammage plus celui de ses liners en service", () => {
    const lignes: LignesApp = {
      ...lignesVides(),
      couvertures: [
        couverture("k1", "u1", { grammage: 100 }),
        couverture("k2", "u1", { grammage: 100 }),
        couverture("k3", "u1", { grammage: 50 }),
        couverture("p1", "u1", { grammage: null, polaire: true }),
        couverture("k4", "u1", { grammage: 300, retireeLe: ilYA(2) }),
      ],
      liners: [
        { id: "l1", userId: "u1", couvertureId: "k1", grammage: 100, retireeLe: null },
        { id: "l2", userId: "u1", couvertureId: "k3", grammage: 50, retireeLe: null },
        { id: "l3", userId: "u1", couvertureId: "k2", grammage: 200, retireeLe: ilYA(1) },
      ],
    };
    const m = calculerMonetisation(lignes, MAINTENANT);
    expect(m.grammagesPossedes).toEqual([
      { grammage: "polaire", couvertures: 1 },
      { grammage: 100, couvertures: 2 }, // k2 (son liner est retiré) et k3 + son liner de 50 g
      { grammage: 200, couvertures: 1 }, // k1 + son liner de 100 g
    ]);
    expect(m.couvertures).toBe(4);
  });

  it("compte les couvertures en service par marque", () => {
    const lignes = {
      ...lignesVides(),
      couvertures: [
        couverture("k1", "u1", { marque: "horseware" }),
        couverture("k2", "u1", { marque: "horseware" }),
        couverture("k3", "u1", { marque: "bucas" }),
        couverture("k4", "u1"),
        couverture("k5", "u1", { marque: "bucas", retireeLe: ilYA(1) }),
      ],
    };
    expect(calculerMonetisation(lignes, MAINTENANT).marques).toEqual([
      { marque: "horseware", couvertures: 2 },
      { marque: "bucas", couvertures: 1 },
      { marque: null, couvertures: 1 },
    ]);
  });

  it("compte les chevaux au pré et les chevaux tondus", () => {
    const lignes = {
      ...lignesVides(),
      chevaux: [
        cheval("c1", "u1", { modeDeVie: "pre", coupe: "pas_de_tonte" }),
        cheval("c2", "u1", { modeDeVie: "box", coupe: "partielle" }),
        cheval("c3", "u1", { modeDeVie: "pre", coupe: "integrale" }),
        // Une coupe vide dans la base de l'app : jamais un cheval tondu.
        cheval("c4", "u1", { modeDeVie: "box", coupe: null }),
      ],
    };
    const m = calculerMonetisation(lignes, MAINTENANT);
    expect(m.chevauxAuPre).toBe(2);
    expect(m.chevauxTondus).toBe(2);
  });
});

describe("la vue de la monétisation pour l'écran", () => {
  it("ne rend rien sur une base vide", async () => {
    expect(await creerServiceMonetisation(creerDepotEnMemoire()).lire()).toBeNull();
  });

  it("rend les chiffres, les parts et les répartitions dans l'ordre de l'écran", async () => {
    const depot = creerDepotEnMemoire();
    const audience = { utilisateurs: 10, utilisateursActifs: 5, chevaux: 20, utilisateursNotifsActives: 5, notificationsEnvoyees: 9 };
    const marques = [
      ["horseware", 9], ["weatherbeeta", 8], ["bucas", 7], ["horze", 6], ["fouganza", 5], ["kentucky", 4],
      ["equitheme", 3], ["hkm", 2], ["norton", 1], ["autre", 2], [null, 3],
    ].map(([marque, couvertures]) => ({ marque: marque as string | null, couvertures: couvertures as number }));
    await depot.enregistrer(MAINTENANT, {
      audience,
      monetisation: {
        ...monetisationVide(),
        chevauxAvecManquePeriode: 6,
        chevauxAvecManqueActuel: 2,
        useesSansRemplacante: 3,
        usees: 8,
        couverturesAjoutees: 4,
        couvertures: 50,
        chevauxAuPre: 15,
        chevauxTondus: 5,
        manquesParSorte: { grammage: 4, liner: 1, impermeable: 2, couvre_cou: 1 },
        manqueParGrammage: [{ grammage: 150, chevaux: 3 }],
        grammagesPossedes: [{ grammage: "polaire", couvertures: 2 }, { grammage: 100, couvertures: 48 }],
        marques,
      },
    });
    const vue = await creerServiceMonetisation(depot).lire();
    expect(vue).toMatchObject({
      chevauxAvecManque: 6,
      chevauxAvecManqueAujourdhui: 2,
      chevaux: 20,
      manquesParSorte: [
        { sorte: "grammage", chevaux: 4 },
        { sorte: "liner", chevaux: 1 },
        { sorte: "impermeable", chevaux: 2 },
        { sorte: "couvre_cou", chevaux: 1 },
      ],
      useesSansRemplacante: 3,
      usees: 8,
      couverturesAjoutees: { valeur: 4, approche: true },
      couvertures: 50,
      auPre: { nombre: 15, part: 0.75 },
      auBox: 5,
      tondus: { nombre: 5, part: 0.25 },
    });
    // Les huit premières marques nommées, puis les autres (« autre » comprise), puis les non renseignées.
    expect(vue?.marques.map((m) => [m.marque, m.couvertures])).toEqual([
      ["horseware", 9], ["weatherbeeta", 8], ["bucas", 7], ["horze", 6], ["fouganza", 5], ["kentucky", 4],
      ["equitheme", 3], ["hkm", 2], ["autres", 3], ["non_renseignee", 3],
    ]);
    expect(vue?.marques[0].part).toBe(0.18);
  });
});
