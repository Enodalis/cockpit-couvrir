// Couche service : les règles de la monétisation (lot 2) et la vue que lit l'écran. Fonctions pures : le moment du
// relevé arrive en paramètre, les lignes de l'app aussi.

import type {
  DepotReleves,
  MonetisationEnregistree,
  MotifDEcart,
  NiveauDeConfort,
  PointCarte,
  SorteDeManque,
} from "@/data/depot-releves";
import type { LignesApp, MentionDuConseil } from "@/data/sources/app";
import { FENETRE_JOURS } from "./audience";

export type { MotifDEcart, NiveauDeConfort, PointCarte, SorteDeManque };

const JOUR = 86_400_000;
/** Un compte n'entre dans le rythme d'ajout qu'au-delà de cet âge : en deçà, il saisit un stock déjà possédé. */
export const AGE_MINIMAL_DU_COMPTE_JOURS = 7;
/** Les marques nommées une à une ; les suivantes se regroupent en « Autres marques ». */
const MARQUES_NOMMEES = 8;

export const SORTES_DE_MANQUE: readonly SorteDeManque[] = ["grammage", "liner", "impermeable", "couvre_cou"];
export const MOTIFS_D_ECART: readonly MotifDEcart[] = ["trop_chaud", "trop_froid", "autre"];
/** Du plus chaud au plus froid, l'ordre de l'échelle d'état. */
export const NIVEAUX_DE_CONFORT: readonly NiveauDeConfort[] = ["trop_chaud", "bien_chaud", "adapte", "tiede", "froid"];

/** La sorte de manque que dit une mention, et le grammage qui manque pour un manque de grammage ; null sinon. */
function manqueDe(mention: MentionDuConseil): { sorte: SorteDeManque; grammes?: number } | null {
  switch (mention.mention) {
    case "trop_loin":
      if (!mention.manque) return null;
      // Un liner manquant : une couverture du stock le reçoit, ce n'est pas un manque de couverture.
      return mention.manque.liner ? { sorte: "liner" } : { sorte: "grammage", grammes: mention.manque.grammes };
    case "non_impermeable":
      return { sorte: "impermeable" };
    case "couvre_cou_manquant":
      return { sorte: "couvre_cou" };
    default:
      return null;
  }
}

/** Le jour (AAAA-MM-JJ) à `decalage` jours de celui du relevé. */
function jourDecale(maintenant: string, decalage: number): string {
  return new Date(Date.parse(`${maintenant.slice(0, 10)}T00:00:00Z`) + decalage * JOUR).toISOString().slice(0, 10);
}

type Couverture = LignesApp["couvertures"][number];

/** Deux couvertures se remplacent : même grammage (deux polaires se valent), même type, même imperméabilité. */
const equivalentes = (a: Couverture, b: Couverture) =>
  a.polaire === b.polaire && a.grammage === b.grammage && a.type === b.type && a.impermeable === b.impermeable;

