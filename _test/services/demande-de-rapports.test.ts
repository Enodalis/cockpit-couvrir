// Couche service : la demande de rapports continue d'App Store Connect (lot 7), faite une fois par la propriétaire
// (pnpm appstore:demander). Elle réutilise une demande active ; sans accès, l'App Store n'est pas branché.
import { describe, expect, it, vi } from "vitest";
import { creerServiceDemandeDeRapports } from "@/services/demande-de-rapports";

describe("la demande de rapports continue", () => {
  it("dit l'App Store non branché sans accès configuré", async () => {
    expect(await creerServiceDemandeDeRapports({ demandeur: null }).demander()).toEqual({ etat: "non_branchee" });
  });

  it("dit si la demande a été créée ou si une demande active existait déjà", async () => {
    const creee = vi.fn(async () => "creee" as const);
    expect(await creerServiceDemandeDeRapports({ demandeur: { demander: creee } }).demander()).toEqual({ etat: "creee" });
    expect(creee).toHaveBeenCalledTimes(1);
    const existante = { demander: async () => "existante" as const };
    expect(await creerServiceDemandeDeRapports({ demandeur: existante }).demander()).toEqual({ etat: "existante" });
  });

  it("dit l'échec avec son message", async () => {
    const refus = { demander: async () => Promise.reject(new Error("App Store Connect a répondu 403 : la clé n’a pas le rôle Admin.")) };
    expect(await creerServiceDemandeDeRapports({ demandeur: refus }).demander()).toEqual({
      etat: "en_echec",
      message: "App Store Connect a répondu 403 : la clé n’a pas le rôle Admin.",
    });
  });
});
