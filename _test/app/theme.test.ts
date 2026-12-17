// Critère du socle : « les jetons de la planche sont dans le thème du projet et docs/design-system.md les décrit ».
// Le design system fait foi : chaque jeton de couleur qu'il décrit existe dans globals.css avec la même valeur, et
// globals.css n'écrit aucune couleur qui ne soit un jeton décrit.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const designSystem = readFileSync("docs/design-system.md", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

/** Les jetons de couleur des tableaux du design system : `jeton` → valeur hexadécimale. */
function jetonsDocumentes(): Map<string, string> {
  const jetons = new Map<string, string>();
  for (const ligne of designSystem.split("\n")) {
    if (!ligne.startsWith("|")) continue;
    const nom = ligne.match(/`([a-z][a-z0-9-]*)`/);
    const valeur = ligne.match(/`(#[0-9A-Fa-f]{6})`/);
    if (nom && valeur) jetons.set(nom[1], valeur[1].toUpperCase());
  }
  return jetons;
}

/** Les propriétés personnalisées déclarées dans globals.css : `--nom` → valeur brute (la dernière l'emporte). */
function proprietes(): Map<string, string> {
  const props = new Map<string, string>();
  for (const [, nom, valeur] of css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) props.set(nom, valeur.trim());
  return props;
}

/** La valeur d'une propriété, en suivant les `var(--…)`. */
function resoudre(nom: string, props: Map<string, string>, vus: string[] = []): string | undefined {
  const valeur = props.get(nom);
  const renvoi = valeur?.match(/^var\((--[a-z0-9-]+)\)$/);
  if (renvoi && !vus.includes(renvoi[1])) return resoudre(renvoi[1], props, [...vus, nom]);
  return valeur;
}

const COULEUR = /#[0-9A-Fa-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(|oklab\(/;

describe("le thème reprend les jetons du design system", () => {
  const jetons = jetonsDocumentes();
  const props = proprietes();

  it("lit bien les jetons du design system", () => {
    for (const jeton of ["nuit", "foin", "brume", "froid", "trop-chaud", "serie-1", "serie-4", "couv-violet"]) {
      expect(jetons.has(jeton), jeton).toBe(true);
    }
  });

  it("déclare chaque jeton documenté, avec sa valeur", () => {
    for (const [jeton, valeur] of jetons) {
      expect(resoudre(`--${jeton}`, props)?.toUpperCase(), jeton).toBe(valeur);
    }
  });

  it("en fait des utilitaires Tailwind (bg-nuit, text-foin…)", () => {
    for (const jeton of jetons.keys()) {
      expect(props.get(`--color-${jeton}`), jeton).toBe(`var(--${jeton})`);
    }
  });

  it("n'écrit aucune couleur hors d'un jeton documenté", () => {
    for (const [nom, valeur] of props) {
      if (COULEUR.test(valeur)) expect(jetons.has(nom.slice(2)), `${nom}: ${valeur}`).toBe(true);
    }
  });

  it("branche les variables de shadcn sur les jetons", () => {
    const attendu: Record<string, string> = {
      "--background": "--nuit",
      "--foreground": "--foin",
      "--card": "--nuit-carte",
      "--card-foreground": "--foin",
      "--popover": "--nuit-haute",
      "--muted-foreground": "--brume",
      "--border": "--nuit-trait",
      "--primary": "--foin",
      "--primary-foreground": "--nuit",
      "--destructive": "--erreur",
      "--chart-1": "--serie-1",
      "--chart-2": "--serie-2",
      "--chart-3": "--serie-3",
      "--chart-4": "--serie-4",
      // Le menu des sections (lot 12, shadcn Sidebar).
      "--sidebar": "--nuit",
      "--sidebar-foreground": "--brume",
      "--sidebar-accent": "--nuit-haute",
      "--sidebar-accent-foreground": "--foin",
      "--sidebar-border": "--nuit-trait",
      "--sidebar-ring": "--brume",
    };
    for (const [variable, jeton] of Object.entries(attendu)) {
      expect(props.get(variable), variable).toBe(`var(${jeton})`);
    }
  });

  it("met les chiffres en Archivo, comme les titres", () => {
    expect(props.get("--font-chiffre")).toBe(props.get("--font-heading"));
    expect(props.get("--font-heading")).toMatch(/archivo/i);
    expect(props.get("--font-sans")).toMatch(/inter/i);
  });
});
