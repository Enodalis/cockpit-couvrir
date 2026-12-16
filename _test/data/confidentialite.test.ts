// Critère du lot 1 : « étant donné un relevé fait, quand j'inspecte la base du cockpit, alors elle ne contient aucune
// donnée qui désigne un utilisateur ». Le relevé tourne sur le jeu fictif, puis toute la base est passée en revue.
import { createClient } from "@libsql/client";
import { describe, expect, it } from "vitest";
import { creerDepotLibsql } from "@/data/depot-releves";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";
import { appliquerMigrations } from "@/data/schema";
import { creerServiceReleve, sourceDeLApp, sourceNonBranchee } from "@/services/releve";

const MAINTENANT = "2026-12-15T06:00:00";

describe("la base du cockpit après un relevé", () => {
  it("ne contient aucune colonne ni aucune valeur qui désigne un utilisateur", async () => {
    const base = createClient({ url: ":memory:" });
    await appliquerMigrations(base);
    const source = creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT });
    await creerServiceReleve({
      depot: creerDepotLibsql(base),
      sources: [sourceDeLApp(source), sourceNonBranchee("sauvegarde")],
      maintenant: () => MAINTENANT,
    }).relever();

    const lignes = await source.lire();
    const identifiants = new Set([
      ...lignes.comptes.map((c) => c.id),
      ...lignes.chevaux.map((c) => c.id),
      ...lignes.envois.flatMap((e) => [e.id, e.groupe]),
      ...lignes.evaluations.map((e) => e.id),
      ...lignes.ecarts.map((e) => e.id),
      ...lignes.changementsPorte.map((p) => p.id),
      ...lignes.couvertures.map((c) => c.id),
      ...lignes.liners.map((l) => l.id),
      ...lignes.conseils.map((r) => r.id),
      ...lignes.lieux.map((l) => l.id),
    ]);

    // Les comptes créés par jour (lot 11) sont bien écrits : la revue ci-dessous les couvre.
    expect((await base.execute("SELECT COUNT(*) AS n FROM inscriptions_par_jour")).rows[0].n).toBe(90);
    const tables = await base.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");
    expect(tables.rows.length).toBeGreaterThan(0);
    for (const { name } of tables.rows) {
      const colonnes = await base.execute(`SELECT name FROM pragma_table_info('${String(name)}')`);
      for (const colonne of colonnes.rows) {
        expect(String(colonne.name), `${String(name)}.${String(colonne.name)}`).not.toMatch(
          // Le nom d'une commune est admis (un point par commune) ; le nom d'une personne ou d'un cheval, jamais.
          /(^|_)(user|compte|utilisateur|cheval|couverture|jeton|lieu)_id$|email|adresse|prenom|nom_(du_|de_l_)?(cheval|compte|utilisateur|proprietaire)/,
        );
      }
      const contenu = await base.execute(`SELECT * FROM "${String(name)}"`);
      for (const ligne of contenu.rows) {
        for (const valeur of Object.values(ligne)) expect(identifiants.has(String(valeur))).toBe(false);
      }
    }
  });
});
