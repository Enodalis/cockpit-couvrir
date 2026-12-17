// @vitest-environment jsdom
// Présentation : l'écran du cockpit et son bloc Audience (lot 1), d'après la maquette docs/designs/lot-1.html.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EcranCockpit } from "@/components/ecran-cockpit";
import type { VueAudience } from "@/services/audience";
import type { VueEcran } from "@/services/etat-des-sources";
import { VUE_ECRAN, VUE_MONETISATION, VUE_SANTE, VUE_STORES } from "../fixtures/vues";

afterEach(cleanup);

const VUE: VueAudience = {
  faitLe: "2026-12-15T06:00:00",
  utilisateurs: { valeur: 248, approche: false },
  utilisateursActifs: { valeur: 131, approche: true },
  chevaux: { valeur: 391, approche: false },
  chevauxParUtilisateur: 391 / 248,
  notificationsActivees: { valeur: 179, part: 179 / 248, approche: false },
  notificationsEnvoyeesParUtilisateur: 612 / 179,
};

/** Le texte de la page, espaces insécables ramenés à des espaces ordinaires. */
const texte = () => (document.body.textContent ?? "").replace(/[  ]/g, " ");

describe("l'écran sans aucun relevé", () => {
  it("dit qu'aucun relevé n'a été fait et comment en lancer un", () => {
    render(<EcranCockpit audience={null} monetisation={null} />);
    expect(screen.getByRole("heading", { level: 1, name: "Cockpit" })).toBeTruthy();
    expect(texte()).toContain("Aucun relevé pour l’instant.");
    expect(texte()).toContain("Lancez pnpm releve pour faire le premier.");
  });

  it("n'affiche ni date ni chiffre", () => {
    render(<EcranCockpit audience={null} monetisation={null} />);
    expect(texte()).not.toContain("Dernier relevé");
    expect(texte()).not.toContain("Utilisateurs");
  });
});

describe("l'écran et son bloc Audience", () => {
  it("dit la date du dernier relevé dans l'en-tête", () => {
    render(<EcranCockpit audience={VUE} monetisation={null} />);
    expect(texte()).toContain("Dernier relevé le 15 déc. à 06:00");
  });

  it("montre les utilisateurs, les chevaux, la part des notifications activées et les envoyées par utilisateur", () => {
    render(<EcranCockpit audience={VUE} monetisation={null} />);
    expect(screen.getByRole("heading", { level: 2, name: "Audience et conversion" })).toBeTruthy();
    const t = texte();
    expect(t).toContain("Utilisateurs248comptes créés");
    expect(t).toContain("Chevaux3911,6 par utilisateur");
    expect(t).toContain("Activées72 %179 utilisateurs sur 248");
    expect(t).toContain("Envoyées3,4par utilisateur, sur 30 jours");
  });

  it("regroupe les chiffres sous « Comptes » et « Notifications »", () => {
    render(<EcranCockpit audience={VUE} monetisation={null} />);
    expect(screen.getByText("Comptes")).toBeTruthy();
    expect(screen.getByText("Notifications")).toBeTruthy();
  });

  it("porte la mention « approché » sur les utilisateurs actifs", () => {
    render(<EcranCockpit audience={VUE} monetisation={null} />);
    expect(texte()).toContain("Utilisateurs actifs · approché131sur 30 jours");
  });
});