/** La monétisation au moment `maintenant` (AAAA-MM-JJTHH:MM:SS). */
export function calculerMonetisation(lignes: LignesApp, maintenant: string): MonetisationEnregistree {
  const fin = Date.parse(maintenant);
  const debut = fin - FENETRE_JOURS * JOUR;
  const dansLaFenetre = (date: string) => {
    const instant = Date.parse(date);
    return instant >= debut && instant <= fin;
  };
  const aujourdhui = jourDecale(maintenant, 0);
  const premierJour = jourDecale(maintenant, -FENETRE_JOURS);

  // Les manques : sur les conseils de la période, et sur le dernier conseil de chaque cheval s'il est toujours en
  // cours (il vise aujourd'hui ou demain).
  const avecManque = new Set<string>();
  const parSorte = new Map<SorteDeManque, Set<string>>(SORTES_DE_MANQUE.map((s) => [s, new Set()]));
  const parGrammage = new Map<number, Set<string>>();
  const dernierConseil = new Map<string, LignesApp["conseils"][number]>();
  for (const conseil of lignes.conseils) {
    const precedent = dernierConseil.get(conseil.chevalId);
    if (
      !precedent ||
      conseil.jourVise > precedent.jourVise ||
      (conseil.jourVise === precedent.jourVise && conseil.calculeeLe > precedent.calculeeLe)
    ) {
      dernierConseil.set(conseil.chevalId, conseil);
    }
    if (conseil.jourVise < premierJour) continue;
    for (const manque of conseil.mentions.map(manqueDe)) {
      if (!manque) continue;
      avecManque.add(conseil.chevalId);
      parSorte.get(manque.sorte)?.add(conseil.chevalId);
      if (manque.grammes !== undefined) {
        if (!parGrammage.has(manque.grammes)) parGrammage.set(manque.grammes, new Set());
        parGrammage.get(manque.grammes)?.add(conseil.chevalId);
      }
    }
  }
  const avecManqueActuel = [...dernierConseil.values()].filter(
    (c) => c.jourVise >= aujourdhui && c.mentions.some((m) => manqueDe(m) !== null),
  ).length;

  // Le stock : les couvertures en service.
  const enService = lignes.couvertures.filter((c) => c.retireeLe === null);
  const usees = enService.filter((c) => c.usee);
  const useesSansRemplacante = usees.filter(
    (u) => !enService.some((c) => c.id !== u.id && c.userId === u.userId && !c.usee && equivalentes(c, u)),
  );

  const creationDuCompte = new Map(lignes.comptes.map((c) => [c.id, Date.parse(c.creeLe)]));
  const couverturesAjoutees = lignes.couvertures.filter((c) => {
    const ajout = Date.parse(c.creeLe);
    const compte = creationDuCompte.get(c.userId);
    return ajout >= debut && ajout <= fin && compte !== undefined && fin - compte > AGE_MINIMAL_DU_COMPTE_JOURS * JOUR;
  });

  // Le grammage d'une couverture est le sien plus celui des liners en service qui y sont rattachés.
  const linersEnService = lignes.liners.filter((l) => l.retireeLe === null);
  const grammages = new Map<number | "polaire", number>();
  for (const c of enService) {
    const total = c.polaire
      ? "polaire"
      : (c.grammage ?? 0) + linersEnService.filter((l) => l.couvertureId === c.id).reduce((s, l) => s + l.grammage, 0);
    grammages.set(total, (grammages.get(total) ?? 0) + 1);
  }

  const marques = new Map<string | null, number>();
  for (const c of enService) marques.set(c.marque, (marques.get(c.marque) ?? 0) + 1);

  // La carte : un point par commune, au centre de la commune tel que l'app l'enregistre (celui du premier lieu lu :
  // tous les lieux d'une commune portent le même), jamais les coordonnées d'un lieu.
  const points = new Map<string, PointCarte>();
  for (const l of lignes.lieux) {
    const point = points.get(l.codeInsee);
    if (point) point.lieux += 1;
    else points.set(l.codeInsee, { codeInsee: l.codeInsee, nom: l.nom, latitude: l.latitude, longitude: l.longitude, lieux: 1 });
  }

  // La confiance dans le conseil : des réponses et des évaluations, comptées une à une sur la fenêtre.
  const ecartsParMotif = Object.fromEntries(MOTIFS_D_ECART.map((m) => [m, 0])) as Record<MotifDEcart, number>;
  for (const e of lignes.ecarts) if (dansLaFenetre(e.reponduLe)) ecartsParMotif[e.motif] += 1;
  const confortParNiveau = Object.fromEntries(NIVEAUX_DE_CONFORT.map((n) => [n, 0])) as Record<NiveauDeConfort, number>;
  for (const e of lignes.evaluations) if (dansLaFenetre(e.reponduLe)) confortParNiveau[e.confort] += 1;

  return {
    chevauxAvecManquePeriode: avecManque.size,
    chevauxAvecManqueActuel: avecManqueActuel,
    useesSansRemplacante: useesSansRemplacante.length,
    usees: usees.length,
    couverturesAjoutees: couverturesAjoutees.length,
    couvertures: enService.length,
    chevauxAuPre: lignes.chevaux.filter((c) => c.modeDeVie === "pre").length,
    // Une coupe non renseignée n'est jamais tondue.
    chevauxTondus: lignes.chevaux.filter((c) => c.coupe === "partielle" || c.coupe === "integrale").length,
    manquesParSorte: {
      grammage: parSorte.get("grammage")?.size ?? 0,
      liner: parSorte.get("liner")?.size ?? 0,
      impermeable: parSorte.get("impermeable")?.size ?? 0,
      couvre_cou: parSorte.get("couvre_cou")?.size ?? 0,
    },
    manqueParGrammage: [...parGrammage]
      .map(([grammage, chevaux]) => ({ grammage, chevaux: chevaux.size }))
      .sort((a, b) => a.grammage - b.grammage),
    grammagesPossedes: [...grammages]
      .map(([grammage, couvertures]) => ({ grammage, couvertures }))
      .sort((a, b) =>
        a.grammage === "polaire" ? -1 : b.grammage === "polaire" ? 1 : a.grammage - b.grammage,
      ),
    marques: [...marques]
      .map(([marque, couvertures]) => ({ marque, couvertures }))
      .sort(
        (a, b) =>
          b.couvertures - a.couvertures ||
          Number(a.marque === null) - Number(b.marque === null) ||
          (a.marque ?? "").localeCompare(b.marque ?? ""),
      ),
    pointsCarte: [...points.values()].sort((a, b) => b.lieux - a.lieux || a.nom.localeCompare(b.nom, "fr")),
    ecartsParMotif,
    confortParNiveau,
  };
}

