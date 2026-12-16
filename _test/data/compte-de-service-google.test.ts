// Couche données : le fichier du compte de service Google (lot 8), lu hors du dépôt. Le champ de l'adresse est celui que
// Google écrit dans ce fichier : l'adresse du compte de service, jamais celle d'un utilisateur. Clé générée dans le test.
import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { chargerCompteDeService, lireCompteDeService } from "@/data/compte-de-service-google";
import { ErreurGoogle } from "@/data/jeton-google";

const CLE = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const ADRESSE = "cockpit-releve@example.com";
const COMPTE = { adresse: ADRESSE, cle: CLE };
/** Le fichier JSON d'un compte de service, de la forme de celui que Google fait télécharger. */
const FICHIER = JSON.stringify({ type: "service_account", client_email: ADRESSE, private_key: CLE, token_uri: "https://oauth2.googleapis.com/token" });

describe("le fichier du compte de service", () => {
  it("donne l'adresse et la clé", () => {
    expect(lireCompteDeService(FICHIER)).toEqual(COMPTE);
  });

  it("refuse un fichier incomplet sans en répéter le contenu", () => {
    const sansCle = JSON.stringify({ client_email: ADRESSE });
    for (const texte of [sansCle, "{pas du json", ""]) {
      const essai = () => lireCompteDeService(texte);
      expect(essai).toThrow(ErreurGoogle);
      try {
        essai();
      } catch (e) {
        expect((e as ErreurGoogle).cas).toBe("fichier_illisible");
        expect((e as Error).message).not.toContain(ADRESSE);
      }
    }
  });
});

describe("le chargement du fichier", () => {
  it("lit le fichier au chemin donné", async () => {
    const lus: string[] = [];
    const compte = await chargerCompteDeService("/hors/du/depot/compte.json", async (chemin) => {
      lus.push(chemin);
      return FICHIER;
    });
    expect(compte).toEqual(COMPTE);
    expect(lus).toEqual(["/hors/du/depot/compte.json"]);
  });

  it("dit le fichier illisible sans répéter le chemin", async () => {
    const essai = chargerCompteDeService("/hors/du/depot/compte.json", async () => {
      throw new Error("ENOENT: /hors/du/depot/compte.json");
    });
    await expect(essai).rejects.toMatchObject({ cas: "fichier_illisible" });
    await expect(essai).rejects.not.toThrow("/hors/du/depot");
  });
});