describe("l'écran et son bloc Santé technique", () => {
  it("place le bloc Santé technique après les blocs Audience et Monétisation", () => {
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} sante={VUE_SANTE} ecran={VUE_ECRAN} />);
    const titres = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(titres).toEqual(["Audience et conversion", "Monétisation", "Santé technique"]);
  });

  it("n'affiche aucun état quand le relevé du jour a tourné et que ses sources ont répondu", () => {
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} sante={VUE_SANTE} ecran={VUE_ECRAN} />);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("les états de l'écran", () => {
  it("dit que le relevé du jour n'a pas tourné, et la date du dernier", () => {
    const ecran: VueEcran = { ...VUE_ECRAN, dernierReleve: "2026-12-14T06:00:00", etat: { etat: "en_retard", dernierReleve: "2026-12-14T06:00:00" } };
    render(<EcranCockpit audience={VUE} monetisation={null} sante={VUE_SANTE} ecran={ecran} />);
    expect(texte()).toContain("Dernier relevé le 14 déc. à 06:00");
    expect(screen.getByRole("status").textContent?.replace(/[\u00a0\u202f]/g, " ")).toBe(
      "Le relevé du jour n’a pas tourné.Dernier relevé le 14 déc. à 06:00.",
    );
  });

  it("étant donné une source qui a échoué pendant le relevé, dit laquelle et la date de ses chiffres", () => {
    const ecran: VueEcran = {
      dernierReleve: "2026-12-15T06:00:00",
      etat: { etat: "source_en_echec", source: "app", depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00", autresAJour: false },
      sources: { app: { etat: "en_echec", depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00" }, sauvegarde: { etat: "non_branchee" } },
    };
    render(<EcranCockpit audience={VUE} monetisation={null} sante={VUE_SANTE} ecran={ecran} />);
    expect(texte()).toContain("Dernier relevé le 15 déc. à 06:00");
    expect(screen.getByRole("status").textContent?.replace(/[\u00a0\u202f]/g, " ")).toBe(
      "La base de l’app n’a pas répondu.Ses chiffres datent du 14 déc. à 06:00.",
    );
    expect(texte()).toContain("Valeur du 14 déc. à 06:00 · en échec depuis le 15 déc.");
  });

  it("dit que les autres sources sont à jour quand l'une l'est", () => {
    const ecran: VueEcran = {
      dernierReleve: "2026-12-15T06:00:00",
      etat: { etat: "source_en_echec", source: "app", depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00", autresAJour: true },
      sources: { app: { etat: "en_echec", depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00" }, sauvegarde: { etat: "a_jour" } },
    };
    render(<EcranCockpit audience={VUE} monetisation={null} sante={VUE_SANTE} ecran={ecran} />);
    expect(screen.getByRole("status").textContent?.replace(/[\u00a0\u202f]/g, " ")).toBe(
      "La base de l’app n’a pas répondu.Ses chiffres datent du 14 déc. à 06:00 ; les autres sources sont à jour.",
    );
  });

  it("dit qu'une source n'a encore jamais été relevée", () => {
    const ecran: VueEcran = {
      dernierReleve: "2026-12-15T06:00:00",
      etat: { etat: "source_en_echec", source: "app", depuis: "2026-12-14T06:00:00", valeurDu: null, autresAJour: false },
      sources: { app: { etat: "pas_encore_relevee", depuis: "2026-12-14T06:00:00" }, sauvegarde: { etat: "non_branchee" } },
    };
    render(<EcranCockpit audience={null} monetisation={null} sante={null} ecran={ecran} />);
    expect(texte()).toContain("Dernier relevé le 15 déc. à 06:00");
    expect(screen.getByRole("status").textContent).toBe("La base de l’app n’a pas répondu.Elle n’a encore jamais été relevée.");
    expect(screen.getByRole("heading", { level: 2, name: "Santé technique" })).toBeTruthy();
  });

  it("dit qu'aucun relevé n'a été fait", () => {
    const ecran: VueEcran = { dernierReleve: null, etat: { etat: "aucun_releve" }, sources: { app: null, sauvegarde: null } };
    render(<EcranCockpit audience={null} monetisation={null} sante={null} ecran={ecran} />);
    expect(texte()).toContain("Aucun relevé pour l’instant.");
    expect(texte()).not.toContain("Dernier relevé");
  });
});

describe("l'écran et son bloc Monétisation", () => {
  it("place le bloc Monétisation après le bloc Audience", () => {
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} />);
    const titres = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(titres).toEqual(["Audience et conversion", "Monétisation"]);
  });
});

describe("l'écran quand la base de l'app n'a jamais répondu (lot 5)", () => {
  it("montre les cartes des blocs Audience et Monétisation, chacune « Pas encore relevé », sans aucune valeur", () => {
    const ecran: VueEcran = {
      dernierReleve: "2026-12-15T06:00:00",
      etat: { etat: "source_en_echec", source: "app", depuis: "2026-12-14T06:00:00", valeurDu: null, autresAJour: false },
      sources: { app: { etat: "pas_encore_relevee", depuis: "2026-12-14T06:00:00" }, sauvegarde: { etat: "non_branchee" } },
    };
    render(<EcranCockpit audience={null} monetisation={null} sante={null} ecran={ecran} />);
    const titres = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(titres).toEqual(["Audience et conversion", "Monétisation", "Santé technique"]);
    const t = texte();
    const note = "La base de l’app n’a jamais répondu · en échec depuis le 14 déc.";
    expect(t).toContain(`UtilisateursPas encore relevé${note}`);
    expect(t).toContain(`Chevaux avec un manquePas encore relevé${note}`);
    expect(t).toContain(`TondusPas encore relevé${note}`);
    expect(t).not.toMatch(/\d+ %/);
  });
});

describe("la démonstration (lot 10)", () => {
  it("Étant donné la démonstration, quand je l'ouvre, alors je vois le même écran avec la mention « données fictives »", () => {
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} sante={VUE_SANTE} ecran={VUE_ECRAN} demonstration />);
    expect(screen.getByText("Couvrir or not · démonstration")).toBeTruthy();
    expect(texte()).toContain("Données fictives : les chiffres sont générés.");
    expect(texte()).toContain("Dernier relevé le 15 déc. à 06:00");
    const titres = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(titres).toEqual(["Audience et conversion", "Monétisation", "Santé technique"]);
  });

  it("dit que la base de démonstration n'a pas encore été remplie, sans renvoyer à une commande", () => {
    const ecran: VueEcran = { dernierReleve: null, etat: { etat: "aucun_releve" }, sources: { app: null, sauvegarde: null } };
    render(<EcranCockpit audience={null} monetisation={null} sante={null} ecran={ecran} demonstration />);
    expect(screen.getByRole("status").textContent).toBe(
      "Aucun relevé pour l’instant.La base de démonstration n’a pas encore été remplie.",
    );
    expect(texte()).not.toContain("pnpm releve");
    expect(texte()).toContain("Données fictives : les chiffres sont générés.");
  });

  it("la version personnelle ne porte ni la mention ni le nom de la démonstration", () => {
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} sante={VUE_SANTE} ecran={VUE_ECRAN} />);
    expect(screen.getByText("Couvrir or not")).toBeTruthy();
    expect(texte()).not.toContain("Données fictives");
    expect(texte()).not.toContain("démonstration");
  });
});

