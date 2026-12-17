// @vitest-environment jsdom
// Présentation : le sélecteur de période (lot 4, revu au lot 10 : docs/designs/lot-10.html) et l'évolution de chaque
// chiffre, dans les sections du lot 12 (Dans l'app : comptes, notifications, monétisation ; Téléchargements : inscriptions). Le tracé est masqué au lecteur d'écran (Recharts ne dessine rien ici) : le test lit la variation écrite et
// le sélecteur.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EcranDeSection } from "@/components/ecran-de-section";
import type { VueAudience } from "@/services/audience";
import type { VueEcran } from "@/services/etat-des-sources";
import { CHIFFRES_SUIVIS, type CleDeChiffre, type VueEvolution } from "@/services/evolution";
import { VUE_MONETISATION } from "../fixtures/vues";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

beforeEach(() => replace.mockClear());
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

const NATURES: Record<CleDeChiffre, "compte" | "part" | "rapport"> = {
  utilisateurs: "compte",
  utilisateursActifs: "compte",
  chevaux: "compte",
  notificationsActivees: "part",
  notificationsEnvoyees: "rapport",
  chevauxAvecManque: "compte",
  chevauxAvecManqueAujourdhui: "compte",
  useesSansRemplacante: "compte",
  couverturesAjoutees: "compte",
  auPre: "part",
  tondus: "part",
};
const VARIATIONS: Record<CleDeChiffre, number> = {
  utilisateurs: 16,
  utilisateursActifs: 6,
  chevaux: 20,
  notificationsActivees: 0.022,
  notificationsEnvoyees: 0.2,
  chevauxAvecManque: 3,
  chevauxAvecManqueAujourdhui: -8,
  useesSansRemplacante: 0,
  couverturesAjoutees: 6,
  auPre: -0.021,
  tondus: 0.008,
};

/** Les comptes créés sur chaque période (lot 11). */
const NOUVEAUX = { 7: 28, 30: 108, 90: 231 } as const;

/** Une vue de l'évolution : `connus` jours d'historique (du plus ancien au 15 déc.), sur la période choisie. */
function vueEvolution(periode: 7 | 30 | 90, connus: number): VueEvolution {
  const jour = (n: number) => new Date(Date.parse("2026-12-15T00:00:00Z") - n * 86_400_000).toISOString().slice(0, 10);
  const nombre = Math.min(periode, connus);
  const debutHistorique = jour(connus - 1);
  const option = (p: 7 | 30 | 90) => ({
    periode: p,
    du: jour(p - 1),
    au: "2026-12-15",
    historiqueCommenceLe: connus < p ? debutHistorique : null,
  });
  const chiffres = Object.fromEntries(
    CHIFFRES_SUIVIS.map((cle) => [
      cle,
      {
        nature: NATURES[cle],
        points: Array.from({ length: nombre }, (_, i) => ({ jour: jour(nombre - 1 - i), valeur: i })),
        variation: nombre < 2 ? null : VARIATIONS[cle],
      },
    ]),
  ) as VueEvolution["chiffres"];
  return {
    periode,
    depuis: connus < periode ? debutHistorique : null,
    options: [option(7), option(30), option(90)],
    chiffres,
    nouveauxUtilisateurs: NOUVEAUX[periode],
  };
}

const texte = () => (document.body.textContent ?? "").replace(/[\u00a0\u202f]/g, " ");
/** Un segment du sélecteur de période : un bouton pressé ou non. */
const segment = (nom: string) => screen.getByRole("button", { name: nom });
const selecteur = () => screen.queryByRole("group", { name: "Période des évolutions" });

