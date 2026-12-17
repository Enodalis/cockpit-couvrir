// Couche données : l'ouverture de la base du cockpit (lot 10). Une adresse Turso s'ouvre avec le client web de libsql,
// sans module natif (la démonstration sur Vercel) ; un fichier SQLite avec le client natif (la version personnelle).
// Passer de SQLite à Turso ne change que COCKPIT_DB_URL et TURSO_AUTH_TOKEN.
import { describe, expect, it } from "vitest";
import { genreDeClient, ouvrirBase } from "@/data/base";

describe("l'ouverture de la base du cockpit", () => {
  it("ouvre une adresse Turso avec le client web, sans module natif", () => {
    expect(genreDeClient("libsql://cockpit-demo.example.turso.io")).toBe("web");
    expect(genreDeClient("https://cockpit-demo.example.turso.io")).toBe("web");
    expect(genreDeClient("wss://cockpit-demo.example.turso.io")).toBe("web");
  });

  it("ouvre un fichier SQLite avec le client natif", () => {
    expect(genreDeClient("file:data/cockpit.db")).toBe("natif");
    expect(genreDeClient(":memory:")).toBe("natif");
  });

  it("ouvre une base SQLite et la met à jour, sans relevé au départ", async () => {
    const base = await ouvrirBase({ COCKPIT_DB_URL: ":memory:" });
    expect(await base.releves.dernierReleve()).toBeNull();
    base.fermer();
  });
});

describe("la copie de la base du cockpit (lot 9)", () => {
  it("écrit une copie cohérente de la base dans un fichier, et la remplace à la copie suivante", async () => {
    const { mkdtempSync, rmSync, existsSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { createClient } = await import("@libsql/client");
    const dossier = mkdtempSync(join(tmpdir(), "cockpit-copie-"));
    const vers = join(dossier, "cockpit-copie.db");
    const base = await ouvrirBase({ COCKPIT_DB_URL: ":memory:" });
    try {
      await base.releves.enregistrer("2026-12-16T06:00:00", {});
      await base.copier(vers);
      await base.releves.enregistrer("2026-12-17T06:00:00", {});
      await base.copier(vers);
      expect(existsSync(`${vers}.tmp`)).toBe(false);
      const copie = createClient({ url: `file:${vers}` });
      const lignes = await copie.execute("SELECT fait_le FROM releves ORDER BY id");
      expect(lignes.rows.map((r) => r.fait_le)).toEqual(["2026-12-16T06:00:00", "2026-12-17T06:00:00"]);
      copie.close();
    } finally {
      base.fermer();
      // Sous Windows, le module natif de SQLite peut tenir le fichier un instant : le ménage ne fait pas échouer le test.
      try {
        rmSync(dossier, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
      } catch {}
    }
  });
});
