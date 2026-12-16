// Couche données : le jeu fictif de la base de l'app. Généré, reproductible, de même forme que les vraies lignes.
import { describe, expect, it } from "vitest";
import { creerSourceAppFictive } from "@/data/fictif/source-app-fictive";

const MAINTENANT = "2026-12-15T06:00:00";

describe("la source fictive de l'app", () => {
  it("rend les mêmes lignes pour la même graine et le même moment", async () => {
    const a = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    const b = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    expect(a).toEqual(b);
  });

  it("change avec la graine", async () => {
    const a = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    const b = await creerSourceAppFictive({ graine: 8, maintenant: () => MAINTENANT }).lire();
    expect(a).not.toEqual(b);
  });

  it("a la forme des vraies lignes : chaque ligne appartient à un compte, aucune date dans le futur", async () => {
    const lignes = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    const comptes = new Set(lignes.comptes.map((c) => c.id));
    expect(lignes.comptes.length).toBeGreaterThan(100);
    const appartenances = [
      ...lignes.chevaux,
      ...lignes.jetons,
      ...lignes.envois,
      ...lignes.evaluations,
      ...lignes.ecarts,
      ...lignes.changementsPorte,
    ];
    for (const ligne of appartenances) expect(comptes.has(ligne.userId)).toBe(true);

    const dates = [
      ...lignes.comptes.map((c) => c.creeLe),
      ...lignes.envois.map((e) => e.passeLe),
      ...lignes.evaluations.map((e) => e.reponduLe),
      ...lignes.ecarts.map((e) => e.reponduLe),
      ...lignes.changementsPorte.map((p) => p.porteLe),
    ];
    for (const date of dates) expect(Date.parse(date)).toBeLessThanOrEqual(Date.parse(MAINTENANT));
  });

  it("contient les cas que les règles distinguent", async () => {
    const lignes = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    expect(lignes.jetons.some((j) => !j.actives)).toBe(true);
    expect(lignes.envois.some((e) => !e.reel)).toBe(true);
    const groupes = lignes.envois.map((e) => e.groupe);
    expect(new Set(groupes).size).toBeLessThan(groupes.length); // une notification vers deux téléphones
    expect(lignes.changementsPorte.some((p) => p.origine === "retrait_du_stock")).toBe(true);
  });

  it("a des stocks et des conseils de même forme que les vrais", async () => {
    const lignes = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    const comptes = new Set(lignes.comptes.map((c) => c.id));
    const couvertures = new Map(lignes.couvertures.map((c) => [c.id, c]));
    const chevaux = new Set(lignes.chevaux.map((c) => c.id));

    for (const c of lignes.couvertures) {
      expect(comptes.has(c.userId)).toBe(true);
      expect(c.polaire ? c.grammage === null : c.grammage !== null).toBe(true);
    }
    for (const l of lignes.liners) {
      const porteuse = couvertures.get(l.couvertureId);
      expect(porteuse?.userId).toBe(l.userId);
      expect(porteuse?.polaire).toBe(false);
    }
    for (const r of lignes.conseils) {
      expect(chevaux.has(r.chevalId)).toBe(true);
      expect(r.jourVise).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }

    expect(lignes.chevaux.some((c) => c.modeDeVie === "box")).toBe(true);
    expect(lignes.chevaux.some((c) => c.coupe !== "pas_de_tonte")).toBe(true);
    expect(lignes.couvertures.some((c) => c.polaire)).toBe(true);
    expect(lignes.couvertures.some((c) => c.usee)).toBe(true);
    expect(lignes.couvertures.some((c) => c.retireeLe !== null)).toBe(true);
    expect(lignes.couvertures.some((c) => c.marque === null)).toBe(true);
    expect(lignes.liners.length).toBeGreaterThan(0);
    const mentions = lignes.conseils.flatMap((r) => r.mentions);
    for (const sorte of ["trop_loin", "non_impermeable", "couvre_cou_manquant"]) {
      expect(mentions.some((m) => m.mention === sorte)).toBe(true);
    }
    expect(mentions.some((m) => m.mention === "trop_loin" && m.manque?.liner)).toBe(true);
  });

  it("place les lieux dans des communes de France métropolitaine, un lieu au plus par compte", async () => {
    const lignes = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    const comptes = new Set(lignes.comptes.map((c) => c.id));
    expect(lignes.lieux.length).toBeGreaterThan(lignes.comptes.length / 2);
    expect(new Set(lignes.lieux.map((l) => l.userId)).size).toBe(lignes.lieux.length);
    const centres = new Map<string, string>();
    for (const l of lignes.lieux) {
      expect(comptes.has(l.userId)).toBe(true);
      expect(l.codeInsee).toMatch(/^[0-9][0-9AB][0-9]{3}$/);
      expect(l.latitude).toBeGreaterThan(41.3);
      expect(l.latitude).toBeLessThan(51.1);
      expect(l.longitude).toBeGreaterThan(-5.2);
      expect(l.longitude).toBeLessThan(9.6);
      // Une commune a un seul centre.
      const centre = `${l.latitude},${l.longitude}`;
      expect(centres.get(l.codeInsee) ?? centre).toBe(centre);
      centres.set(l.codeInsee, centre);
    }
    // Plusieurs lieux dans une même commune : la carte a des points qui grossissent.
    expect(centres.size).toBeLessThan(lignes.lieux.length);
  });

  it("sans historique demandé, rend le même jeu qu'avec un historique nul", async () => {
    const a = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    const b = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT, historique: 0 }).lire();
    expect(a).toEqual(b);
  });

  it("avec un historique de 90 jours, étale l'activité sur toute la période, jamais avant la création du compte", async () => {
    const lignes = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT, historique: 90 }).lire();
    const ilYA = (date: string) => (Date.parse(MAINTENANT) - Date.parse(date)) / 86_400_000;
    expect(lignes.evaluations.some((e) => ilYA(e.reponduLe) > 80)).toBe(true);
    expect(lignes.envois.some((e) => ilYA(e.passeLe) > 80)).toBe(true);
    expect(lignes.conseils.some((c) => ilYA(`${c.jourVise}T06:00:00`) > 100)).toBe(true);
    const creation = new Map(lignes.comptes.map((c) => [c.id, Date.parse(c.creeLe)]));
    for (const e of lignes.evaluations) expect(Date.parse(e.reponduLe)).toBeGreaterThanOrEqual(creation.get(e.userId) ?? 0);
    for (const e of lignes.envois) expect(Date.parse(e.passeLe)).toBeGreaterThanOrEqual(creation.get(e.userId) ?? 0);
  });

  it("à la date du relevé, rend le jeu entier", async () => {
    const source = creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT, historique: 90 });
    expect(await source.aLaDate(MAINTENANT).lire()).toEqual(await source.lire());
  });

  it("à une date passée, ne garde que ce qui existait ce jour-là", async () => {
    const source = creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT, historique: 90 });
    const moment = "2026-10-01T06:00:00";
    const avant = await source.aLaDate(moment).lire();
    const tout = await source.lire();
    const limite = Date.parse(moment);
    const passe = (date: string) => Date.parse(date) <= limite;

    expect(avant.comptes.length).toBeGreaterThan(0);
    expect(avant.comptes.length).toBeLessThan(tout.comptes.length);
    expect(avant.comptes.every((c) => passe(c.creeLe))).toBe(true);
    const comptes = new Set(avant.comptes.map((c) => c.id));
    for (const l of [...avant.chevaux, ...avant.jetons, ...avant.lieux, ...avant.couvertures, ...avant.conseils]) {
      expect(comptes.has(l.userId)).toBe(true);
    }
    expect(avant.envois.every((e) => passe(e.passeLe))).toBe(true);
    expect(avant.evaluations.every((e) => passe(e.reponduLe))).toBe(true);
    expect(avant.ecarts.every((e) => passe(e.reponduLe))).toBe(true);
    expect(avant.changementsPorte.every((p) => passe(p.porteLe))).toBe(true);
    expect(avant.couvertures.every((c) => passe(c.creeLe))).toBe(true);
    expect(avant.couvertures.every((c) => c.retireeLe === null || passe(c.retireeLe))).toBe(true);
    expect(avant.liners.every((l) => l.retireeLe === null || passe(l.retireeLe))).toBe(true);
    const couvertures = new Set(avant.couvertures.map((c) => c.id));
    expect(avant.liners.every((l) => couvertures.has(l.couvertureId))).toBe(true);
    expect(avant.conseils.every((c) => passe(c.calculeeLe))).toBe(true);
    // Une couverture retirée plus tard était encore dans le stock ce jour-là.
    const retireesPlusTard = tout.couvertures.filter((c) => passe(c.creeLe) && c.retireeLe && !passe(c.retireeLe));
    for (const c of retireesPlusTard) expect(avant.couvertures.find((k) => k.id === c.id)?.retireeLe).toBeNull();
  });

  it("a une santé technique de même forme que la vraie : 15 jours d'erreurs, 30 jours de passages et de réceptions", async () => {
    const { sante } = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    const maintenant = Date.parse(MAINTENANT);
    const age = (instant: string) => (maintenant - Date.parse(instant)) / 86_400_000;

    expect(sante.erreurs.length).toBeGreaterThan(10);
    for (const e of sante.erreurs) {
      expect(age(e.recuLe)).toBeGreaterThanOrEqual(0);
      expect(age(e.recuLe)).toBeLessThanOrEqual(15);
      expect(e.versionApp).toMatch(/^\d+\.\d+\.\d+\+(production|preview|development)$/);
    }
    // Les cas que les règles distinguent : d'autres environnements que la production, les deux plateformes.
    expect(sante.erreurs.some((e) => !e.versionApp.endsWith("+production"))).toBe(true);
    expect(new Set(sante.erreurs.map((e) => e.plateforme))).toEqual(new Set(["ios", "android"]));
    expect(new Set(sante.erreurs.map((e) => e.versionApp.split("+")[0])).size).toBeGreaterThan(1);

    expect(sante.taches.map((t) => t.nom)).toEqual([
      "meteo-receptions",
      "recommandations-passes",
      "notifications-passes",
      "alerte-controle",
      "meteo-purge",
      "notifications-purge",
      "erreurs-purge",
      "alerte-purge-journal",
      "auth-audit-purge",
    ]);
    expect(sante.taches.filter((t) => t.commande.includes("net.http_post"))).toHaveLength(4);
    const noms = new Set(sante.taches.map((t) => t.nom));
    for (const p of sante.passages) {
      expect(noms.has(p.nom)).toBe(true);
      expect(age(p.debutLe)).toBeGreaterThanOrEqual(0);
      expect(age(p.debutLe)).toBeLessThanOrEqual(30);
    }
    expect(sante.passages.length).toBeGreaterThan(2500);
    expect(sante.passages.some((p) => p.statut === "failed")).toBe(true);

    expect(sante.receptionsMeteo.length).toBeGreaterThan(1500);
    for (const r of sante.receptionsMeteo) expect(age(r.demandeeLe)).toBeLessThanOrEqual(30);
    expect(sante.receptionsMeteo.some((r) => r.statut !== "reussie" && r.statut !== "en_cours")).toBe(true);
    expect(new Set(sante.receptionsMeteo.map((r) => r.origine))).toEqual(new Set(["planifiee", "a_la_demande"]));
    expect(sante.tailleBaseOctets).toBeGreaterThan(100 * 1024 * 1024);
    expect(sante.tailleBaseOctets).toBeLessThan(500 * 1024 * 1024);
  });

  it("rend les mêmes erreurs d'un jour passé d'un relevé au suivant, comme l'app qui les garde", async () => {
    const jourVu = (lignes: Awaited<ReturnType<ReturnType<typeof creerSourceAppFictive>["lire"]>>) =>
      lignes.sante.erreurs.filter((e) => e.recuLe.startsWith("2026-12-10"));
    const hier = await creerSourceAppFictive({ graine: 7, maintenant: () => "2026-12-14T06:00:00" }).lire();
    const aujourdhui = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    expect(jourVu(aujourdhui)).toEqual(jourVu(hier));
  });

  it("donne un motif à chaque écart et un niveau de confort à chaque évaluation", async () => {
    const lignes = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT }).lire();
    expect(new Set(lignes.ecarts.map((e) => e.motif))).toEqual(new Set(["trop_chaud", "trop_froid", "autre"]));
    expect(new Set(lignes.evaluations.map((e) => e.confort))).toEqual(
      new Set(["trop_chaud", "bien_chaud", "adapte", "tiede", "froid"]),
    );
  });
});

