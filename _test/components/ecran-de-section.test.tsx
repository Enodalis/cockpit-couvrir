// @vitest-environment jsdom
// Présentation : l'écran d'une section du cockpit (lot 12 : trois sections et un menu, d'après docs/designs/lot-7.html,
// section 6, et docs/designs/lot-12.html) ; son en-tête, ses états (lots 1, 5, 6, 10) et le contenu de chaque section
// (lots 1 à 11 ; les stores, lot 7 ; la sauvegarde, lot 9).
import { cleanup, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EcranDeSection } from "@/components/ecran-de-section";
import type { VueAudience } from "@/services/audience";
import type { EtatDeSourceVu, VueEcran } from "@/services/etat-des-sources";
import { vueDuMenu } from "@/services/sections";
import { VUE_ECRAN, VUE_MONETISATION, VUE_SANTE, VUE_STORES } from "../fixtures/vues";

afterEach(cleanup);

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: ComponentProps<"a">) => (
    <a href={String(href)} {...props}>
      {children}
    </a>
  ),
}));

const VUE: VueAudience = {
  faitLe: "2026-12-15T06:00:00",
  utilisateurs: { valeur: 248, approche: false },
  utilisateursActifs: { valeur: 131, approche: true },
  chevaux: { valeur: 391, approche: false },
  chevauxParUtilisateur: 391 / 248,
  notificationsActivees: { valeur: 179, part: 179 / 248, approche: false },
  notificationsEnvoyeesParUtilisateur: 612 / 179,
};

const SAUVEGARDE = {
  derniere: "2026-12-15T07:00:12",
  dernierRecu: "2026-12-15T07:02:00",
  premierRecu: "2026-12-01T07:01:00",
  tirageVide: false,
};

/** Le texte de la page, espaces insécables ramenés à des espaces ordinaires. */
const texte = () => (document.body.textContent ?? "").replace(/[\u00a0\u202f]/g, " ");
const titresDeBloc = () => screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent);
const position = (mot: string) => texte().indexOf(mot);

describe("l'écran sans aucun relevé", () => {
  it("dit qu'aucun relevé n'a été fait et comment en lancer un", () => {
    render(<EcranDeSection section="app" audience={null} monetisation={null} />);
    expect(screen.getByRole("heading", { level: 1, name: "Dans l’app" })).toBeTruthy();
    expect(texte()).toContain("Aucun relevé pour l’instant.");
    expect(texte()).toContain("Lancez pnpm releve pour faire le premier.");
  });

  it("n'affiche ni date ni chiffre", () => {
    render(<EcranDeSection section="app" audience={null} monetisation={null} />);
    expect(texte()).not.toContain("Dernier relevé");
    expect(texte()).not.toContain("Utilisateurs");
  });

  it("garde le menu, sans aucun signe", () => {
    const ecran: VueEcran = { dernierReleve: null, etat: { etat: "aucun_releve" }, sources: {} };
    render(<EcranDeSection section="telechargements" ecran={ecran} menu={vueDuMenu({ courante: "telechargements", sources: {} })} demonstration />);
    const nav = screen.getAllByRole("navigation", { name: "Sections" })[0];
    expect(within(nav).getAllByRole("link")).toHaveLength(3);
    expect(nav.textContent).not.toContain("en échec");
    expect(screen.getByRole("status").textContent).toBe("Aucun relevé pour l’instant.La base de démonstration n’a pas encore été remplie.");
  });
});