describe("le sélecteur de période", () => {
  it("propose 7, 30 et 90 jours côte à côte, 30 jours choisi, sans les dates de chaque période", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 90)} />);
    expect(selecteur()).toBeTruthy();
    expect(segment("7 jours").getAttribute("aria-pressed")).toBe("false");
    expect(segment("30 jours").getAttribute("aria-pressed")).toBe("true");
    expect(segment("90 jours").getAttribute("aria-pressed")).toBe("false");
    const t = texte();
    expect(t).toContain("Évolutions sur7 jours30 jours90 jours");
    expect(t).not.toContain("du 16 nov. au 15 déc.");
    expect(t).not.toContain("L’historique commence");
  });

  it("garde la période choisie dans l'adresse", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 90)} />);
    fireEvent.click(segment("7 jours"));
    expect(replace).toHaveBeenCalledWith("?periode=7", { scroll: false });
  });

  it("garde la période choisie quand on presse de nouveau son segment", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 90)} />);
    fireEvent.click(segment("30 jours"));
    expect(replace).not.toHaveBeenCalled();
  });

  it("n'apparaît pas sans relevé", () => {
    render(<EcranDeSection section="app" audience={null} monetisation={null} evolution={null} />);
    expect(selecteur()).toBeNull();
  });
});

describe("l'évolution de chaque chiffre", () => {
  it("Étant donné 30 relevés quotidiens, quand je choisis 30 jours, alors chaque chiffre montre son évolution sur 30 jours", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 30)} />);
    const t = texte();
    // Chaque variation (la carte des nouveaux utilisateurs est dans Téléchargements, lot 12).
    expect(t.match(/ en 30 jours/g)).toHaveLength(CHIFFRES_SUIVIS.length);
    expect(t).toContain("Utilisateurs248comptes créés+16 en 30 jours");
    expect(t).toContain("Utilisateurs actifs · approché131sur 30 jours+6 en 30 jours");
    expect(t).toContain("Chevaux3911,6 par utilisateur+20 en 30 jours");
    expect(t).toContain("Activées72 %179 utilisateurs sur 248+2,2 points en 30 jours");
    expect(t).toContain("Envoyées3,4par utilisateur, sur 30 jours+0,2 en 30 jours");
    expect(t).toContain("Chevaux avec un manque87sur 30 jours, sur 385 chevaux+3 en 30 jours");
    expect(t).toContain("Avec un manque aujourd’hui31au dernier relevé−8 en 30 jours");
    expect(t).toContain("Usées sans remplaçante27sur 74 couvertures usées0 en 30 jours");
    expect(t).toContain("sur 30 jours · comptes de plus de 7 jours+6 en 30 jours");
    expect(t).toContain("Au pré64 %246 chevaux sur 385 · 139 au box−2,1 points en 30 jours");
    expect(t).toContain("Tondus23 %89 chevaux sur 385+0,8 point en 30 jours");
  });

  it("écrit la variation sur la période choisie", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(7, 90)} />);
    expect(segment("7 jours").getAttribute("aria-pressed")).toBe("true");
    expect(texte()).toContain("Utilisateurs248comptes créés+16 en 7 jours");
  });

  it("sans évolution, montre les cartes comme avant", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} evolution={null} />);
    expect(texte()).toContain("Utilisateurs248comptes créés");
    expect(texte()).not.toContain(" en 30 jours");
  });
});

describe("une période plus longue que l'historique", () => {
  it("Étant donné 10 relevés seulement, quand je choisis 30 jours, alors l'évolution montre les 10 jours connus et dit que l'historique commence là", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 10)} />);
    const t = texte();
    expect(t.match(/L’historique commence le 6 déc\./g)).toHaveLength(1);
    expect(t.match(/ depuis le 6 déc\./g)).toHaveLength(CHIFFRES_SUIVIS.length);
    expect(t).toContain("Utilisateurs248comptes créés+16 depuis le 6 déc.");
  });

  it("ne dit rien de l'historique quand il couvre la période choisie", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(7, 10)} />);
    expect(texte()).not.toContain("L’historique commence");
  });

  it("attend le second relevé pour écrire une variation", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 1)} />);
    expect(texte().match(/Évolution dès le prochain relevé/g)).toHaveLength(CHIFFRES_SUIVIS.length);
    expect(texte()).not.toContain("+0");
  });
});

