// Présentation : le titre de l'onglet (lot 10), qui nomme la démonstration.
import { describe, expect, it } from "vitest";
import {
  COULEURS_DES_MOTIFS_METEO,
  COULEURS_DES_PLATEFORMES,
  COULEURS_DES_SORTES,
  couleurDeGrammage,
  nomDeGrammage,
  nomDeTache,
  titreDeLOnglet,
} from "@/components/libelles";

describe("le titre de l'onglet", () => {
  it("nomme la démonstration", () => {
    expect(titreDeLOnglet(true)).toBe("Cockpit · démonstration · Couvrir or not");
  });

  it("reste celui du cockpit dans la version personnelle", () => {
    expect(titreDeLOnglet(false)).toBe("Cockpit · Couvrir or not");
  });

  it("porte le nom de la section devant (lot 12)", () => {
    expect(titreDeLOnglet(true, "Téléchargements")).toBe("Téléchargements · Cockpit · démonstration · Couvrir or not");
    expect(titreDeLOnglet(false, "Monitoring")).toBe("Monitoring · Cockpit · Couvrir or not");
  });
});

describe("les couleurs des graphiques (lot 11)", () => {
  it("donnent à un grammage le même pas de la rampe partout : du plus léger, sombre, au plus lourd, clair ; la polaire hors de l'échelle", () => {
    expect([0, 50, 100, 150, 200, 250, 300, 350, 400, 650].map(couleurDeGrammage)).toEqual([
      "rampe-1",
      "rampe-1",
      "rampe-2",
      "rampe-2",
      "rampe-3",
      "rampe-3",
      "rampe-4",
      "rampe-4",
      "rampe-5",
      "rampe-5",
    ]);
    expect(couleurDeGrammage("polaire")).toBe("brume");
  });

  it("donnent à chaque sorte de manque sa couleur de série, dans l'ordre de déclaration, quel que soit son nombre", () => {
    expect(COULEURS_DES_SORTES).toEqual({ grammage: "serie-1", liner: "serie-2", impermeable: "serie-3", couvre_cou: "serie-4" });
  });

  it("donnent aux motifs d'échec de la météo leur couleur de série ; le cinquième en brume", () => {
    expect(COULEURS_DES_MOTIFS_METEO).toEqual({
      delai: "serie-1",
      erreur: "serie-2",
      abandonnee: "serie-3",
      quota: "serie-4",
      cle_refusee: "brume",
    });
  });

  it("donnent à chaque plateforme sa couleur, toujours la même", () => {
    expect(COULEURS_DES_PLATEFORMES).toEqual({ ios: "serie-1", android: "serie-2", web: "serie-3" });
  });
});

describe("le nom d'un grammage, sur l'axe des graphiques de grammages", () => {
  it("lie le nombre et « g » par une espace fine insécable : le libellé ne se coupe jamais entre les deux", () => {
    for (const g of [0, 50, 150, 250, 400]) {
      expect(nomDeGrammage(g)).toBe(`${g}\u202Fg`);
      expect(nomDeGrammage(g)).not.toMatch(/ /);
    }
    expect(nomDeGrammage("polaire")).toBe("Polaire");
  });
});

describe("le nom d'une tâche planifiée", () => {
  it("nomme en clair les tâches connues", () => {
    expect(nomDeTache("reception-meteo")).toBe("Réception de la météo");
    expect(nomDeTache("purge-envois")).toBe("Purge des envois");
  });

  it("rend lisible le nom technique d'une tâche inconnue : tirets et soulignés en espaces, une majuscule", () => {
    expect(nomDeTache("tache-inconnue")).toBe("Tache inconnue");
    expect(nomDeTache("ma_tache-du__soir")).toBe("Ma tache du soir");
    expect(nomDeTache("tache-99")).toBe("Tache 99");
  });
});
