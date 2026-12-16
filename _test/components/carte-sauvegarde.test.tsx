// @vitest-environment jsdom
// Présentation : la carte « Dernière sauvegarde sur le NAS » (lot 9), dans le groupe « Base et sauvegarde » du bloc
// Santé technique dessiné au lot 5. Ses états viennent du composant Chiffre : une date, « Aucune », « Non branché »,
// « Pas encore relevé », et la note d'une source en échec. Un incident se dit par des mots, jamais par une couleur.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BlocSante } from "@/components/bloc-sante";
import { CarteSauvegarde } from "@/components/carte-sauvegarde";
import type { VueSauvegarde } from "@/services/sauvegarde";
import { VUE_SANTE } from "../fixtures/vues";

afterEach(cleanup);

const texte = () => (document.body.textContent ?? "").replace(/[  ]/g, " ");

const A_JOUR: VueSauvegarde = {
  derniere: "2026-12-15T07:00:12",
  dernierRecu: "2026-12-15T07:02:00",
  premierRecu: "2026-12-01T07:01:00",
  tirageVide: false,
};

describe("la carte de la dernière sauvegarde", () => {
  it("dit « Non branché » en démonstration, ou sans reçu configuré, sans jamais une date inventée", () => {
    render(<CarteSauvegarde etat={{ etat: "non_branchee" }} vue={null} />);
    expect(texte()).toBe("Dernière sauvegarde sur le NASNon branchéLe reçu de la sauvegarde ne se lit que sur le VPS.");
    cleanup();
    render(<CarteSauvegarde etat={null} vue={A_JOUR} />);
    expect(texte()).toContain("Non branché");
  });

  it("étant donné un reçu lu, donne la date et l'heure du dernier fichier écrit sur le NAS", () => {
    render(<CarteSauvegarde etat={{ etat: "a_jour" }} vue={A_JOUR} />);
    expect(texte()).toBe("Dernière sauvegarde sur le NAS15 déc.à 07:00");
  });

  it("quand le dernier tirage n'a rien écrit, garde la date du dernier fichier et le dit par des mots", () => {
    render(
      <CarteSauvegarde
        etat={{ etat: "a_jour" }}
        vue={{ ...A_JOUR, dernierRecu: "2026-12-16T07:01:00", tirageVide: true }}
      />,
    );
    expect(texte()).toBe("Dernière sauvegarde sur le NAS15 déc.à 07:00 · le tirage du 16 déc. n’a rien écrit");
  });

  it("dit « Aucune » quand aucun reçu n'a nommé de fichier, depuis le premier reçu", () => {
    render(
      <CarteSauvegarde
        etat={{ etat: "a_jour" }}
        vue={{ derniere: null, dernierRecu: "2026-12-16T07:01:00", premierRecu: "2026-12-14T07:01:00", tirageVide: true }}
      />,
    );
    expect(texte()).toBe("Dernière sauvegarde sur le NASAucunedepuis le 14 déc.");
  });

  it("quand le reçu n'a pas pu être lu, garde la dernière valeur et porte la note d'incident", () => {
    render(
      <CarteSauvegarde
        etat={{ etat: "en_echec", depuis: "2026-12-17T06:00:00", valeurDu: "2026-12-16T06:00:00" }}
        vue={A_JOUR}
      />,
    );
    expect(texte()).toBe(
      "Dernière sauvegarde sur le NAS15 déc.à 07:00Valeur du 16 déc. à 06:00 · en échec depuis le 17 déc.",
    );
  });

  it("dit « Pas encore relevé » quand le reçu n'a jamais été lu", () => {
    render(<CarteSauvegarde etat={{ etat: "pas_encore_relevee", depuis: "2026-12-14T06:00:00" }} vue={null} />);
    expect(texte()).toBe(
      "Dernière sauvegarde sur le NASPas encore relevéLe reçu de la sauvegarde n’a jamais été lu · en échec depuis le 14 déc.",
    );
  });
});

describe("la sauvegarde dans le bloc Santé technique (lot 9)", () => {
  it("montre la date de la dernière sauvegarde dans le groupe « Base et sauvegarde »", () => {
    render(<BlocSante sante={VUE_SANTE} app={{ etat: "a_jour" }} sauvegarde={{ etat: "a_jour" }} derniereSauvegarde={A_JOUR} />);
    expect(texte()).toContain("Base et sauvegarde");
    expect(texte()).toContain("Dernière sauvegarde sur le NAS15 déc.à 07:00");
  });

  it("la montre aussi quand la base de l'app n'a jamais répondu", () => {
    render(
      <BlocSante
        sante={null}
        app={{ etat: "pas_encore_relevee", depuis: "2026-12-14T06:00:00" }}
        sauvegarde={{ etat: "a_jour" }}
        derniereSauvegarde={A_JOUR}
      />,
    );
    expect(texte()).toContain("Dernière sauvegarde sur le NAS15 déc.à 07:00");
  });
});
