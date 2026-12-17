// Couche données : le lecteur du reçu de la sauvegarde (lot 9). Le NAS envoie au VPS, après chaque tirage, un reçu en
// `clé=valeur` ; une copie lisible par le cockpit en est faite sur le VPS. Le lecteur n'en garde que deux clés : le moment
// du reçu et le fichier écrit sur le NAS (ou « aucun »). Fixtures écrites à la main, dans _test/fixtures/sauvegarde/.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ErreurAffichable } from "@/lib/erreurs";
import { TAILLE_MAX_DU_RECU, creerSourceSauvegardeFichier, lireRecu, lireSansSuivreDeLien } from "@/data/sources/sauvegarde";

const FIXTURES = join(__dirname, "..", "..", "fixtures", "sauvegarde");
const fixture = (nom: string) => readFileSync(join(FIXTURES, nom), "utf8");

describe("le reçu de la sauvegarde", () => {
  it("donne le moment du reçu et celui du fichier écrit sur le NAS, en UTC", () => {
    expect(lireRecu(fixture("recu-a-jour.txt"))).toEqual({
      recuLe: "2026-12-16T06:02:31Z",
      fichierLe: "2026-12-16T06:00:12Z",
    });
  });

  it("dit qu'un tirage n'a écrit aucun fichier", () => {
    expect(lireRecu(fixture("recu-tirage-vide.txt"))).toEqual({ recuLe: "2026-12-17T06:01:04Z", fichierLe: null });
  });

  it("ignore les autres clés, et les lignes vides", () => {
    expect(lireRecu("autre=chose\n\nrecu_le=2026-12-16T06:02:31Z\nfichier=aucun\ncle_future=1\n")).toEqual({
      recuLe: "2026-12-16T06:02:31Z",
      fichierLe: null,
    });
  });

  it.each([
    ["sans moment de reçu", "fichier=aucun\n"],
    ["sans fichier", "recu_le=2026-12-16T06:02:31Z\n"],
    ["un moment mal formé", "recu_le=16/12/2026\nfichier=aucun\n"],
    ["un fichier mal nommé", "recu_le=2026-12-16T06:02:31Z\nfichier=autre.sql\n"],
    ["une clé en double", "recu_le=2026-12-16T06:02:31Z\nfichier=aucun\nfichier=aucun\n"],
    ["une ligne sans signe égal", "recu_le=2026-12-16T06:02:31Z\nfichier=aucun\nn'importe quoi\n"],
    ["un texte vide", ""],
  ])("refuse un reçu %s", (_, texte) => {
    expect(() => lireRecu(texte)).toThrow(/reçu de la sauvegarde/);
  });
});

describe("la source de la sauvegarde", () => {
  it("lit la copie du reçu sur le disque", async () => {
    const source = creerSourceSauvegardeFichier({ chemin: join(FIXTURES, "recu-a-jour.txt") });
    expect(await source.lire()).toEqual({ recuLe: "2026-12-16T06:02:31Z", fichierLe: "2026-12-16T06:00:12Z" });
  });

  it("échoue, en le disant, quand la copie du reçu est absente", async () => {
    const source = creerSourceSauvegardeFichier({ chemin: join(FIXTURES, "absent.txt") });
    await expect(source.lire()).rejects.toThrow("Le reçu de la sauvegarde est absent.");
  });

  it("refuse un reçu de plus de 4 Kio, sans le lire", async () => {
    const lireFichier = async () => Buffer.alloc(TAILLE_MAX_DU_RECU + 1, "a");
    const source = creerSourceSauvegardeFichier({ chemin: "recu.txt", lireFichier });
    await expect(source.lire()).rejects.toThrow("Le reçu de la sauvegarde dépasse 4 Kio.");
  });

  it("rend le message d'un échec de lecture, sans le chemin", async () => {
    const lireFichier = async () => {
      throw Object.assign(new Error("EACCES: permission denied, open '/un/chemin'"), { code: "EACCES" });
    };
    const source = creerSourceSauvegardeFichier({ chemin: "/un/chemin", lireFichier });
    await expect(source.lire()).rejects.toThrow("Le reçu de la sauvegarde est illisible (EACCES).");
  });
});

describe("la lecture de la copie du reçu sur le disque (revue de sécurité)", () => {
  const dossiers: string[] = [];
  afterEach(() => {
    for (const d of dossiers.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const dossier = () => {
    const d = mkdtempSync(join(tmpdir(), "cockpit-recu-"));
    dossiers.push(d);
    return d;
  };
  const message = (chemin: string) =>
    creerSourceSauvegardeFichier({ chemin })
      .lire()
      .then(
        () => null,
        (e: Error) => {
          expect(e).toBeInstanceOf(ErreurAffichable);
          return e.message;
        },
      );

  it("ne lit que 4 097 octets au plus, et refuse alors le reçu", async () => {
    const chemin = join(dossier(), "recu.txt");
    writeFileSync(chemin, "a".repeat(100_000));
    expect((await lireSansSuivreDeLien(chemin, TAILLE_MAX_DU_RECU + 1)).length).toBe(TAILLE_MAX_DU_RECU + 1);
    expect(await message(chemin)).toBe("Le reçu de la sauvegarde dépasse 4 Kio.");
  });

  it("refuse ce qui n'est pas un fichier ordinaire (un dossier)", async () => {
    const chemin = join(dossier(), "recu.txt");
    mkdirSync(chemin);
    expect(await message(chemin)).toMatch(/^Le reçu de la sauvegarde (n’est pas un fichier ordinaire\.|est illisible \((EISDIR|EPERM|EACCES)\)\.)$/);
  });

  it.skipIf(process.platform === "win32")("ne suit pas un lien symbolique posé à la place de la copie", async () => {
    const d = dossier();
    writeFileSync(join(d, "ailleurs.txt"), "recu_le=2026-12-16T06:02:31Z\nfichier=aucun\n");
    symlinkSync(join(d, "ailleurs.txt"), join(d, "recu.txt"));
    expect(await message(join(d, "recu.txt"))).toBe("Le reçu de la sauvegarde est illisible (ELOOP).");
  });

  it.skipIf(process.platform === "win32")("ne bloque pas sur un tube nommé posé à la place de la copie", async () => {
    const chemin = join(dossier(), "recu.txt");
    expect(spawnSync("mkfifo", [chemin]).status).toBe(0);
    expect(await message(chemin)).toBe("Le reçu de la sauvegarde n’est pas un fichier ordinaire.");
  });
});
