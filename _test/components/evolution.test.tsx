// @vitest-environment jsdom
// Présentation : le choix de période et l'évolution de chaque chiffre (lot 4), d'après docs/designs/lot-4.html. Le
// tracé est masqué au lecteur d'écran (Recharts ne dessine rien ici) : le test lit la variation écrite et le choix.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EcranCockpit } from "@/components/ecran-cockpit";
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
  return { periode, depuis: connus < periode ? debutHistorique : null, options: [option(7), option(30), option(90)], chiffres };
}

const texte = () => (document.body.textContent ?? "").replace(/[\u00a0\u202f]/g, " ");
const radio = (nom: string) => screen.getByRole("radio", { name: new RegExp(`^${nom}`) });

describe("le choix de période", () => {
  it("propose 7, 30 et 90 jours sous l'en-tête, 30 jours coché, avec les dates de chaque période", () => {
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 90)} />);
    expect(screen.getByRole("radiogroup", { name: "Période des évolutions" })).toBeTruthy();
    expect(radio("7 jours").getAttribute("aria-checked")).toBe("false");
    expect(radio("30 jours").getAttribute("aria-checked")).toBe("true");
    expect(radio("90 jours").getAttribute("aria-checked")).toBe("false");
    const t = texte();
    expect(t).toContain("7 joursdu 9 au 15 déc.");
    expect(t).toContain("30 joursdu 16 nov. au 15 déc.");
    expect(t).toContain("90 joursdu 17 sept. au 15 déc.");
  });

  it("garde la période choisie dans l'adresse", () => {
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 90)} />);
    fireEvent.click(radio("7 jours"));
    expect(replace).toHaveBeenCalledWith("?periode=7", { scroll: false });
  });

  it("n'apparaît pas sans relevé", () => {
    render(<EcranCockpit audience={null} monetisation={null} evolution={null} />);
    expect(screen.queryByRole("radiogroup")).toBeNull();
  });
});

describe("l'évolution de chaque chiffre", () => {
  it("Étant donné 30 relevés quotidiens, quand je choisis 30 jours, alors chaque chiffre montre son évolution sur 30 jours", () => {
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 30)} />);
    const t = texte();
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
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(7, 90)} />);
    expect(radio("7 jours").getAttribute("aria-checked")).toBe("true");
    expect(texte()).toContain("Utilisateurs248comptes créés+16 en 7 jours");
  });

  it("sans évolution, montre les cartes comme avant", () => {
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} evolution={null} />);
    expect(texte()).toContain("Utilisateurs248comptes créés");
    expect(texte()).not.toContain(" en 30 jours");
  });
});

describe("une période plus longue que l'historique", () => {
  it("Étant donné 10 relevés seulement, quand je choisis 30 jours, alors l'évolution montre les 10 jours connus et dit que l'historique commence là", () => {
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 10)} />);
    const t = texte();
    expect(t).toContain("7 joursdu 9 au 15 déc.");
    expect(t).toContain("30 joursl’historique commence le 6 déc.");
    expect(t).toContain("90 joursl’historique commence le 6 déc.");
    expect(t.match(/ depuis le 6 déc\./g)).toHaveLength(CHIFFRES_SUIVIS.length);
    expect(t).toContain("Utilisateurs248comptes créés+16 depuis le 6 déc.");
  });

  it("attend le second relevé pour écrire une variation", () => {
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 1)} />);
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

  it("quand la base de l'app est en échec, chaque carte des blocs Audience et Monétisation montre sa note d'incident, pas sa variation", () => {
    render(<EcranCockpit audience={VUE} monetisation={VUE_MONETISATION} evolution={vueEvolution(30, 30)} ecran={ecran} />);
    const t = texte();
    expect(t).toContain(`Utilisateurs248comptes créés${note}`);
    expect(t).toContain(`Envoyées3,4par utilisateur, sur 30 jours${note}`);
    expect(t).toContain(`Tondus23 %89 chevaux sur 385${note}`);
    expect(t).not.toContain(" en 30 jours");
    expect(t.split(note).length - 1).toBe(CHIFFRES_SUIVIS.length);
  });
});