describe("les trois sections (lot 12)", () => {
  it.each([
    ["telechargements", "Téléchargements"],
    ["app", "Dans l’app"],
    ["monitoring", "Monitoring"],
  ] as const)("la section %s porte son titre et l'en-tête : date du dernier relevé, mention de démonstration", (section, titre) => {
    render(
      <EcranDeSection
        section={section}
        audience={VUE}
        monetisation={VUE_MONETISATION}
        sante={VUE_SANTE}
        stores={VUE_STORES}
        ecran={VUE_ECRAN}
        menu={vueDuMenu({ courante: section, sources: VUE_ECRAN.sources })}
        demonstration
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: titre })).toBeTruthy();
    const entete = screen.getByRole("banner");
    expect((entete.textContent ?? "").replace(/[\u00a0\u202f]/g, " ")).toContain("Données fictives : les chiffres sont générés.");
    expect((entete.textContent ?? "").replace(/[\u00a0\u202f]/g, " ")).toContain("Dernier relevé le 15 déc. à 06:00");
    expect(screen.queryByRole("button", { name: "Relever maintenant" })).toBeNull();
  });

  it("répartit les groupes : Téléchargements (stores, inscriptions), Dans l'app (comptes, notifications, monétisation), Monitoring (santé)", () => {
    const props = { audience: VUE, monetisation: VUE_MONETISATION, sante: VUE_SANTE, stores: VUE_STORES, ecran: VUE_ECRAN };
    render(<EcranDeSection section="telechargements" {...props} />);
    expect(texte()).toContain("Par store");
    expect(texte()).toContain("Taux d’inscription");
    expect(texte()).not.toContain("Notifications");
    expect(texte()).not.toContain("Chevaux avec un manque");
    expect(texte()).not.toContain("Météo");
    cleanup();
    render(<EcranDeSection section="app" {...props} />);
    expect(titresDeBloc()).toEqual(["Monétisation"]);
    expect(position("Comptes")).toBeLessThan(position("Notifications"));
    expect(position("Notifications")).toBeLessThan(position("Monétisation"));
    expect(texte()).not.toContain("Par store");
    expect(texte()).not.toContain("Météo");
    cleanup();
    render(<EcranDeSection section="monitoring" {...props} />);
    expect(titresDeBloc()).toEqual([]);
    expect(position("Météo")).toBeLessThan(position("Erreurs de l’app"));
    expect(texte()).not.toContain("Notifications");
    expect(texte()).not.toContain("Par store");
  });

  it("garde le nom du produit en tête de l'écran au téléphone seulement : sur PC, il est en tête du menu", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={null} ecran={VUE_ECRAN} menu={vueDuMenu({ courante: "app", sources: VUE_ECRAN.sources })} demonstration />);
    const surTitre = within(screen.getByRole("banner")).getByText("Couvrir or not · démonstration");
    expect(surTitre.className).toContain("sm:hidden");
  });

  it("n'a pas de sélecteur de période sur Monitoring, et en a un sur Téléchargements et Dans l'app", () => {
    const evolution = {
      periode: 30 as const,
      depuis: null,
      options: [7, 30, 90].map((p) => ({ periode: p as 7 | 30 | 90, du: "2026-11-16", au: "2026-12-15", historiqueCommenceLe: null })),
      chiffres: Object.fromEntries(
        ["utilisateurs", "utilisateursActifs", "chevaux", "notificationsActivees", "notificationsEnvoyees", "chevauxAvecManque", "chevauxAvecManqueAujourdhui", "useesSansRemplacante", "couverturesAjoutees", "auPre", "tondus"].map(
          (c) => [c, { nature: "compte", points: [], variation: null }],
        ),
      ),
      nouveauxUtilisateurs: 108,
    } as unknown as NonNullable<ComponentProps<typeof EcranDeSection>["evolution"]>;
    const selecteur = () => screen.queryByRole("group", { name: "Période des évolutions" });
    for (const section of ["telechargements", "app"] as const) {
      render(<EcranDeSection section={section} audience={VUE} monetisation={VUE_MONETISATION} stores={VUE_STORES} evolution={evolution} ecran={VUE_ECRAN} />);
      expect(selecteur()).toBeTruthy();
      cleanup();
    }
    render(<EcranDeSection section="monitoring" sante={VUE_SANTE} stores={VUE_STORES} evolution={evolution} ecran={VUE_ECRAN} />);
    expect(selecteur()).toBeNull();
  });

  it("Étant donné l'App Store en échec, quand j'ouvre « Dans l'app », alors l'état de l'écran le dit en tête, et le menu dit « App Store en échec » sur Téléchargements et sur Monitoring", () => {
    const ecran: VueEcran = {
      dernierReleve: "2026-12-16T06:00:00",
      etat: { etat: "source_en_echec", source: "app_store", depuis: "2026-12-16T06:00:00", valeurDu: "2026-12-15T06:00:00", autresAJour: true },
      sources: { app: { etat: "a_jour" }, app_store: { etat: "en_echec", depuis: "2026-12-16T06:00:00", valeurDu: "2026-12-15T06:00:00" }, google_play: { etat: "non_branchee" }, sauvegarde: { etat: "non_branchee" } },
    };
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} ecran={ecran} menu={vueDuMenu({ courante: "app", sources: ecran.sources })} demonstration />);
    const etat = screen.getByRole("status");
    expect(etat.textContent?.replace(/[\u00a0\u202f]/g, " ")).toBe("L’App Store n’a pas répondu.Ses chiffres datent du 15 déc. à 06:00 ; les autres sources sont à jour.");
    // En tête : avant le premier groupe de la section.
    const comptes = screen.getAllByText("Comptes")[0];
    expect(etat.compareDocumentPosition(comptes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const nav = screen.getAllByRole("navigation", { name: "Sections" })[0];
    const liens = within(nav).getAllByRole("link").map((l) => l.textContent);
    expect(liens).toEqual(["TéléchargementsApp Store en échec", "Dans l’appComptes, notifications, monétisation", "MonitoringApp Store en échec"]);
    // Au téléphone, le bouton du menu le dit aussi : l'App Store nourrit d'autres sections.
    expect(screen.getByRole("button", { name: "Menu · Dans l’app · en échec" })).toBeTruthy();
  });
});

