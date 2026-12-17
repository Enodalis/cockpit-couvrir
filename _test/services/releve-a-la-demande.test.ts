// Couche service : « Relever maintenant » (lot 6). Le bouton relance le relevé complet ; une seconde demande pendant
// un relevé attend celui-ci ; la démonstration refuse ; l'issue dit à l'écran ce qui s'est passé, sans message technique.
import { describe, expect, it, vi } from "vitest";
import type { ResultatDuReleve, ServiceReleve } from "@/services/releve";
import { DELAI_DU_RELEVE_MS, type Minuteur, creerReleveALaDemande } from "@/services/releve-a-la-demande";

const resultat = (etatApp: "relevée" | "non branchée" | "en échec"): ResultatDuReleve => ({
  faitLe: "2026-12-16T14:32:00",
  sources: [
    etatApp === "en échec" ? { nom: "app", etat: "en échec", message: "La base de l’app est injoignable (ECONNREFUSED)." } : { nom: "app", etat: etatApp },
    { nom: "sauvegarde", etat: "non branchée" },
  ],
});

const service = (relever: ServiceReleve["relever"]) => vi.fn(async (): Promise<ServiceReleve> => ({ relever }));

/** Un minuteur tenu à la main : il ne sonne que quand le test le dit ; il note les délais demandés et les arrêts. */
function minuteurManuel() {
  const demandes: number[] = [];
  let arrets = 0;
  let sonner = () => {};
  const minuteur: Minuteur = (ms) => {
    demandes.push(ms);
    return { echeance: new Promise<void>((r) => (sonner = r)), arreter: () => void arrets++ };
  };
  return { minuteur, demandes, arrets: () => arrets, sonner: () => sonner() };
}

/** Un minuteur qui ne sonne jamais. */
const sansDelai: Minuteur = () => ({ echeance: new Promise<void>(() => {}), arreter: () => {} });

describe("Relever maintenant", () => {
  it("relance le relevé et rend sa date quand la base de l'app a répondu", async () => {
    const releve = service(async () => resultat("relevée"));
    expect(await creerReleveALaDemande({ releve, demonstration: false, minuteur: sansDelai }).relever()).toEqual({
      issue: "releve",
      faitLe: "2026-12-16T14:32:00",
    });
  });

  it("dit un relevé fait sans la base de l'app, en échec ou non branchée, sans son message technique", async () => {
    for (const etat of ["en échec", "non branchée"] as const) {
      const issue = await creerReleveALaDemande({ releve: service(async () => resultat(etat)), demonstration: false, minuteur: sansDelai }).relever();
      expect(issue).toEqual({ issue: "sans_app", faitLe: "2026-12-16T14:32:00" });
    }
  });

  it("dit un relevé impossible quand il n'a pas pu tourner, sans le message de l'erreur", async () => {
    const releve = service(async () => Promise.reject(new Error("SQLITE_CANTOPEN: /chemin/secret/cockpit.db")));
    expect(await creerReleveALaDemande({ releve, demonstration: false, minuteur: sansDelai }).relever()).toEqual({ issue: "impossible" });
    const injoignable = vi.fn(async () => Promise.reject(new Error("base injoignable")));
    expect(await creerReleveALaDemande({ releve: injoignable, demonstration: false, minuteur: sansDelai }).relever()).toEqual({ issue: "impossible" });
  });

  it("en démonstration, refuse sans jamais lancer le relevé, même appelé sans le bouton", async () => {
    const relever = vi.fn(async () => resultat("relevée"));
    const releve = service(relever);
    expect(await creerReleveALaDemande({ releve, demonstration: true, minuteur: sansDelai }).relever()).toEqual({ issue: "refuse" });
    expect(releve).not.toHaveBeenCalled();
    expect(relever).not.toHaveBeenCalled();
  });

  it("une seconde demande pendant un relevé reçoit « déjà en cours » au lieu d'en lancer un autre", async () => {
    let terminer: (r: ResultatDuReleve) => void = () => {};
    const relever = vi.fn(() => new Promise<ResultatDuReleve>((r) => (terminer = r)));
    const aLaDemande = creerReleveALaDemande({ releve: service(relever), demonstration: false, minuteur: sansDelai });
    const premiere = aLaDemande.relever();
    expect(await aLaDemande.relever()).toEqual({ issue: "en_cours" });
    await vi.waitFor(() => expect(relever).toHaveBeenCalledTimes(1));
    terminer(resultat("relevée"));
    expect(await premiere).toEqual({ issue: "releve", faitLe: "2026-12-16T14:32:00" });
    expect(relever).toHaveBeenCalledTimes(1);

    // Une fois le relevé fini, une nouvelle demande en relance un.
    const troisieme = aLaDemande.relever();
    await vi.waitFor(() => expect(relever).toHaveBeenCalledTimes(2));
    terminer(resultat("relevée"));
    await troisieme;
  });

  it("libère le verrou après un relevé qui n'a pas pu tourner : la demande suivante en relance un", async () => {
    let fois = 0;
    const releve = vi.fn(async (): Promise<ServiceReleve> => {
      fois++;
      if (fois === 1) throw new Error("base injoignable");
      return { relever: async () => resultat("relevée") };
    });
    const aLaDemande = creerReleveALaDemande({ releve, demonstration: false, minuteur: sansDelai });
    expect(await aLaDemande.relever()).toEqual({ issue: "impossible" });
    expect(await aLaDemande.relever()).toEqual({ issue: "releve", faitLe: "2026-12-16T14:32:00" });
    expect(releve).toHaveBeenCalledTimes(2);
  });

  it("passé le délai global, répond « en cours » à l'écran mais garde le verrou jusqu'à la vraie fin du relevé", async () => {
    const m = minuteurManuel();
    let terminer: (r: ResultatDuReleve) => void = () => {};
    const relever = vi.fn(() => new Promise<ResultatDuReleve>((r) => (terminer = r)));
    const aLaDemande = creerReleveALaDemande({ releve: service(relever), demonstration: false, minuteur: m.minuteur });
    const premiere = aLaDemande.relever();
    await vi.waitFor(() => expect(relever).toHaveBeenCalledTimes(1));
    expect(m.demandes).toEqual([DELAI_DU_RELEVE_MS]);
    m.sonner();
    expect(await premiere).toEqual({ issue: "en_cours" });

    // Le relevé tourne toujours : une nouvelle demande n'en lance pas un second.
    expect(await aLaDemande.relever()).toEqual({ issue: "en_cours" });
    expect(relever).toHaveBeenCalledTimes(1);

    // À sa vraie fin, le verrou est libéré.
    terminer(resultat("relevée"));
    await new Promise((r) => setTimeout(r, 0));
    const suivante = aLaDemande.relever();
    await vi.waitFor(() => expect(relever).toHaveBeenCalledTimes(2));
    terminer(resultat("relevée"));
    expect(await suivante).toEqual({ issue: "releve", faitLe: "2026-12-16T14:32:00" });
  });

  it("arrête son minuteur quand le relevé finit à temps", async () => {
    const m = minuteurManuel();
    const aLaDemande = creerReleveALaDemande({ releve: service(async () => resultat("relevée")), demonstration: false, minuteur: m.minuteur });
    await aLaDemande.relever();
    expect(m.arrets()).toBe(1);
  });
});