describe("« Relever maintenant » dans l'en-tête (lot 6)", () => {
  const releve = async () => ({ issue: "releve" as const, faitLe: "2026-12-16T14:32:00" });

  it("en version personnelle, le bouton suit la date du dernier relevé", () => {
    render(
      <EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} sante={VUE_SANTE} ecran={VUE_ECRAN} releverMaintenant={releve} />,
    );
    const entete = screen.getByRole("banner");
    expect(within(entete).getByRole("button", { name: "Relever maintenant" })).toBeTruthy();
    expect((entete.textContent ?? "").replace(/[  ]/g, " ")).toMatch(/Dernier relevé le .*Relever maintenant/);
  });

  it("sans aucun relevé, l'état de l'écran nomme le bouton, qui fait le premier", () => {
    render(<EcranCockpit audience={null} monetisation={null} releverMaintenant={releve} />);
    expect(screen.getByRole("button", { name: "Relever maintenant" })).toBeTruthy();
    expect(texte()).toContain("Relever maintenant fait le premier.");
    expect(texte()).not.toContain("pnpm releve");
  });

  it("en retard, aucun second bouton sous l'état de l'écran", () => {
    const ecran: VueEcran = { ...VUE_ECRAN, etat: { etat: "en_retard", dernierReleve: "2026-12-14T06:00:00" } };
    render(<EcranCockpit audience={VUE} monetisation={null} ecran={ecran} releverMaintenant={releve} />);
    expect(screen.getAllByRole("button", { name: "Relever maintenant" })).toHaveLength(1);
  });

  it("en démonstration, jamais de bouton, même si une action est passée", () => {
    render(
      <EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} sante={VUE_SANTE} ecran={VUE_ECRAN} demonstration releverMaintenant={releve} />,
    );
    expect(screen.queryByRole("button", { name: "Relever maintenant" })).toBeNull();
  });
});