describe("chaque groupe suit sa propre source (lot 12, le défaut de la version personnelle sans la base de l'app)", () => {
  const NON_BRANCHEE: EtatDeSourceVu = { etat: "non_branchee" };
  const ECRAN_SANS_APP: VueEcran = {
    dernierReleve: "2026-12-16T06:00:00",
    etat: { etat: "a_jour" },
    sources: { app: NON_BRANCHEE, app_store: { etat: "a_jour" }, google_play: NON_BRANCHEE, sauvegarde: { etat: "a_jour" } },
  };
  // Sans la base de l'app, le service des stores n'a pas de comptes créés : pas de taux d'inscription.
  const STORES_SANS_COMPTES = { ...VUE_STORES, tauxDInscription: null };
  const props = { audience: null, monetisation: null, sante: null, stores: STORES_SANS_COMPTES, sauvegarde: SAUVEGARDE, ecran: ECRAN_SANS_APP };
  const NOTE = "La base de l’app n’est pas reliée au relevé.";

  it("Étant donné la version personnelle sans la base de l'app, Téléchargements montre les stores, et ses cartes de la base de l'app disent « Non branché »", () => {
    render(<EcranDeSection section="telechargements" {...props} />);
    const t = texte();
    expect(t).toContain("Par store");
    expect(t).toContain("Installations par jour");
    expect(t).toContain(`Nouveaux utilisateursNon branché${NOTE}`);
    expect(t).toContain("Taux d’inscription · approchéNon branchéIl lui faut les comptes créés : la base de l’app n’est pas reliée au relevé.");
    expect(t).not.toContain("Aucun rapport");
  });

  it("Monitoring montre les plantages et la sauvegarde, et ses cartes de la base de l'app disent « Non branché »", () => {
    render(<EcranDeSection section="monitoring" {...props} />);
    const t = texte();
    expect(t).toContain("Plantages iOS11sur 30 jours, jusqu’au 14 déc.");
    expect(t).toContain("Dernière sauvegarde sur le NAS15 déc.à 07:00");
    expect(t).toContain(`Réceptions en échecNon branché${NOTE}`);
    expect(t).toContain(`Taille de la baseNon branché${NOTE}`);
    expect(t).not.toMatch(/\d+ Mo/);
  });

  it("Dans l'app dit « Non branché » sur chaque carte, sans aucune valeur", () => {
    render(<EcranDeSection section="app" {...props} />);
    const t = texte();
    expect(t).toContain(`UtilisateursNon branché${NOTE}`);
    expect(t).toContain(`EnvoyéesNon branché${NOTE}`);
    expect(t).toContain(`Chevaux avec un manqueNon branché${NOTE}`);
    expect(t).toContain(`TondusNon branché${NOTE}`);
    expect(t).not.toMatch(/\d+ %/);
  });

  it("une source non branchée n'est pas un incident : ni état de l'écran, ni signe dans le menu", () => {
    render(<EcranDeSection section="app" {...props} menu={vueDuMenu({ courante: "app", sources: ECRAN_SANS_APP.sources })} />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(texte()).not.toContain("en échec");
  });
});

describe("les états de l'écran", () => {
  it("dit que le relevé du jour n'a pas tourné, et la date du dernier", () => {
    const ecran: VueEcran = { ...VUE_ECRAN, dernierReleve: "2026-12-14T06:00:00", etat: { etat: "en_retard", dernierReleve: "2026-12-14T06:00:00" } };
    render(<EcranDeSection section="monitoring" sante={VUE_SANTE} ecran={ecran} />);
    expect(texte()).toContain("Dernier relevé le 14 déc. à 06:00");
    expect(screen.getByRole("status").textContent?.replace(/[\u00a0\u202f]/g, " ")).toBe(
      "Le relevé du jour n’a pas tourné.Dernier relevé le 14 déc. à 06:00.",
    );
  });

  it("n'affiche aucun état quand le relevé du jour a tourné et que ses sources ont répondu", () => {
    render(<EcranDeSection section="monitoring" sante={VUE_SANTE} ecran={VUE_ECRAN} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("étant donné une source qui a échoué pendant le relevé, dit laquelle et la date de ses chiffres", () => {
    const ecran: VueEcran = {
      dernierReleve: "2026-12-15T06:00:00",
      etat: { etat: "source_en_echec", source: "app", depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00", autresAJour: false },
      sources: { app: { etat: "en_echec", depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00" }, sauvegarde: { etat: "non_branchee" } },
    };
    render(<EcranDeSection section="app" audience={VUE} monetisation={null} ecran={ecran} />);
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
    render(<EcranDeSection section="monitoring" sante={VUE_SANTE} ecran={ecran} />);
    expect(screen.getByRole("status").textContent?.replace(/[\u00a0\u202f]/g, " ")).toBe(
      "La base de l’app n’a pas répondu.Ses chiffres datent du 14 déc. à 06:00 ; les autres sources sont à jour.",
    );
  });

  it("dit qu'une source n'a encore jamais été relevée, et ses cartes disent « Pas encore relevé »", () => {
    const ecran: VueEcran = {
      dernierReleve: "2026-12-15T06:00:00",
      etat: { etat: "source_en_echec", source: "app", depuis: "2026-12-14T06:00:00", valeurDu: null, autresAJour: false },
      sources: { app: { etat: "pas_encore_relevee", depuis: "2026-12-14T06:00:00" }, sauvegarde: { etat: "non_branchee" } },
    };
    render(<EcranDeSection section="monitoring" audience={null} monetisation={null} sante={null} ecran={ecran} />);
    expect(texte()).toContain("Dernier relevé le 15 déc. à 06:00");
    expect(screen.getByRole("status").textContent).toBe("La base de l’app n’a pas répondu.Elle n’a encore jamais été relevée.");
    expect(texte()).toContain("Réceptions en échecPas encore relevé");
  });

  it("dit qu'aucun relevé n'a été fait", () => {
    const ecran: VueEcran = { dernierReleve: null, etat: { etat: "aucun_releve" }, sources: { app: null, sauvegarde: null } };
    render(<EcranDeSection section="monitoring" audience={null} monetisation={null} sante={null} ecran={ecran} />);
    expect(texte()).toContain("Aucun relevé pour l’instant.");
    expect(texte()).not.toContain("Dernier relevé");
  });
});

describe("Dans l'app quand la base de l'app n'a jamais répondu (lot 5)", () => {
  it("montre les cartes des comptes, des notifications et de la monétisation, chacune « Pas encore relevé », sans aucune valeur", () => {
    const ecran: VueEcran = {
      dernierReleve: "2026-12-15T06:00:00",
      etat: { etat: "source_en_echec", source: "app", depuis: "2026-12-14T06:00:00", valeurDu: null, autresAJour: false },
      sources: { app: { etat: "pas_encore_relevee", depuis: "2026-12-14T06:00:00" }, sauvegarde: { etat: "non_branchee" } },
    };
    render(<EcranDeSection section="app" audience={null} monetisation={null} sante={null} ecran={ecran} />);
    expect(titresDeBloc()).toEqual(["Monétisation"]);
    const t = texte();
    const note = "La base de l’app n’a jamais répondu · en échec depuis le 14 déc.";
    expect(t).toContain(`UtilisateursPas encore relevé${note}`);
    expect(t).toContain(`ActivéesPas encore relevé${note}`);
    expect(t).toContain(`Chevaux avec un manquePas encore relevé${note}`);
    expect(t).toContain(`TondusPas encore relevé${note}`);
    expect(t).not.toMatch(/\d+ %/);
  });
});

describe("Dans l'app : comptes et notifications (lot 1)", () => {
  it("montre les utilisateurs, les chevaux, la part des notifications activées et les envoyées par utilisateur", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={null} />);
    const t = texte();
    expect(t).toContain("Dernier relevé le 15 déc. à 06:00");
    expect(t).toContain("Utilisateurs248comptes créés");
    expect(t).toContain("Chevaux3911,6 par utilisateur");
    expect(t).toContain("Activées72 %179 utilisateurs sur 248");
    expect(t).toContain("Envoyées3,4par utilisateur, sur 30 jours");
    expect(t).toContain("Utilisateurs actifs · approché131sur 30 jours");
    expect(screen.getByText("Comptes")).toBeTruthy();
    expect(screen.getByText("Notifications")).toBeTruthy();
  });
});

describe("la démonstration (lot 10)", () => {
  it("Étant donné la démonstration, quand je l'ouvre, alors je vois la section avec la mention « données fictives »", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} ecran={VUE_ECRAN} demonstration />);
    expect(screen.getByText("Couvrir or not · démonstration")).toBeTruthy();
    expect(texte()).toContain("Données fictives : les chiffres sont générés.");
    expect(texte()).toContain("Dernier relevé le 15 déc. à 06:00");
  });

  it("dit que la base de démonstration n'a pas encore été remplie, sans renvoyer à une commande", () => {
    const ecran: VueEcran = { dernierReleve: null, etat: { etat: "aucun_releve" }, sources: { app: null, sauvegarde: null } };
    render(<EcranDeSection section="telechargements" audience={null} monetisation={null} sante={null} ecran={ecran} demonstration />);
    expect(screen.getByRole("status").textContent).toBe(
      "Aucun relevé pour l’instant.La base de démonstration n’a pas encore été remplie.",
    );
    expect(texte()).not.toContain("pnpm releve");
    expect(texte()).toContain("Données fictives : les chiffres sont générés.");
  });

  it("la version personnelle ne porte ni la mention ni le nom de la démonstration", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} ecran={VUE_ECRAN} menu={vueDuMenu({ courante: "app", sources: VUE_ECRAN.sources })} />);
    expect(screen.getAllByText("Couvrir or not").length).toBeGreaterThan(0);
    expect(texte()).not.toContain("Données fictives");
    expect(texte()).not.toContain("démonstration");
  });
});

