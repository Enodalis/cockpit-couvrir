// Couche service : le contrôle de l'en-tête Host (revue de sécurité, rebinding DNS). En version personnelle, l'écran ne
// répond qu'aux adresses que le lanceur lui a données (l'adresse tailnet et son port, et les noms de HOTES_ADMIS) ; en
// démonstration, rien ne change.
import { describe, expect, it } from "vitest";
import { hoteAdmis } from "@/services/hotes";

const personnel = (hotesAdmis: string[]) => ({ personnel: true, hotesAdmis });

describe("le contrôle de l'en-tête Host", () => {
  it("en démonstration, admet tout : rien ne change", () => {
    expect(hoteAdmis("demo.example", { personnel: false, hotesAdmis: [] })).toBe(true);
    expect(hoteAdmis(null, { personnel: false, hotesAdmis: [] })).toBe(true);
  });

  it("en version personnelle, n'admet que l'adresse et le port donnés par le lanceur, et les noms admis", () => {
    const reglage = personnel(["100.101.102.103:3080", "ecran.exemple:3080"]);
    expect(hoteAdmis("100.101.102.103:3080", reglage)).toBe(true);
    expect(hoteAdmis("Ecran.Exemple:3080", reglage)).toBe(true);
    expect(hoteAdmis("ecran.exemple:3080.", reglage)).toBe(false);
  });

  it.each([
    ["un nom qu'un attaquant fait pointer vers le VPS (rebinding DNS)", "attaquant.example:3080"],
    ["la bonne adresse sur un autre port", "100.101.102.103:80"],
    ["la bonne adresse sans port", "100.101.102.103"],
    ["un en-tête absent", null],
    ["un en-tête vide", ""],
  ])("en version personnelle, refuse %s", (_, hote) => {
    expect(hoteAdmis(hote, personnel(["100.101.102.103:3080"]))).toBe(false);
  });

  it("en version personnelle sans liste (pnpm dev ou start sur la machine), n'admet que la boucle locale écrite en chiffres", () => {
    expect(hoteAdmis("127.0.0.1:3000", personnel([]))).toBe(true);
    expect(hoteAdmis("localhost:3000", personnel([]))).toBe(true);
    expect(hoteAdmis("[::1]:3000", personnel([]))).toBe(true);
    expect(hoteAdmis("attaquant.example:3000", personnel([]))).toBe(false);
    expect(hoteAdmis("100.101.102.103:3080", personnel([]))).toBe(false);
  });
});