describe("le jeu fictif, une app en lancement et en croissance (lot 10)", () => {
  const ilYA = (date: string) => (Date.parse(MAINTENANT) - Date.parse(date)) / 86_400_000;
  const source = () => creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT, historique: 90 });

  it("n'a aucun compte avant la sortie de l'app, 100 à 110 jours avant le relevé, et environ 250 comptes au relevé", async () => {
    const { comptes } = await source().lire();
    const plusAncien = Math.max(...comptes.map((c) => ilYA(c.creeLe)));
    expect(plusAncien).toBeGreaterThanOrEqual(100);
    expect(plusAncien).toBeLessThanOrEqual(110);
    expect(comptes.length).toBeGreaterThanOrEqual(230);
    expect(comptes.length).toBeLessThanOrEqual(270);
  });

  it("voit arriver les comptes de plus en plus vite", async () => {
    const { comptes } = await source().lire();
    const entre = (debut: number, fin: number) => comptes.filter((c) => ilYA(c.creeLe) >= debut && ilYA(c.creeLe) < fin).length;
    const [ancien, milieu, recent] = [entre(60, 90), entre(30, 60), entre(0, 30)];
    expect(milieu).toBeGreaterThan(ancien);
    expect(recent).toBeGreaterThan(milieu);
    expect(recent).toBeGreaterThan(2 * ancien);
  });

  it("sur les 90 jours de l'historique, gagne des comptes et des chevaux chaque semaine, sans palier", async () => {
    const s = source();
    const semaines = Array.from({ length: 13 }, (_, i) => new Date(Date.parse(MAINTENANT) - (84 - 7 * i) * 86_400_000).toISOString());
    const vus = await Promise.all(semaines.map((moment) => s.aLaDate(moment).lire()));
    const comptes = vus.map((v) => v.comptes.length);
    const chevaux = vus.map((v) => v.chevaux.length);
    for (let i = 1; i < semaines.length; i++) {
      expect(comptes[i]).toBeGreaterThan(comptes[i - 1]);
      expect(chevaux[i]).toBeGreaterThan(chevaux[i - 1]);
    }
    // Au début de l'historique, l'app est toute jeune : moins d'un quart des comptes du dernier relevé.
    expect(comptes[0] * 4).toBeLessThan(comptes[comptes.length - 1]);
  });

  it("ne date aucune activité, aucune couverture ni aucun conseil avant la création de son compte, même sans historique", async () => {
    for (const historique of [0, 90]) {
      const lignes = await creerSourceAppFictive({ graine: 7, maintenant: () => MAINTENANT, historique }).lire();
      const creation = new Map(lignes.comptes.map((c) => [c.id, Date.parse(c.creeLe)]));
      const apres = (userId: string, date: string) => Date.parse(date) >= (creation.get(userId) ?? Infinity);
      for (const e of lignes.envois) expect(apres(e.userId, e.passeLe)).toBe(true);
      for (const e of lignes.evaluations) expect(apres(e.userId, e.reponduLe)).toBe(true);
      for (const e of lignes.ecarts) expect(apres(e.userId, e.reponduLe)).toBe(true);
      for (const p of lignes.changementsPorte) expect(apres(p.userId, p.porteLe)).toBe(true);
      for (const c of lignes.couvertures) expect(apres(c.userId, c.creeLe)).toBe(true);
      for (const c of lignes.conseils) expect(apres(c.userId, c.calculeeLe)).toBe(true);
      // Une couverture n'est jamais retirée avant d'avoir été saisie.
      for (const c of lignes.couvertures) if (c.retireeLe) expect(Date.parse(c.retireeLe)).toBeGreaterThanOrEqual(Date.parse(c.creeLe));
    }
  });
});
