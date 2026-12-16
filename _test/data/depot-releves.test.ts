// Couche données : le dépôt des relevés, de leur audience et de leur monétisation. La vraie implémentation (libsql) et celle en mémoire
// des tests tiennent le même contrat.
import { createClient } from "@libsql/client";
import { describe, expect, it } from "vitest";
import {
  type AudienceEnregistree,
  type DepotReleves,
  type MonetisationEnregistree,
  creerDepotEnMemoire,
  creerDepotLibsql,
} from "@/data/depot-releves";
import { appliquerMigrations } from "@/data/schema";
import { avecAudience } from "../fixtures/releve";

const implementations: [string, () => Promise<DepotReleves>][] = [
  [
    "libsql",
    async () => {
      const base = createClient({ url: ":memory:" });
      await appliquerMigrations(base);
      return creerDepotLibsql(base);
    },
  ],
  ["en mémoire", async () => creerDepotEnMemoire()],
];

const audience = (utilisateurs: number): AudienceEnregistree => ({
  utilisateurs,
  utilisateursActifs: 3,
  chevaux: 7,
  utilisateursNotifsActives: 4,
  notificationsEnvoyees: 12,
});

describe.each(implementations)("le dépôt des relevés (%s)", (_, creer) => {
  it("est vide au départ", async () => {
    const depot = await creer();
    expect(await depot.dernier()).toBeNull();
  });

  it("rend le dernier relevé enregistré, avec son audience", async () => {
    const depot = await creer();
    await depot.enregistrer("2026-12-14T06:00:00", avecAudience(audience(5)));
    await depot.enregistrer("2026-12-15T06:00:00", avecAudience(audience(6)));
    expect(await depot.dernier()).toMatchObject({
      releve: { faitLe: "2026-12-15T06:00:00" },
      audience: audience(6),
    });
  });

  it("rend la monétisation du relevé telle qu'elle a été écrite, répartitions comprises", async () => {
    const depot = await creer();
    const monetisation: MonetisationEnregistree = {
      chevauxAvecManquePeriode: 6,
      chevauxAvecManqueActuel: 2,
      useesSansRemplacante: 3,
      usees: 8,
      couverturesAjoutees: 4,
      couvertures: 50,
      chevauxAuPre: 15,
      chevauxTondus: 5,
      manquesParSorte: { grammage: 4, liner: 1, impermeable: 2, couvre_cou: 1 },
      manqueParGrammage: [
        { grammage: 100, chevaux: 1 },
        { grammage: 150, chevaux: 3 },
      ],
      grammagesPossedes: [
        { grammage: "polaire", couvertures: 2 },
        { grammage: 100, couvertures: 30 },
        { grammage: 250, couvertures: 18 },
      ],
      marques: [
        { marque: "horseware", couvertures: 30 },
        { marque: "bucas", couvertures: 12 },
        { marque: null, couvertures: 8 },
      ],
      pointsCarte: [
        { codeInsee: "49328", nom: "Saumur", latitude: 47.26, longitude: -0.077, lieux: 2 },
        { codeInsee: "2A004", nom: "Ajaccio", latitude: 41.919, longitude: 8.738, lieux: 1 },
      ],
      ecartsParMotif: { trop_chaud: 4, trop_froid: 2, autre: 1 },
      confortParNiveau: { trop_chaud: 1, bien_chaud: 3, adapte: 9, tiede: 2, froid: 0 },
    };
    await depot.enregistrer("2026-12-15T06:00:00", { audience: audience(6), monetisation });
    expect((await depot.dernier())?.monetisation).toEqual(monetisation);
  });

  it("rend l'historique depuis un jour, du plus ancien au plus récent, deux relevés du même jour compris", async () => {
    const depot = await creer();
    await depot.enregistrer("2026-12-14T15:00:00", avecAudience(audience(12)));
    await depot.enregistrer("2026-12-13T06:00:00", avecAudience(audience(10)));
    await depot.enregistrer("2026-12-15T06:00:00", avecAudience(audience(13)));
    await depot.enregistrer("2026-12-14T06:00:00", avecAudience(audience(11)));
    const historique = await depot.historique("2026-12-14");
    expect(historique.map((r) => r.releve.faitLe)).toEqual([
      "2026-12-14T06:00:00",
      "2026-12-14T15:00:00",
      "2026-12-15T06:00:00",
    ]);
    expect(historique.map((r) => r.audience.utilisateurs)).toEqual([11, 12, 13]);
    expect(historique.every((r) => typeof r.releve.id === "number")).toBe(true);
  });

  it("rend dans l'historique les comptes de la monétisation de chaque relevé", async () => {
    const depot = await creer();
    const contenu = avecAudience(audience(5));
    contenu.monetisation = {
      ...contenu.monetisation,
      chevauxAvecManquePeriode: 6,
      chevauxAvecManqueActuel: 2,
      useesSansRemplacante: 3,
      usees: 8,
      couverturesAjoutees: 4,
      couvertures: 50,
      chevauxAuPre: 15,
      chevauxTondus: 5,
    };
    await depot.enregistrer("2026-12-15T06:00:00", contenu);
    const [releve] = await depot.historique("2026-12-01");
    expect(releve.audience).toEqual(audience(5));
    expect(releve.monetisation).toEqual({
      chevauxAvecManquePeriode: 6,
      chevauxAvecManqueActuel: 2,
      useesSansRemplacante: 3,
      usees: 8,
      couverturesAjoutees: 4,
      couvertures: 50,
      chevauxAuPre: 15,
      chevauxTondus: 5,
    });
  });

  it("rend le tout premier relevé, ou rien sans relevé", async () => {
    const depot = await creer();
    expect(await depot.premierReleve()).toBeNull();
    await depot.enregistrer("2026-12-14T06:00:00", avecAudience(audience(5)));
    await depot.enregistrer("2026-12-13T06:00:00", avecAudience(audience(4)));
    expect((await depot.premierReleve())?.faitLe).toBe("2026-12-13T06:00:00");
  });
});
