// Présentation : la commande du relevé, seconde porte d'entrée. Elle répond en JSON et ne sort en erreur que si
// elle n'a pas pu tourner.
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { afterAll, describe, expect, it } from "vitest";
import { lancerReleve } from "@/cli/commande-releve";
import { ErreurAffichable } from "@/services/releve";
import { MIGRATIONS } from "@/data/schema";

function sortie() {
  const lignes: string[] = [];
  return { lignes, ecrire: (texte: string) => lignes.push(texte) };
}

describe("la commande du relevé", () => {
  it("écrit le résultat du relevé en JSON et sort sans erreur", async () => {
    const out = sortie();
    const err = sortie();
    const code = await lancerReleve({ relever: async () => ({ sources: [] }) }, out.ecrire, err.ecrire);
    expect(code).toBe(0);
    expect(JSON.parse(out.lignes.join(""))).toEqual({ sources: [] });
    expect(err.lignes).toEqual([]);
  });

  it("sort en erreur, avec une phrase fixe en JSON et jamais le message brut, quand le relevé n'a pas pu tourner", async () => {
    const out = sortie();
    const err = sortie();
    const code = await lancerReleve(
      { relever: async () => Promise.reject(new Error("SQLITE_CANTOPEN: libsql://base-secrete.invalid?authToken=jeton")) },
      out.ecrire,
      err.ecrire,
    );
    expect(code).toBe(1);
    expect(out.lignes).toEqual([]);
    expect(JSON.parse(err.lignes.join(""))).toEqual({ erreur: "Le relevé n’a pas pu tourner (base du cockpit illisible ou configuration invalide)." });
    expect(err.lignes.join("")).not.toMatch(/secrete|jeton|SQLITE/);
  });

  it("répète telle quelle la phrase fixe d'un service, comme celle de l'historique sur une base déjà remplie", async () => {
    const err = sortie();
    const phrase = "La base contient déjà des relevés : l'historique fictif ne s'écrit que dans une base vide.";
    const code = await lancerReleve({ relever: async () => Promise.reject(new ErreurAffichable(phrase)) }, () => {}, err.ecrire);
    expect(code).toBe(1);
    expect(JSON.parse(err.lignes.join(""))).toEqual({ erreur: phrase });
  });
});

describe("pnpm releve, de bout en bout", () => {
  const dossier = mkdtempSync(path.join(tmpdir(), "cockpit-"));
  // Sous Windows, le fichier de base reste verrouillé un instant après sa fermeture : la suppression réessaie.
  afterAll(() => rmSync(dossier, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }));

  it("relève le jeu fictif dans la base de COCKPIT_DB_URL et répond", async () => {
    const fichier = path.join(dossier, "cockpit.db");
    const url = pathToFileURL(fichier).href;
    const tsx = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
    const { stdout } = await promisify(execFile)(process.execPath, [tsx, "src/cli/releve.ts"], {
      // Jamais la vraie base de l’app : le jeu fictif, quel que soit l’environnement de la machine.
      env: { ...process.env, COCKPIT_DB_URL: url, COCKPIT_MODE: "demonstration", COCKPIT_APP_DB_URL: "", ASC_ISSUER_ID: "", GOOGLE_PLAY_BUCKET: "" },
    });
    const reponse = JSON.parse(stdout);
    // Lots 7 et 8 : l'App Store et Google Play fictifs sont relevés ; la sauvegarde ne se lit que sur le VPS.
    expect(reponse.sources).toEqual([
      { nom: "app", etat: "relevée" },
      { nom: "app_store", etat: "relevée" },
      { nom: "google_play", etat: "relevée" },
      { nom: "sauvegarde", etat: "non branchée" },
    ]);
    expect(reponse.faitLe).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);

    // La base est relue dans un processus à part : sous Windows, un client libsql ouvert ici garderait le fichier
    // verrouillé jusqu'à la fin des tests, et le dossier temporaire ne pourrait pas être supprimé.
    const lecture = `import("@libsql/client").then(async ({ createClient }) => {
      const base = createClient({ url: ${JSON.stringify(url)} });
      const version = await base.execute("SELECT version FROM schema_version");
      const audience = await base.execute("SELECT utilisateurs FROM audience");
      const sante = await base.execute("SELECT taille_base FROM sante");
      process.stdout.write(JSON.stringify({ version: version.rows[0].version, audience: audience.rows.length,
        utilisateurs: audience.rows[0].utilisateurs, sante: sante.rows.length }));
    })`;
    const { stdout: lu } = await promisify(execFile)(process.execPath, ["-e", lecture]);
    const etat = JSON.parse(lu);
    expect(etat.version).toBe(MIGRATIONS.length);
    expect(etat.audience).toBe(1);
    expect(etat.utilisateurs).toBeGreaterThan(100);
    expect(etat.sante).toBe(1);
  }, 30_000);
});