/** Une marque de la vue : un code de l'app, ou les regroupements « autres » et « non_renseignee ». */
export type MarqueVue = { marque: string; couvertures: number; part: number };

/** La monétisation du dernier relevé, prête pour l'écran : parts et regroupements calculés ici. */
export type VueMonetisation = {
  chevauxAvecManque: number;
  chevauxAvecManqueAujourdhui: number;
  chevaux: number;
  manquesParSorte: { sorte: SorteDeManque; chevaux: number }[];
  manqueParGrammage: { grammage: number; chevaux: number }[];
  useesSansRemplacante: number;
  usees: number;
  /** Une approche du rythme d'achat : une couverture peut être déjà possédée et saisie en retard. */
  couverturesAjoutees: { valeur: number; approche: true };
  couvertures: number;
  grammagesPossedes: { grammage: number | "polaire"; couvertures: number }[];
  marques: MarqueVue[];
  auPre: { nombre: number; part: number };
  auBox: number;
  tondus: { nombre: number; part: number };
  /** Les points de la carte, du plus gros au plus petit. */
  lieux: { total: number; communes: number; points: PointCarte[] };
  ecarts: { total: number; parMotif: { motif: MotifDEcart; reponses: number }[] };
  confort: { total: number; parNiveau: { niveau: NiveauDeConfort; evaluations: number }[] };
};

const rapport = (a: number, b: number) => (b === 0 ? 0 : a / b);

export type ServiceMonetisation = { lire(): Promise<VueMonetisation | null> };

export function creerServiceMonetisation(depot: DepotReleves): ServiceMonetisation {
  return {
    async lire() {
      const dernier = await depot.dernier();
      if (!dernier?.monetisation) return null;
      const m = dernier.monetisation;
      const chevaux = dernier.audience.chevaux;

      // Les huit marques les plus possédées, nommées ; les autres (« autre » comprise) regroupées ; les non
      // renseignées à la fin.
      const nommees = m.marques.filter((x) => x.marque !== null && x.marque !== "autre");
      const autres = [...nommees.slice(MARQUES_NOMMEES), ...m.marques.filter((x) => x.marque === "autre")];
      const nonRenseignees = m.marques.find((x) => x.marque === null)?.couvertures ?? 0;
      const somme = (liste: { couvertures: number }[]) => liste.reduce((s, x) => s + x.couvertures, 0);
      const marques = [
        ...nommees.slice(0, MARQUES_NOMMEES).map((x) => ({ marque: x.marque as string, couvertures: x.couvertures })),
        ...(autres.length > 0 ? [{ marque: "autres", couvertures: somme(autres) }] : []),
        ...(nonRenseignees > 0 ? [{ marque: "non_renseignee", couvertures: nonRenseignees }] : []),
      ].map((x) => ({ ...x, part: rapport(x.couvertures, m.couvertures) }));

      return {
        chevauxAvecManque: m.chevauxAvecManquePeriode,
        chevauxAvecManqueAujourdhui: m.chevauxAvecManqueActuel,
        chevaux,
        manquesParSorte: SORTES_DE_MANQUE.map((sorte) => ({ sorte, chevaux: m.manquesParSorte[sorte] })),
        manqueParGrammage: m.manqueParGrammage,
        useesSansRemplacante: m.useesSansRemplacante,
        usees: m.usees,
        couverturesAjoutees: { valeur: m.couverturesAjoutees, approche: true },
        couvertures: m.couvertures,
        grammagesPossedes: m.grammagesPossedes,
        marques,
        auPre: { nombre: m.chevauxAuPre, part: rapport(m.chevauxAuPre, chevaux) },
        auBox: chevaux - m.chevauxAuPre,
        tondus: { nombre: m.chevauxTondus, part: rapport(m.chevauxTondus, chevaux) },
        lieux: {
          total: m.pointsCarte.reduce((s, p) => s + p.lieux, 0),
          communes: m.pointsCarte.length,
          points: [...m.pointsCarte].sort((a, b) => b.lieux - a.lieux || a.nom.localeCompare(b.nom, "fr")),
        },
        ecarts: {
          total: MOTIFS_D_ECART.reduce((s, motif) => s + m.ecartsParMotif[motif], 0),
          parMotif: MOTIFS_D_ECART.map((motif) => ({ motif, reponses: m.ecartsParMotif[motif] })),
        },
        confort: {
          total: NIVEAUX_DE_CONFORT.reduce((s, niveau) => s + m.confortParNiveau[niveau], 0),
          parNiveau: NIVEAUX_DE_CONFORT.map((niveau) => ({ niveau, evaluations: m.confortParNiveau[niveau] })),
        },
      };
    },
  };
}
