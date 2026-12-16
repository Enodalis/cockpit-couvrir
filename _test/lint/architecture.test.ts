// Critère du socle : « un import de la couche données depuis la présentation est refusé par le lint ».
// Les règles d'import tiennent aussi les deux autres couches : un service n'importe de la couche données que des
// types (sauf container.ts), ni React ni Next ; la couche données n'importe aucune couche au-dessus.
import path from "node:path";
import { ESLint } from "eslint";
import { describe, expect, it, vi } from "vitest";

// Le premier passage d'ESLint charge toute sa configuration (règles Next, TypeScript) : plusieurs secondes, davantage
// quand d'autres tests lourds tournent en parallèle. Le délai par défaut de 5 s le faisait échouer par intermittence.
vi.setConfig({ testTimeout: 60_000 });

const eslint = new ESLint({ cwd: process.cwd() });

/** Les messages des règles d'import pour un fichier fictif, placé à `fichier` dans le dépôt. */
async function refus(fichier: string, code: string): Promise<string[]> {
  const [resultat] = await eslint.lintText(code, { filePath: path.join(process.cwd(), fichier) });
  return resultat.messages
    .filter((m) => m.ruleId?.endsWith("no-restricted-imports"))
    .map((m) => m.message);
}

describe("la présentation n'importe pas la couche données", () => {
  it.each([
    ["src/app/page.tsx", 'import { ouvrirBase } from "@/data/base";'],
    ["src/components/chiffre.tsx", 'import { ouvrirBase } from "@/data/base";'],
    ["src/cli/releve.ts", 'import { ouvrirBase } from "@/data/base";'],
    ["src/cli/releve.ts", 'import { ouvrirBase } from "../data/base";'],
    ["src/app/page.tsx", 'import type { Releve } from "@/data/depot-releves";'],
  ])("refuse l'import dans %s : %s", async (fichier, code) => {
    expect(await refus(fichier, code)).not.toHaveLength(0);
  });

  it("admet l'import d'un service", async () => {
    expect(await refus("src/app/page.tsx", 'import { getServiceReleve } from "@/services/container";')).toEqual([]);
  });
});

describe("un service n'importe de la couche données que des types", () => {
  it.each([
    'import { ouvrirBase } from "@/data/base";',
    'import { useState } from "react";',
    'import { headers } from "next/headers";',
  ])("refuse dans un service : %s", async (code) => {
    expect(await refus("src/services/releve.ts", code)).not.toHaveLength(0);
  });

  it("admet un import de type depuis la couche données", async () => {
    expect(await refus("src/services/releve.ts", 'import type { DepotReleves } from "@/data/depot-releves";')).toEqual([]);
  });

  it("admet que container.ts importe une implémentation", async () => {
    expect(await refus("src/services/container.ts", 'import { ouvrirBase } from "@/data/base";')).toEqual([]);
  });
});

describe("la couche données n'importe aucune couche au-dessus", () => {
  it.each([
    'import { creerServiceReleve } from "@/services/releve";',
    'import Page from "@/app/page";',
    'import { Chiffre } from "@/components/chiffre";',
    'import { lancerReleve } from "@/cli/commande-releve";',
  ])("refuse dans la couche données : %s", async (code) => {
    expect(await refus("src/data/base.ts", code)).not.toHaveLength(0);
  });
});
