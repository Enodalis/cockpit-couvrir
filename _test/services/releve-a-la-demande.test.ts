// Couche service : « Relever maintenant » (lot 6). Le bouton relance le relevé complet ; une seconde demande pendant
// un relevé attend celui-ci ; la démonstration refuse ; l'issue dit à l'écran ce qui s'est passé, sans message technique.
import { describe, expect, it, vi } from "vitest";
import type { ResultatDuReleve, ServiceReleve } from "@/services/releve";
import { creerReleveALaDemande } from "@/services/releve-a-la-demande";

const resultat = (etatApp: "relevée" | "non branchée" | "en échec"): ResultatDuReleve => ({
  faitLe: "2026-12-16T14:32:00",
  sources: [
    etatApp === "en échec" ? { nom: "app", etat: "en échec", message: "La base de l’app est injoignable (ECONNREFUSED)." } : { nom: "app", etat: etatApp },
    { nom: "sauvegarde", etat: "non branchée" },
  ],
});

const service = (relever: ServiceReleve["relever"]) => vi.fn(async (): Promise<ServiceReleve> => ({ relever }));

describe("Relever maintenant", () => {
  it("relance le relevé et rend sa date quand la base de l'app a répondu", async () => {
    const releve = service(async () => resultat("relevée"));
    expect(await creerReleveALaDemande({ releve, demonstration: false }).relever()).toEqual({
      issue: "releve",
      faitLe: "2026-12-16T14:32:00",
    });
  });

  it("dit un relevé fait sans la base de l'app, en échec ou non branchée, sans son message technique", async () => {
    for (const etat of ["en échec", "non branchée"] as const) {
      const issue = await creerReleveALaDemande({ releve: service(async () => resultat(etat)), demonstration: false }).relever();
      expect(issue).toEqual({ issue: "sans_app", faitLe: "2026-12-16T14:32:00" });
    }
  });

  it("dit un relevé impossible quand il n'a pas pu tourner, sans le message de l'erreur", async () => {
    const releve = service(async () => Promise.reject(new Error("SQLITE_CANTOPEN: /chemin/secret/cockpit.db")));
    expect(await creerReleveALaDemande({ releve, demonstration: false }).relever()).toEqual({ issue: "impossible" });
    const injoignable = vi.fn(async () => Promise.reject(new Error("base injoignable")));
    expect(await creerReleveALaDemande({ releve: injoignable, demonstration: false }).relever()).toEqual({ issue: "impossible" });
  });

  it("en démonstration, refuse sans jamais lancer le relevé, même appelé sans le bouton", async () => {
    const relever = vi.fn(async () => resultat("relevée"));
    const releve = service(relever);
    expect(await creerReleveALaDemande({ releve, demonstration: true }).relever()).toEqual({ issue: "refuse" });
    expect(releve).not.toHaveBeenCalled();
    expect(relever).not.toHaveBeenCalled();
  });

  it("une seconde demande pendant un relevé attend celui-ci au lieu d'en lancer un autre", async () => {
    let terminer: (r: ResultatDuReleve) => void = () => {};
    const relever = vi.fn(() => new Promise<ResultatDuReleve>((r) => (terminer = r)));
    const aLaDemande = creerReleveALaDemande({ releve: service(relever), demonstration: false });
    const premiere = aLaDemande.relever();
    const seconde = aLaDemande.relever();
    await vi.waitFor(() => expect(relever).toHaveBeenCalledTimes(1));
    terminer(resultat("relevée"));
    expect(await premiere).toEqual(await seconde);
    expect(relever).toHaveBeenCalledTimes(1);

    // Une fois le relevé fini, une nouvelle demande en relance un.
    const troisieme = aLaDemande.relever();
    await vi.waitFor(() => expect(relever).toHaveBeenCalledTimes(2));
    terminer(resultat("relevée"));
    await troisieme;
  });
});
