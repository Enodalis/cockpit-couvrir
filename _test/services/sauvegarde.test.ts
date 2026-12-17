// Couche service : la sauvegarde de la base de l'app sur le NAS (lot 9). Le relevé lit le reçu du dernier tirage ; la
// vue dit la date du dernier fichier écrit sur le NAS, même quand le dernier tirage n'a rien écrit (le reçu ne nomme
// alors aucun fichier : la date vient d'un relevé précédent).
import { describe, expect, it } from "vitest";
import { ErreurAffichable } from "@/lib/erreurs";
import { creerDepotEnMemoire } from "@/data/depot-releves";
import type { SourceApp } from "@/data/sources/app";
import type { RecuDeSauvegarde, SourceSauvegarde } from "@/data/sources/sauvegarde";
import { creerServiceReleve, sourceDeLApp } from "@/services/releve";
import { creerServiceSauvegarde, sourceDeLaSauvegarde, vueDeLaSauvegarde } from "@/services/sauvegarde";
import { lignesVides } from "../fixtures/lignes-app";

const recu = (r: RecuDeSauvegarde): SourceSauvegarde => ({ lire: async () => r });

describe("la source de la sauvegarde dans le relevé", () => {
  it("écrit le moment du reçu et celui du fichier à l'heure de Paris, en hiver", async () => {
    const source = sourceDeLaSauvegarde(recu({ recuLe: "2026-12-16T06:02:31Z", fichierLe: "2026-12-16T06:00:12Z" }));
    expect(source.nom).toBe("sauvegarde");
    expect(await source.relever?.("2026-12-16T09:00:00")).toEqual({
      sauvegarde: { recuLe: "2026-12-16T07:02:31", fichierLe: "2026-12-16T07:00:12" },
    });
  });

  it("écrit l'heure d'été, et un tirage sans fichier", async () => {
    const source = sourceDeLaSauvegarde(recu({ recuLe: "2026-07-01T05:01:00Z", fichierLe: null }));
    expect(await source.relever?.("2026-07-01T09:00:00")).toEqual({
      sauvegarde: { recuLe: "2026-07-01T07:01:00", fichierLe: null },
    });
  });

  it("étant donné un reçu absent, la sauvegarde est en échec et la base de l'app est relevée quand même", async () => {
    const depot = creerDepotEnMemoire();
    const app: SourceApp = { nom: "app", lire: async () => lignesVides() };
    const absent: SourceSauvegarde = {
      lire: async () => {
        throw new ErreurAffichable("Le reçu de la sauvegarde est absent.");
      },
    };
    const resultat = await creerServiceReleve({
      depot,
      sources: [sourceDeLApp(app), sourceDeLaSauvegarde(absent)],
      maintenant: () => "2026-12-16T06:00:00",
    }).relever();
    expect(resultat.sources).toEqual([
      { nom: "app", etat: "relevée" },
      { nom: "sauvegarde", etat: "en échec", message: "Le reçu de la sauvegarde est absent." },
    ]);
    expect(await depot.dernier()).not.toBeNull();
    expect(await depot.sauvegardes()).toEqual([]);
  });
});

const lu = (faitLe: string, recuLe: string, fichierLe: string | null) => ({
  releve: { id: 0, faitLe },
  recuLe,
  fichierLe,
});

describe("la vue de la sauvegarde", () => {
  it("est vide tant qu'aucun relevé n'a lu le reçu", () => {
    expect(vueDeLaSauvegarde([])).toBeNull();
  });

  it("donne la date du fichier du dernier reçu", () => {
    expect(
      vueDeLaSauvegarde([
        lu("2026-12-15T06:00:00", "2026-12-14T07:01:00", "2026-12-14T07:00:10"),
        lu("2026-12-16T06:00:00", "2026-12-15T07:02:00", "2026-12-15T07:00:12"),
      ]),
    ).toEqual({
      derniere: "2026-12-15T07:00:12",
      dernierRecu: "2026-12-15T07:02:00",
      premierRecu: "2026-12-14T07:01:00",
      tirageVide: false,
    });
  });

  it("quand le dernier tirage n'a rien écrit, garde la date du dernier fichier vu et le dit", () => {
    expect(
      vueDeLaSauvegarde([
        lu("2026-12-16T06:00:00", "2026-12-15T07:02:00", "2026-12-15T07:00:12"),
        lu("2026-12-17T06:00:00", "2026-12-16T07:01:00", null),
        lu("2026-12-17T10:00:00", "2026-12-16T07:01:00", null),
      ]),
    ).toEqual({
      derniere: "2026-12-15T07:00:12",
      dernierRecu: "2026-12-16T07:01:00",
      premierRecu: "2026-12-15T07:02:00",
      tirageVide: true,
    });
  });

  it("dit qu'aucun fichier n'a été vu quand aucun reçu n'en a nommé", () => {
    expect(vueDeLaSauvegarde([lu("2026-12-17T06:00:00", "2026-12-16T07:01:00", null)])).toEqual({
      derniere: null,
      dernierRecu: "2026-12-16T07:01:00",
      premierRecu: "2026-12-16T07:01:00",
      tirageVide: true,
    });
  });

  it("se lit dans les relevés de la base du cockpit", async () => {
    const depot = creerDepotEnMemoire();
    expect(await creerServiceSauvegarde(depot).lire()).toBeNull();
    await depot.enregistrer("2026-12-16T06:00:00", {
      sauvegarde: { recuLe: "2026-12-15T07:02:00", fichierLe: "2026-12-15T07:00:12" },
    });
    expect(await creerServiceSauvegarde(depot).lire()).toMatchObject({ derniere: "2026-12-15T07:00:12", tirageVide: false });
  });
});
