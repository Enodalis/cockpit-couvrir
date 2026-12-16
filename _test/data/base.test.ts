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
