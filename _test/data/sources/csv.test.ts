// Couche données : la lecture des CSV de la Play Console (lot 8). Google les sert en UTF-16 ; les cellules suivent la
// règle des CSV (guillemets doublés, virgules et retours à la ligne entre guillemets).
import { describe, expect, it } from "vitest";
import { decoderTexte, lireCsv } from "@/data/sources/csv";

const TEXTE = "Date,Pays\r\n2026-12-01,Côte d’Ivoire\r\n";
const utf16le = (texte: string, bom = true) => {
  const corps = Buffer.from(texte, "utf16le");
  return new Uint8Array(bom ? Buffer.concat([Buffer.from([0xff, 0xfe]), corps]) : corps);
};

describe("le décodage d'un fichier", () => {
  it("lit l'UTF-16 petit-boutiste, avec ou sans marque de début", () => {
    expect(decoderTexte(utf16le(TEXTE))).toBe(TEXTE);
    expect(decoderTexte(utf16le(TEXTE, false))).toBe(TEXTE);
  });

  it("lit l'UTF-16 gros-boutiste avec sa marque", () => {
    const le = Buffer.from(TEXTE, "utf16le");
    const be = Buffer.from(le).swap16();
    expect(decoderTexte(new Uint8Array(Buffer.concat([Buffer.from([0xfe, 0xff]), be])))).toBe(TEXTE);
  });

  it("lit l'UTF-8, avec ou sans marque de début", () => {
    const utf8 = Buffer.from(TEXTE, "utf8");
    expect(decoderTexte(new Uint8Array(utf8))).toBe(TEXTE);
    expect(decoderTexte(new Uint8Array(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), utf8])))).toBe(TEXTE);
  });
});

describe("la lecture d'un CSV", () => {
  it("rend les rangées, cellule par cellule, sans la dernière ligne vide", () => {
    expect(lireCsv("a,b,c\r\n1,2,3\r\n")).toEqual([["a", "b", "c"], ["1", "2", "3"]]);
    expect(lireCsv("a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("garde les virgules, les guillemets doublés et les retours à la ligne entre guillemets", () => {
    expect(lireCsv('nom,terme\r\n"Other","couverture, ""imperméable""\r\nhiver"\r\n')).toEqual([
      ["nom", "terme"],
      ["Other", 'couverture, "imperméable"\r\nhiver'],
    ]);
  });

  it("garde les cellules vides", () => {
    expect(lireCsv("a,b,c\n,,3\n")).toEqual([["a", "b", "c"], ["", "", "3"]]);
  });
});
