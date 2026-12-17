// Présentation : pnpm base:copier (lot 9), la copie de la base après le relevé. Elle répond en JSON ; un échec sort en
// phrase fixe avec son code, jamais le message brut (il peut nommer un chemin).
import { describe, expect, it } from "vitest";
import { lancerCopie } from "@/cli/commande-copie";

function sortie() {
  const lignes: string[] = [];
  return { lignes, ecrire: (texte: string) => lignes.push(texte) };
}

describe("la commande de la copie de la base", () => {
  it("dit où la copie est écrite, ou qu'il n'y a pas de chemin", async () => {
    const out = sortie();
    expect(await lancerCopie(async () => ({ vers: "/donnees/cockpit-copie.db" }), out.ecrire, out.ecrire)).toBe(0);
    expect(JSON.parse(out.lignes[0])).toEqual({ copie: "/donnees/cockpit-copie.db" });
    const vide = sortie();
    expect(await lancerCopie(async () => null, vide.ecrire, vide.ecrire)).toBe(0);
    expect(JSON.parse(vide.lignes[0])).toEqual({ copie: null, raison: "COCKPIT_COPIE_DB absente" });
  });

  it("sort en erreur par une phrase fixe avec le code, jamais le message brut", async () => {
    const out = sortie();
    const err = sortie();
    const echec = async () => {
      throw Object.assign(new Error("SQLITE_CANTOPEN: unable to open /chemin/secret/cockpit-copie.db"), { code: "SQLITE_CANTOPEN" });
    };
    expect(await lancerCopie(echec, out.ecrire, err.ecrire)).toBe(1);
    expect(out.lignes).toEqual([]);
    expect(JSON.parse(err.lignes.join(""))).toEqual({ erreur: "La copie de la base n’a pas pu être écrite (SQLITE_CANTOPEN)." });
    const sansCode = sortie();
    await lancerCopie(async () => Promise.reject(new Error("/chemin/secret")), sansCode.ecrire, sansCode.ecrire);
    expect(JSON.parse(sansCode.lignes.join(""))).toEqual({ erreur: "La copie de la base n’a pas pu être écrite." });
  });
});