describe("« Relever maintenant » dans l'en-tête (lot 6)", () => {
  const releve = async () => ({ issue: "releve" as const, faitLe: "2026-12-16T14:32:00" });

  it.each(["telechargements", "app", "monitoring"] as const)("en version personnelle, sur %s, le bouton suit la date du dernier relevé", (section) => {
    render(<EcranDeSection section={section} audience={VUE} monetisation={VUE_MONETISATION} sante={VUE_SANTE} stores={VUE_STORES} ecran={VUE_ECRAN} releverMaintenant={releve} />);
    const entete = screen.getByRole("banner");
    expect(within(entete).getByRole("button", { name: "Relever maintenant" })).toBeTruthy();
    expect((entete.textContent ?? "").replace(/[\u00a0\u202f]/g, " ")).toMatch(/Dernier relevé le .*Relever maintenant/);
  });

  it("sans aucun relevé, l'état de l'écran nomme le bouton, qui fait le premier", () => {
    render(<EcranDeSection section="app" audience={null} monetisation={null} releverMaintenant={releve} />);
    expect(screen.getByRole("button", { name: "Relever maintenant" })).toBeTruthy();
    expect(texte()).toContain("Relever maintenant fait le premier.");
    expect(texte()).not.toContain("pnpm releve");
  });

  it("en retard, aucun second bouton sous l'état de l'écran", () => {
    const ecran: VueEcran = { ...VUE_ECRAN, etat: { etat: "en_retard", dernierReleve: "2026-12-14T06:00:00" } };
    render(<EcranDeSection section="app" audience={VUE} monetisation={null} ecran={ecran} releverMaintenant={releve} />);
    expect(screen.getAllByRole("button", { name: "Relever maintenant" })).toHaveLength(1);
  });

  it("en démonstration, jamais de bouton, même si une action est passée", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} ecran={VUE_ECRAN} demonstration releverMaintenant={releve} />);
    expect(screen.queryByRole("button", { name: "Relever maintenant" })).toBeNull();
  });
});