// Lot 7 : les stores dans l'écran, d'après docs/designs/lot-7.html.
describe("l'écran et les stores (lot 7)", () => {
  const ECRAN_A_JOUR: VueEcran = {
    dernierReleve: "2026-12-16T06:00:00",
    etat: { etat: "a_jour" },
    sources: { app: { etat: "a_jour" }, app_store: { etat: "a_jour" }, google_play: { etat: "non_branchee" }, sauvegarde: { etat: "non_branchee" } },
  };
  const position = (mot: string) => texte().indexOf(mot);

  it("place le groupe Stores entre Comptes et Inscriptions, et les plantages après les erreurs de l'app", () => {
    render(<EcranCockpit audience={VUE} monetisation={null} sante={VUE_SANTE} stores={VUE_STORES} ecran={ECRAN_A_JOUR} />);
    expect(position("Comptes")).toBeLessThan(position("Par store"));
    expect(position("Par store")).toBeLessThan(position("Inscriptions"));
    expect(position("Taux d’inscription · approché")).toBeGreaterThan(position("Inscriptions"));
    expect(position("Inscriptions")).toBeLessThan(position("Notifications"));
    expect(position("Erreurs de l’app")).toBeLessThan(position("Plantages iOS"));
    expect(position("Plantages iOS")).toBeLessThan(position("Tâches planifiées"));
    // Google Play non branché : sa place le dit, jamais un zéro.
    expect(texte()).toContain("Google PlayNon branché · l’app n’est pas encore publique sur Google Play.");
  });

  it("dit l'App Store en échec dans l'état de l'écran", () => {
    const ecran: VueEcran = {
      ...ECRAN_A_JOUR,
      etat: { etat: "source_en_echec", source: "app_store", depuis: "2026-12-16T06:00:00", valeurDu: "2026-12-15T06:00:00", autresAJour: true },
      sources: { ...ECRAN_A_JOUR.sources, app_store: { etat: "en_echec", depuis: "2026-12-16T06:00:00", valeurDu: "2026-12-15T06:00:00" } },
    };
    render(<EcranCockpit audience={VUE} monetisation={null} sante={VUE_SANTE} stores={VUE_STORES} ecran={ecran} />);
    expect(screen.getByRole("status").textContent?.replace(/[\u00a0\u202f]/g, " ")).toBe(
      "L’App Store n’a pas répondu.Ses chiffres datent du 15 déc. à 06:00 ; les autres sources sont à jour.",
    );
  });

  it("dit l'App Store jamais relevé, accordé au masculin", () => {
    const ecran: VueEcran = {
      ...ECRAN_A_JOUR,
      etat: { etat: "source_en_echec", source: "app_store", depuis: "2026-12-16T06:00:00", valeurDu: null, autresAJour: true },
      sources: { ...ECRAN_A_JOUR.sources, app_store: { etat: "pas_encore_relevee", depuis: "2026-12-16T06:00:00" } },
    };
    render(<EcranCockpit audience={VUE} monetisation={null} stores={VUE_STORES} ecran={ecran} />);
    expect(screen.getByRole("status").textContent).toBe("L’App Store n’a pas répondu.Il n’a encore jamais été relevé.");
  });
});

describe("la sauvegarde sur l'écran (lot 9)", () => {
  it("passe la date de la dernière sauvegarde au bloc Santé technique", () => {
    const ecran: VueEcran = { ...VUE_ECRAN, sources: { ...VUE_ECRAN.sources, app: { etat: "a_jour" }, sauvegarde: { etat: "a_jour" } } };
    render(
      <EcranCockpit
        audience={VUE}
        monetisation={null}
        sante={VUE_SANTE}
        ecran={ecran}
        sauvegarde={{
          derniere: "2026-12-15T07:00:12",
          dernierRecu: "2026-12-15T07:02:00",
          premierRecu: "2026-12-01T07:01:00",
          tirageVide: false,
        }}
      />,
    );
    expect((document.body.textContent ?? "").replace(/[\u00a0\u202f]/g, " ")).toContain(
      "Dernière sauvegarde sur le NAS15 déc.à 07:00",
    );
  });
});
