// @vitest-environment jsdom
// Présentation : le bloc Santé technique (lot 5), d'après la maquette docs/designs/lot-5.html ; le contenu de la
// section Monitoring depuis le lot 12, où chaque groupe suit sa propre source.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BlocSante } from "@/components/bloc-sante";
import { VUE_SANTE, VUE_STORES } from "../fixtures/vues";

afterEach(cleanup);

/** Le texte de la page, espaces insécables ramenés à des espaces ordinaires. */
const texte = () => (document.body.textContent ?? "").replace(/[\u00a0\u202f]/g, " ");

const A_JOUR = { app: { etat: "a_jour" as const }, sauvegarde: { etat: "non_branchee" as const } };
const EN_ECHEC = {
  app: { etat: "en_echec" as const, depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00" },
  sauvegarde: { etat: "non_branchee" as const },
};

describe("le bloc Santé technique", () => {
  it("a ses quatre groupes, la météo en premier, sans titre de bloc : le titre est celui de la section Monitoring (lot 12)", () => {
    render(<BlocSante sante={VUE_SANTE} {...A_JOUR} />);
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    for (const groupe of ["Erreurs de l’app", "Tâches planifiées", "Météo", "Base et sauvegarde"]) {
      expect(screen.getByText(groupe)).toBeTruthy();
    }
    expect(texte().indexOf("Météo")).toBe(0);
  });

  it("étant donné des erreurs de deux versions sur les deux plateformes, les montre par jour, par version, par plateforme et par origine", () => {
    render(<BlocSante sante={VUE_SANTE} {...A_JOUR} />);
    const t = texte();
    expect(t).toContain("Erreurs remontées51sur 30 jours");
    expect(t).toContain("Erreurs hier3reçues le 14 déc.");
    expect(t).toContain("Sur 30 jours · 51 erreurs, iOS 36 et Android 15");
    // Les valeurs des graphiques, en texte pour le lecteur d'écran.
    expect(t).toContain("14 déc. : iOS 2, Android 1");
    expect(t).toContain("1.3.1 : 27");
    expect(t).toContain("Requête : 24");
    expect(t).toContain("Exception : 4");
  });

  it("commence par la météo, puis les erreurs de l'app, comptées à part (lot 11)", () => {
    render(<BlocSante sante={VUE_SANTE} {...A_JOUR} />);
    const t = texte();
    const ordre = ["Météo", "Erreurs de l’app", "Tâches planifiées", "Base et sauvegarde"].map((g) => t.indexOf(g));
    expect(ordre).toEqual([...ordre].sort((a, b) => a - b));
    expect(t.indexOf("Réceptions en échec")).toBeLessThan(t.indexOf("Erreurs remontées"));
    expect(t).toContain("Erreurs remontées51sur 30 jours");
    expect(t).not.toContain("dont météo");
  });

  it("empile les erreurs par version et par origine par plateforme, le total écrit, la répartition pour le lecteur d'écran (lot 11)", () => {
    render(<BlocSante sante={VUE_SANTE} {...A_JOUR} />);
    const t = texte();
    expect(t).toContain("1.3.1 : 27 (iOS 19, Android 8)");
    expect(t).toContain("Requête : 24 (iOS 17, Android 7)");
  });

  it("Étant donné des erreurs Android et aucune erreur iOS, quand j'ouvre le bloc, alors Android garde sa couleur, serie-2 (lot 11)", () => {
    const seulementAndroid = (p: { ios: number; android: number; web: number }) => ({ ios: 0, android: p.ios + p.android, web: 0 });
    const sante = {
      ...VUE_SANTE,
      erreurs: {
        ...VUE_SANTE.erreurs,
        parJour: VUE_SANTE.erreurs.parJour.map((j) => ({ ...j, parPlateforme: seulementAndroid(j.parPlateforme) })),
        parPlateforme: { ios: 0, android: 51, web: 0 },
        parVersion: VUE_SANTE.erreurs.parVersion.map((v) => ({ ...v, parPlateforme: seulementAndroid(v.parPlateforme) })),
        parOrigine: VUE_SANTE.erreurs.parOrigine.map((o) => ({ ...o, parPlateforme: seulementAndroid(o.parPlateforme) })),
      },
    };
    const { container } = render(<BlocSante sante={sante} {...A_JOUR} />);
    const carres = [...container.querySelectorAll("li > span")].filter((s) => /\bbg-serie-\d\b/.test(s.className));
    expect(carres.length).toBeGreaterThan(0);
    for (const carre of carres) {
      expect(carre.parentElement?.textContent).toBe("Android");
      expect(carre.className).toContain("bg-serie-2");
    }
  });

  it("dit le nombre de tâches en échec et les échecs sur 30 jours", () => {
    render(<BlocSante sante={VUE_SANTE} {...A_JOUR} />);
    const t = texte();
    expect(t).toContain("En échec1sur 9 tâches, à leur dernier passage");
    expect(t).toContain("Échecs3sur 30 jours, pour 2 970 passages");
  });

  it("montre les réceptions de la météo en échec, le dernier échec et son motif", () => {
    render(<BlocSante sante={VUE_SANTE} {...A_JOUR} />);
    const t = texte();
    expect(t).toContain("Réceptions en échec6sur 30 jours, sur 2 014 tentatives");
    expect(t).toContain("Dernier échec12 déc.à 17:00 · délai dépassé");
    expect(t).toContain("Délai : 3");
  });

  it("dit « Aucun » quand la météo n'a pas échoué sur 30 jours", () => {
    render(<BlocSante sante={{ ...VUE_SANTE, meteo: { ...VUE_SANTE.meteo, dernierEchec: null } }} {...A_JOUR} />);
    expect(texte()).toContain("Dernier échecAucunsur 30 jours");
  });

  it("rapporte la taille de la base à la limite de l'offre gratuite", () => {
    render(<BlocSante sante={VUE_SANTE} {...A_JOUR} />);
    expect(texte()).toContain("Taille de la base142 Mo28 % des 500 Mo de l’offre gratuite");
  });

  it("dit que la sauvegarde n'est pas branchée, sans valeur", () => {
    render(<BlocSante sante={VUE_SANTE} {...A_JOUR} />);
    expect(texte()).toContain("Dernière sauvegarde sur le NASNon branchéLe reçu de la sauvegarde ne se lit que sur le VPS.");
  });

  it("quand la base de l'app est en échec, chaque carte et chaque graphique de la source porte la date de ses valeurs", () => {
    render(<BlocSante sante={VUE_SANTE} {...EN_ECHEC} />);
    const t = texte();
    expect(t).toContain("Erreurs remontées51sur 30 joursValeur du 14 déc. à 06:00 · en échec depuis le 15 déc.");
    expect(t).toContain("142 Mo28 % des 500 Mo de l’offre gratuiteValeur du 14 déc. à 06:00 · en échec depuis le 15 déc.");
    expect(t).toContain("Erreurs par jourSur 30 jours · 51 erreurs, iOS 36 et Android 15Valeurs du 14 déc. à 06:00 · en échec depuis le 15 déc.");
    expect(t).toContain("Les tâches du serveurSur 30 jours · les travaux planifiés de la base de l’appValeurs du 14 déc. à 06:00");
    // La sauvegarde est une autre source : elle ne porte pas la note.
    expect(t).toContain("Dernière sauvegarde sur le NASNon branchéLe reçu de la sauvegarde ne se lit que sur le VPS.");
  });

  it("quand la base de l'app n'a jamais répondu, ses cartes disent « Pas encore relevé »", () => {
    render(
      <BlocSante
        sante={null}
        app={{ etat: "pas_encore_relevee", depuis: "2026-12-14T06:00:00" }}
        sauvegarde={{ etat: "non_branchee" }}
      />,
    );
    const t = texte();
    expect(t).toContain("Erreurs remontéesPas encore relevéLa base de l’app n’a jamais répondu · en échec depuis le 14 déc.");
    expect(t).toContain("Taille de la basePas encore relevé");
    expect(t).not.toMatch(/\d+ Mo/);
  });

  it("tant qu'aucun relevé n'a lu la santé technique, ne montre que ce qui vient d'autres sources : la carte de la sauvegarde (lot 12)", () => {
    // Le texte du bloc seul : Recharts laisse dans la page un élément de mesure des tests précédents.
    const { container } = render(<BlocSante sante={null} {...A_JOUR} />);
    expect(container.textContent).toBe("Base et sauvegardeDernière sauvegarde sur le NASNon branchéLe reçu de la sauvegarde ne se lit que sur le VPS.");
  });

  it("montre les plantages même sans santé lue : ils viennent de l'App Store (lot 12)", () => {
    render(<BlocSante sante={null} app={{ etat: "non_branchee" }} sauvegarde={{ etat: "non_branchee" }} stores={VUE_STORES} etatsDesStores={{ app_store: { etat: "a_jour" }, google_play: { etat: "non_branchee" } }} />);
    expect(texte()).toContain("Plantages iOS11sur 30 jours, jusqu’au 14 déc.");
    expect(texte()).toContain("Erreurs remontéesNon branchéLa base de l’app n’est pas reliée au relevé.");
  });
});

describe("la ponctuation des notes d'incident", () => {
  it("ne double pas le point après un mois abrégé, et en met un après un mois entier", () => {
    render(
      <BlocSante
        sante={VUE_SANTE}
        app={{ etat: "en_echec", depuis: "2026-05-15T06:00:00", valeurDu: "2026-05-14T06:00:00" }}
        sauvegarde={{ etat: "non_branchee" }}
      />,
    );
    expect(texte()).toContain("Valeur du 14 mai à 06:00 · en échec depuis le 15 mai.");
    cleanup();
    render(<BlocSante sante={VUE_SANTE} app={{ etat: "en_echec", depuis: "2026-12-15T06:00:00", valeurDu: "2026-12-14T06:00:00" }} sauvegarde={null} />);
    expect(texte()).toContain("en échec depuis le 15 déc.");
    expect(texte()).not.toContain("déc..");
    cleanup();
    render(<BlocSante sante={null} app={{ etat: "pas_encore_relevee", depuis: "2026-12-14T06:00:00" }} sauvegarde={null} />);
    expect(texte()).not.toContain("déc..");
  });
});