// Lot 7 : les stores, d'après docs/designs/lot-7.html ; posés dans les sections au lot 12.
describe("les stores et les plantages (lot 7)", () => {
  const ECRAN_A_JOUR: VueEcran = {
    dernierReleve: "2026-12-16T06:00:00",
    etat: { etat: "a_jour" },
    sources: { app: { etat: "a_jour" }, app_store: { etat: "a_jour" }, google_play: { etat: "non_branchee" }, sauvegarde: { etat: "non_branchee" } },
  };

  it("Téléchargements commence par les stores, puis les inscriptions ; Google Play non branché le dit, jamais un zéro", () => {
    render(<EcranDeSection section="telechargements" audience={VUE} stores={VUE_STORES} ecran={ECRAN_A_JOUR} />);
    expect(position("Stores")).toBeLessThan(position("Par store"));
    expect(position("Par store")).toBeLessThan(position("Inscriptions"));
    expect(position("Taux d’inscription · approché")).toBeGreaterThan(position("Inscriptions"));
    expect(texte()).toContain("Google PlayNon branché · le compte de service Google n’est pas configuré.");
  });

  it("Monitoring place les plantages après les erreurs de l'app", () => {
    render(<EcranDeSection section="monitoring" sante={VUE_SANTE} stores={VUE_STORES} ecran={ECRAN_A_JOUR} />);
    expect(position("Erreurs de l’app")).toBeLessThan(position("Plantages iOS"));
    expect(position("Plantages iOS")).toBeLessThan(position("Tâches planifiées"));
  });

  it("dit l'App Store jamais relevé, accordé au masculin", () => {
    const ecran: VueEcran = {
      ...ECRAN_A_JOUR,
      etat: { etat: "source_en_echec", source: "app_store", depuis: "2026-12-16T06:00:00", valeurDu: null, autresAJour: true },
      sources: { ...ECRAN_A_JOUR.sources, app_store: { etat: "pas_encore_relevee", depuis: "2026-12-16T06:00:00" } },
    };
    render(<EcranDeSection section="telechargements" audience={VUE} stores={VUE_STORES} ecran={ecran} />);
    expect(screen.getByRole("status").textContent).toBe("L’App Store n’a pas répondu.Il n’a encore jamais été relevé.");
  });
});

describe("la sauvegarde sur l'écran (lot 9)", () => {
  it("Monitoring montre la date de la dernière sauvegarde", () => {
    const ecran: VueEcran = { ...VUE_ECRAN, sources: { ...VUE_ECRAN.sources, app: { etat: "a_jour" }, sauvegarde: { etat: "a_jour" } } };
    render(<EcranDeSection section="monitoring" sante={VUE_SANTE} ecran={ecran} sauvegarde={SAUVEGARDE} />);
    expect(texte()).toContain("Dernière sauvegarde sur le NAS15 déc.à 07:00");
  });
});