describe("la note d'incident passe avant la variation (lot 5)", () => {
  const ecran: VueEcran = {
    dernierReleve: "2026-12-15T06:00:00",
    etat: { etat: "source_en_echec", source: "app", depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00", autresAJour: false },
    sources: { app: { etat: "en_echec", depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00" }, sauvegarde: { etat: "non_branchee" } },
  };
  const note = "Valeur du 14 déc. à 06:00 · en échec depuis le 15 déc.";

  it("quand la base de l'app est en échec, chaque carte de Dans l'app montre sa note d'incident, pas sa variation", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 30)} ecran={ecran} />);
    const t = texte();
    expect(t).toContain(`Utilisateurs248comptes créés${note}`);
    expect(t).toContain(`Envoyées3,4par utilisateur, sur 30 jours${note}`);
    expect(t).toContain(`Tondus23 %89 chevaux sur 385${note}`);
    expect(t).not.toContain(" en 30 jours");
    // Chaque carte suivie.
    expect(t.split(note).length - 1).toBe(CHIFFRES_SUIVIS.length);
  });

  it("dans Téléchargements, la carte des nouveaux utilisateurs porte aussi la note d'incident", () => {
    render(<EcranDeSection section="telechargements" audience={VUE} evolution={vueEvolution(30, 30)} ecran={ecran} />);
    expect(texte()).toContain(`Nouveaux utilisateurs108comptes créés en 30 jours${note}`);
  });
});

describe("le graphique des comptes (lot 11)", () => {
  /** Les cartes qui portent un petit tracé. */
  const traces = () => document.querySelectorAll("[data-trace-evolution]");

  it("Étant donné 90 relevés, quand je choisis 30 jours, alors un seul graphique montre les utilisateurs, les actifs et les chevaux des 30 jours, avant leurs trois cartes", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 90)} />);
    expect(screen.getAllByRole("heading", { name: "Évolution des comptes" })).toHaveLength(1);
    const t = texte();
    expect(t).toContain("Évolution des comptesSur 30 jours");
    expect(t).toContain("UtilisateursUtilisateurs actifs · approchéChevaux");
    // Les valeurs de chaque jour, en texte pour le lecteur d'écran : la vue tableau du graphique.
    expect(t).toContain("16 nov. : Utilisateurs 0, Utilisateurs actifs 0, Chevaux 0");
    expect(t).toContain("15 déc. : Utilisateurs 29, Utilisateurs actifs 29, Chevaux 29");
    expect(t.indexOf("Évolution des comptes")).toBeLessThan(t.indexOf("Utilisateurs248comptes créés"));
  });

  it("retire le petit tracé des trois cartes de comptes, et le garde aux autres cartes", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 90)} />);
    expect(traces()).toHaveLength(CHIFFRES_SUIVIS.length - 3);
    expect(texte()).toContain("Utilisateurs248comptes créés+16 en 30 jours");
  });

  it("garde l'échelle de la période quand l'historique est plus court : seuls les jours connus sont écrits", () => {
    render(<EcranDeSection section="app" audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 10)} />);
    const jours = [...document.querySelectorAll("li")].map((l) => l.textContent ?? "");
    expect(jours).toContain("6 déc. : Utilisateurs 0, Utilisateurs actifs 0, Chevaux 0");
    expect(jours.some((j) => j.startsWith("5 déc. : "))).toBe(false);
  });
});

describe("les nouveaux utilisateurs de la période (lot 11)", () => {
  it.each([
    [7, "Nouveaux utilisateurs28comptes créés en 7 jours"],
    [30, "Nouveaux utilisateurs108comptes créés en 30 jours"],
    [90, "Nouveaux utilisateurs231comptes créés en 90 jours"],
  ] as const)("à %i jours, dit le nombre de comptes créés et sa période, dans le groupe Inscriptions", (periode, attendu) => {
    render(<EcranDeSection section="telechargements" audience={VUE} evolution={vueEvolution(periode, 90)} />);
    expect(texte()).toContain(`Inscriptions${attendu}`);
  });

  it("dit « Dès le prochain relevé » tant que le dernier relevé n'a pas compté les comptes créés", () => {
    render(
      <EcranDeSection
        section="telechargements"
        audience={VUE}
        evolution={{ ...vueEvolution(30, 90), nouveauxUtilisateurs: null }}
      />,
    );
    expect(texte()).toContain("Nouveaux utilisateursDès le prochain relevé");
  });
});
