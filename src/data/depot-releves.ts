// Couche données : le dépôt des relevés, de leur audience et de leur monétisation. Les services ne connaissent que
// l'interface ; seul container.ts choisit l'implémentation (libsql) et les tests prennent celle en mémoire.

import type { Client, InStatement } from "@libsql/client";
import {
  type ErreursDuJour,
  type EtatEnregistre,
  type ReceptionsDuJour,
  type SanteEnregistree,
  instructionsDeSante,
  instructionsDesEtats,
  lireDerniereSante,
  lireDernierReleve,
  lireEtats,
  lireHistoriqueSante,
} from "./depot-sante";
import {
  type HistoriqueStores,
  type NomDeStore,
  type StoresEnregistres,
  instructionsDesStores,
  lireDernierJourDePlantages,
  lireDernierJourDeStore,
  lireHistoriqueStores,
} from "./depot-stores";

export type {
  HistoriqueStores,
  JourDeStore,
  NomDeStore,
  PlantagesDuJour,
  StoreEnregistre,
  StoresEnregistres,
} from "./depot-stores";
import { type SauvegardeEnregistree, instructionsDeSauvegarde, lireSauvegardes } from "./depot-sauvegarde";

export type { SauvegardeEnregistree } from "./depot-sauvegarde";

export type {
  ErreursDuJour,
  EtatDeReleve,
  EtatEnregistre,
  NomDeSource,
  OrigineDErreur,
  PlateformeDErreur,
  ReceptionsDuJour,
  SanteEnregistree,
  StatutDeReceptionTerminee,
  TacheEnregistree,
} from "./depot-sante";

/** Un relevé : le moment où il a été fait, au format AAAA-MM-JJTHH:MM:SS (heure locale). */
export type Releve = { id: number; faitLe: string };

/** L'audience d'un relevé : des comptes agrégés, rien qui désigne un utilisateur. */
export type AudienceEnregistree = {
  utilisateurs: number;
  utilisateursActifs: number;
  chevaux: number;
  utilisateursNotifsActives: number;
  /** Notifications réellement envoyées sur les 30 jours avant le relevé. */
  notificationsEnvoyees: number;
};

export type SorteDeManque = "grammage" | "liner" | "impermeable" | "couvre_cou";
export type MotifDEcart = "trop_chaud" | "trop_froid" | "autre";
export type NiveauDeConfort = "trop_chaud" | "bien_chaud" | "adapte" | "tiede" | "froid";

/** Un point de la carte : une commune, son centre et son nombre de lieux. Jamais un lieu. */
export type PointCarte = { codeInsee: string; nom: string; latitude: number; longitude: number; lieux: number };

/** La monétisation d'un relevé : des comptes et des répartitions par catégorie, rien qui désigne un utilisateur. */
export type MonetisationEnregistree = {
  chevauxAvecManquePeriode: number;
  chevauxAvecManqueActuel: number;
  useesSansRemplacante: number;
  usees: number;
  couverturesAjoutees: number;
  couvertures: number;
  chevauxAuPre: number;
  chevauxTondus: number;
  manquesParSorte: Record<SorteDeManque, number>;
  /** Par grammage croissant. */
  manqueParGrammage: { grammage: number; chevaux: number }[];
  /** La polaire d'abord, puis par grammage croissant. */
  grammagesPossedes: { grammage: number | "polaire"; couvertures: number }[];
  /** Du plus au moins possédé ; `null` : marque non renseignée. */
  marques: { marque: string | null; couvertures: number }[];
  /** Du point qui a le plus de lieux au plus petit. */
  pointsCarte: PointCarte[];
  /** Les réponses des 30 derniers jours, par motif. */
  ecartsParMotif: Record<MotifDEcart, number>;
  /** Les évaluations des 30 derniers jours, par niveau de confort. */
  confortParNiveau: Record<NiveauDeConfort, number>;
};

/** Les comptes créés un jour de Paris (AAAA-MM-JJ) : un nombre, jamais un compte (lot 11). */
export type InscriptionsDuJour = { jour: string; nombre: number };

/**
 * Ce qu'un relevé a calculé, source par source : une source en échec ou non branchée n'y laisse que son état. Sans état
 * de l'app, un relevé qui porte une audience a lu la base de l'app (les relevés d'avant le lot 5).
 */
export type ContenuDuReleve = {
  etats?: EtatEnregistre[];
  audience?: AudienceEnregistree;
  monetisation?: MonetisationEnregistree;
  sante?: SanteEnregistree;
  /** Les comptes créés par jour, sur les 90 jours qui finissent le jour du relevé (lot 11). */
  inscriptions?: InscriptionsDuJour[];
  /** Le reçu de la sauvegarde, quand le relevé a pu le lire (lot 9). */
  sauvegarde?: SauvegardeEnregistree;
  /** Les jours publiés par les stores, recopiés à chaque relevé (lot 7). */
  stores?: StoresEnregistres;
};

/** Une ligne d'historique, avec le relevé qui l'a écrite. */
export type AvecReleve<T> = T & { releve: Releve };

/**
 * Le dernier relevé. `monetisation` est vide pour un relevé fait avant le lot 2 ; `inscriptions` (les comptes créés par
 * jour, du plus ancien jour au plus récent) est une liste vide pour un relevé fait avant le lot 11.
 */
export type ReleveLu = {
  releve: Releve;
  audience: AudienceEnregistree;
  monetisation: MonetisationEnregistree | null;
  inscriptions: InscriptionsDuJour[];
};

/** Les comptes de la monétisation d'un relevé, sans ses répartitions : ce que l'évolution suit. */
export type ComptesDeMonetisation = Pick<
  MonetisationEnregistree,
  | "chevauxAvecManquePeriode"
  | "chevauxAvecManqueActuel"
  | "useesSansRemplacante"
  | "usees"
  | "couverturesAjoutees"
  | "couvertures"
  | "chevauxAuPre"
  | "chevauxTondus"
>;

/** Un relevé de l'historique : ses comptes. `monetisation` est vide pour un relevé fait avant le lot 2. */
export type ReleveResume = { releve: Releve; audience: AudienceEnregistree; monetisation: ComptesDeMonetisation | null };

export interface DepotReleves {
  /** Enregistre un relevé fait à ce moment, avec ce qu'il a calculé. */
  enregistrer(faitLe: string, contenu: ContenuDuReleve): Promise<Releve>;
  /** Le relevé le plus récent qui porte une audience (le dernier où l'app a répondu), ou null. */
  dernier(): Promise<ReleveLu | null>;
  /**
   * Les relevés faits depuis ce jour (AAAA-MM-JJ) compris, du plus ancien au plus récent ; deux relevés du même jour
   * sont rendus tous les deux (choisir le dernier est une règle de service).
   */
  historique(depuis: string): Promise<ReleveResume[]>;
  /** Le tout premier relevé, ou null si aucun relevé n'a été fait. */
  premierReleve(): Promise<Releve | null>;
  /** Le relevé le plus récent, quelle que soit l'issue de ses sources, ou null si aucun relevé n'a été fait. */
  dernierReleve(): Promise<Releve | null>;
  /** L'état de chaque source à chaque relevé, dans l'ordre des relevés. */
  etats(): Promise<AvecReleve<EtatEnregistre>[]>;
  /** La santé technique du dernier relevé qui l'a lue, ou null. */
  derniereSante(): Promise<{ releve: Releve; sante: SanteEnregistree } | null>;
  /** Les erreurs et les réceptions recopiées pour les jours à partir de `depuisJour` (AAAA-MM-JJ). */
  historiqueSante(
    depuisJour: string,
  ): Promise<{ erreurs: AvecReleve<ErreursDuJour>[]; receptions: AvecReleve<ReceptionsDuJour>[] }>;
  /** Le reçu de la sauvegarde lu à chaque relevé qui l'a lu, dans l'ordre des relevés (lot 9). */
  sauvegardes(): Promise<AvecReleve<SauvegardeEnregistree>[]>;
  /** Les jours des stores et leurs plantages recopiés à partir de `depuisJour`, avec le relevé qui les a recopiés (lot 7). */
  historiqueStores(depuisJour: string): Promise<HistoriqueStores>;
  /** Le dernier jour publié qu'un relevé a recopié de ce store, ou null (lot 7). */
  dernierJourDeStore(store: NomDeStore): Promise<string | null>;
  /** Le dernier jour de plantages qu'un relevé a recopié de ce store, ou null (lot 8). */
  dernierJourDePlantages(store: NomDeStore): Promise<string | null>;
}

/** Les états à écrire : sans état de l'app, un relevé qui porte une audience l'a lue. */
function etatsDuReleve(contenu: ContenuDuReleve): EtatEnregistre[] {
  const etats = contenu.etats ?? [];
  if (contenu.audience && !etats.some((e) => e.source === "app")) {
    return [{ source: "app", etat: "relevee", message: null }, ...etats];
  }
  return etats;
}

/** Les comptes de la monétisation, tirés d'un relevé complet. */
function comptesDe(m: MonetisationEnregistree): ComptesDeMonetisation {
  return {
    chevauxAvecManquePeriode: m.chevauxAvecManquePeriode,
    chevauxAvecManqueActuel: m.chevauxAvecManqueActuel,
    useesSansRemplacante: m.useesSansRemplacante,
    usees: m.usees,
    couverturesAjoutees: m.couverturesAjoutees,
    couvertures: m.couvertures,
    chevauxAuPre: m.chevauxAuPre,
    chevauxTondus: m.chevauxTondus,
  };
}

/** L'ordre des relevés : par moment, puis par ordre d'écriture. */
const parMoment = (a: { releve: Releve }, b: { releve: Releve }) =>
  a.releve.faitLe.localeCompare(b.releve.faitLe) || a.releve.id - b.releve.id;

const NON_RENSEIGNEE = "non_renseignee";

export function creerDepotLibsql(base: Client): DepotReleves {
  return {
    async enregistrer(faitLe, contenu) {
      const { audience, monetisation: m, sante, inscriptions, stores, sauvegarde } = contenu;
      // Une seule transaction : un relevé n'existe jamais sans ce qu'il a calculé. Dans la transaction, le relevé
      // qui vient d'être inséré est le plus récent.
      const ID = "(SELECT MAX(id) FROM releves)";
      const repartition = (famille: string, cle: string, nombre: number): InStatement => ({
        sql: `INSERT INTO repartitions (releve_id, famille, cle, nombre) VALUES (${ID}, ?, ?, ?)`,
        args: [famille, cle, nombre],
      });
      const instructionsDeLApp = (): InStatement[] => {
        if (!audience || !m) return [];
        return [
          {
            sql: `INSERT INTO audience (releve_id, utilisateurs, utilisateurs_actifs, chevaux,
                    utilisateurs_notifs_actives, notifications_envoyees) VALUES (${ID}, ?, ?, ?, ?, ?)`,
            args: [
              audience.utilisateurs,
              audience.utilisateursActifs,
              audience.chevaux,
              audience.utilisateursNotifsActives,
              audience.notificationsEnvoyees,
            ],
          },
          {
            sql: `INSERT INTO monetisation (releve_id, chevaux_avec_manque_periode, chevaux_avec_manque_actuel,
                    usees_sans_remplacante, usees, couvertures_ajoutees, couvertures, chevaux_au_pre, chevaux_tondus)
                  VALUES (${ID}, ?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
              m.chevauxAvecManquePeriode,
              m.chevauxAvecManqueActuel,
              m.useesSansRemplacante,
              m.usees,
              m.couverturesAjoutees,
              m.couvertures,
              m.chevauxAuPre,
              m.chevauxTondus,
            ],
          },
          ...Object.entries(m.manquesParSorte).map(([sorte, n]) => repartition("manque_sorte", sorte, n)),
          ...m.manqueParGrammage.map((g) => repartition("manque_grammage", String(g.grammage), g.chevaux)),
          ...m.grammagesPossedes.map((g) => repartition("grammage_possede", String(g.grammage), g.couvertures)),
          ...m.marques.map((g) => repartition("marque", g.marque ?? NON_RENSEIGNEE, g.couvertures)),
          ...Object.entries(m.ecartsParMotif).map(([motif, n]) => repartition("ecart_motif", motif, n)),
          ...Object.entries(m.confortParNiveau).map(([niveau, n]) => repartition("confort", niveau, n)),
          ...m.pointsCarte.map((p) => ({
            sql: `INSERT INTO points_carte (releve_id, code_insee, nom, latitude, longitude, lieux)
                  VALUES (${ID}, ?, ?, ?, ?, ?)`,
            args: [p.codeInsee, p.nom, p.latitude, p.longitude, p.lieux],
          })),
        ];
      };
      const [releve] = await base.batch(
        [
          { sql: "INSERT INTO releves (fait_le) VALUES (?)", args: [faitLe] },
          ...instructionsDesEtats(ID, etatsDuReleve(contenu)),
          ...instructionsDeLApp(),
          ...(sante ? instructionsDeSante(ID, sante) : []),
          ...(stores ? instructionsDesStores(ID, stores) : []),
          ...(audience && inscriptions
            ? inscriptions.map((i) => ({
                sql: `INSERT INTO inscriptions_par_jour (releve_id, jour, nombre) VALUES (${ID}, ?, ?)`,
                args: [i.jour, i.nombre],
              }))
            : []),
          ...(sauvegarde ? instructionsDeSauvegarde(ID, sauvegarde) : []),
        ],
        "write",
      );
      return { id: Number(releve.lastInsertRowid), faitLe };
    },

    async historique(depuis) {
      const resultat = await base.execute({
        sql: `SELECT r.id, r.fait_le, a.utilisateurs, a.utilisateurs_actifs, a.chevaux,
                     a.utilisateurs_notifs_actives, a.notifications_envoyees,
                     m.releve_id AS avec_monetisation, m.chevaux_avec_manque_periode, m.chevaux_avec_manque_actuel,
                     m.usees_sans_remplacante, m.usees, m.couvertures_ajoutees, m.couvertures, m.chevaux_au_pre,
                     m.chevaux_tondus
              FROM releves r
              JOIN audience a ON a.releve_id = r.id
              LEFT JOIN monetisation m ON m.releve_id = r.id
              WHERE r.fait_le >= ?
              ORDER BY r.fait_le, r.id`,
        args: [depuis],
      });
      return resultat.rows.map((l) => ({
        releve: { id: Number(l.id), faitLe: String(l.fait_le) },
        audience: {
          utilisateurs: Number(l.utilisateurs),
          utilisateursActifs: Number(l.utilisateurs_actifs),
          chevaux: Number(l.chevaux),
          utilisateursNotifsActives: Number(l.utilisateurs_notifs_actives),
          notificationsEnvoyees: Number(l.notifications_envoyees),
        },
        monetisation:
          l.avec_monetisation === null
            ? null
            : {
                chevauxAvecManquePeriode: Number(l.chevaux_avec_manque_periode),
                chevauxAvecManqueActuel: Number(l.chevaux_avec_manque_actuel),
                useesSansRemplacante: Number(l.usees_sans_remplacante),
                usees: Number(l.usees),
                couverturesAjoutees: Number(l.couvertures_ajoutees),
                couvertures: Number(l.couvertures),
                chevauxAuPre: Number(l.chevaux_au_pre),
                chevauxTondus: Number(l.chevaux_tondus),
              },
      }));
    },

    async premierReleve() {
      const resultat = await base.execute("SELECT id, fait_le FROM releves ORDER BY fait_le, id LIMIT 1");
      const l = resultat.rows[0];
      return l ? { id: Number(l.id), faitLe: String(l.fait_le) } : null;
    },

    dernierReleve: () => lireDernierReleve(base),
    etats: () => lireEtats(base),
    derniereSante: () => lireDerniereSante(base),
    historiqueSante: (depuisJour) => lireHistoriqueSante(base, depuisJour),
    sauvegardes: () => lireSauvegardes(base),
    historiqueStores: (depuisJour) => lireHistoriqueStores(base, depuisJour),
    dernierJourDeStore: (store) => lireDernierJourDeStore(base, store),
    dernierJourDePlantages: (store) => lireDernierJourDePlantages(base, store),

    async dernier() {
      const resultat = await base.execute(
        `SELECT r.id, r.fait_le, a.utilisateurs, a.utilisateurs_actifs, a.chevaux AS chevaux_audience,
                a.utilisateurs_notifs_actives, a.notifications_envoyees, m.*
         FROM releves r
         JOIN audience a ON a.releve_id = r.id
         LEFT JOIN monetisation m ON m.releve_id = r.id
         ORDER BY r.fait_le DESC, r.id DESC LIMIT 1`,
      );
      const l = resultat.rows[0];
      if (!l) return null;
      const id = Number(l.id);
      const audience: AudienceEnregistree = {
        utilisateurs: Number(l.utilisateurs),
        utilisateursActifs: Number(l.utilisateurs_actifs),
        chevaux: Number(l.chevaux_audience),
        utilisateursNotifsActives: Number(l.utilisateurs_notifs_actives),
        notificationsEnvoyees: Number(l.notifications_envoyees),
      };
      const lignesDInscriptions = await base.execute({
        sql: "SELECT jour, nombre FROM inscriptions_par_jour WHERE releve_id = ? ORDER BY jour",
        args: [id],
      });
      const inscriptions = lignesDInscriptions.rows.map((r) => ({ jour: String(r.jour), nombre: Number(r.nombre) }));
      if (l.releve_id === null) {
        return { releve: { id, faitLe: String(l.fait_le) }, audience, monetisation: null, inscriptions };
      }

      const repartitions = await base.execute({
        sql: `SELECT famille, cle, nombre FROM repartitions WHERE releve_id = ?
              ORDER BY famille, nombre DESC, cle = '${NON_RENSEIGNEE}', cle`,
        args: [id],
      });
      const famille = (nom: string) =>
        repartitions.rows.filter((r) => r.famille === nom).map((r) => ({ cle: String(r.cle), n: Number(r.nombre) }));
      /** La polaire d'abord, puis par grammage croissant. */
      const parGrammage = (a: { cle: string }, b: { cle: string }) =>
        a.cle === "polaire" ? -1 : b.cle === "polaire" ? 1 : Number(a.cle) - Number(b.cle);
      const compte = (nom: string) => {
        const valeurs = Object.fromEntries(famille(nom).map(({ cle, n }) => [cle, n]));
        return (cle: string) => valeurs[cle] ?? 0;
      };
      const sortes = compte("manque_sorte");
      const motifs = compte("ecart_motif");
      const niveaux = compte("confort");
      const points = await base.execute({
        sql: `SELECT code_insee, nom, latitude, longitude, lieux FROM points_carte WHERE releve_id = ?
              ORDER BY lieux DESC, nom`,
        args: [id],
      });

      return {
        releve: { id, faitLe: String(l.fait_le) },
        audience,
        inscriptions,
        monetisation: {
          chevauxAvecManquePeriode: Number(l.chevaux_avec_manque_periode),
          chevauxAvecManqueActuel: Number(l.chevaux_avec_manque_actuel),
          useesSansRemplacante: Number(l.usees_sans_remplacante),
          usees: Number(l.usees),
          couverturesAjoutees: Number(l.couvertures_ajoutees),
          couvertures: Number(l.couvertures),
          chevauxAuPre: Number(l.chevaux_au_pre),
          chevauxTondus: Number(l.chevaux_tondus),
          manquesParSorte: {
            grammage: sortes("grammage"),
            liner: sortes("liner"),
            impermeable: sortes("impermeable"),
            couvre_cou: sortes("couvre_cou"),
          },
          manqueParGrammage: famille("manque_grammage")
            .sort(parGrammage)
            .map(({ cle, n }) => ({ grammage: Number(cle), chevaux: n })),
          grammagesPossedes: famille("grammage_possede")
            .sort(parGrammage)
            .map(({ cle, n }) => ({ grammage: cle === "polaire" ? "polaire" : Number(cle), couvertures: n })),
          marques: famille("marque").map(({ cle, n }) => ({
            marque: cle === NON_RENSEIGNEE ? null : cle,
            couvertures: n,
          })),
          pointsCarte: points.rows.map((p) => ({
            codeInsee: String(p.code_insee),
            nom: String(p.nom),
            latitude: Number(p.latitude),
            longitude: Number(p.longitude),
            lieux: Number(p.lieux),
          })),
          ecartsParMotif: { trop_chaud: motifs("trop_chaud"), trop_froid: motifs("trop_froid"), autre: motifs("autre") },
          confortParNiveau: {
            trop_chaud: niveaux("trop_chaud"),
            bien_chaud: niveaux("bien_chaud"),
            adapte: niveaux("adapte"),
            tiede: niveaux("tiede"),
            froid: niveaux("froid"),
          },
        },
      };
    },
  };
}

export function creerDepotEnMemoire(): DepotReleves {
  const releves: { releve: Releve; contenu: ContenuDuReleve }[] = [];
  /** Les relevés, du plus ancien au plus récent. */
  const chronologie = () => [...releves].sort(parMoment);
  /** Les relevés où l'app a répondu : ceux qui portent une audience. */
  const avecAudience = () =>
    chronologie().flatMap(({ releve, contenu: { audience, monetisation, inscriptions } }) =>
      audience
        ? [
            {
              releve,
              audience,
              monetisation: monetisation ?? null,
              inscriptions: [...(inscriptions ?? [])].sort((a, b) => a.jour.localeCompare(b.jour)),
            },
          ]
        : [],
    );
  return {
    async enregistrer(faitLe, contenu) {
      const releve = { id: releves.length + 1, faitLe };
      releves.push({ releve, contenu: structuredClone({ ...contenu, etats: etatsDuReleve(contenu) }) });
      return releve;
    },
    async historique(depuis) {
      return avecAudience()
        .filter((r) => r.releve.faitLe >= depuis)
        .map((r) => ({
          releve: { ...r.releve },
          audience: structuredClone(r.audience),
          monetisation: r.monetisation ? comptesDe(r.monetisation) : null,
        }));
    },
    async premierReleve() {
      const premier = chronologie()[0];
      return premier ? { ...premier.releve } : null;
    },
    async dernier() {
      const dernier = avecAudience().at(-1);
      return dernier ? structuredClone(dernier) : null;
    },
    async dernierReleve() {
      return chronologie().at(-1)?.releve ?? null;
    },
    async etats() {
      return chronologie().flatMap(({ releve, contenu }) =>
        [...(contenu.etats ?? [])].sort((a, b) => a.source.localeCompare(b.source)).map((e) => ({ releve, ...e })),
      );
    },
    async derniereSante() {
      const dernier = chronologie().filter((r) => r.contenu.sante).at(-1);
      return dernier?.contenu.sante ? { releve: dernier.releve, sante: structuredClone(dernier.contenu.sante) } : null;
    },
    async historiqueSante(depuisJour) {
      const avecSante = chronologie().filter((r) => r.contenu.sante);
      return {
        erreurs: avecSante.flatMap(({ releve, contenu }) =>
          (contenu.sante?.erreursParJour ?? []).filter((e) => e.jour >= depuisJour).map((e) => ({ releve, ...e })),
        ),
        receptions: avecSante.flatMap(({ releve, contenu }) =>
          (contenu.sante?.receptionsParJour ?? []).filter((r) => r.jour >= depuisJour).map((r) => ({ releve, ...r })),
        ),
      };
    },
    async historiqueStores(depuisJour) {
      const historique: HistoriqueStores = { jours: [], plantages: [] };
      for (const { releve, contenu } of chronologie()) {
        for (const [store, s] of Object.entries(contenu.stores ?? {}) as [NomDeStore, StoresEnregistres[NomDeStore]][]) {
          for (const j of s?.jours ?? []) if (j.jour >= depuisJour) historique.jours.push({ releve, store, ...j });
          for (const p of s?.plantages ?? []) if (p.jour >= depuisJour) historique.plantages.push({ releve, store, ...p });
        }
      }
      const ordre = (a: { releve: Releve; store: string; jour: string }, b: { releve: Releve; store: string; jour: string }) =>
        parMoment(a, b) || a.store.localeCompare(b.store) || a.jour.localeCompare(b.jour);
      historique.jours.sort(ordre);
      historique.plantages.sort(ordre);
      return historique;
    },
    async dernierJourDeStore(store) {
      const jours = chronologie().flatMap(({ contenu }) => (contenu.stores?.[store]?.jours ?? []).map((j) => j.jour));
      return jours.length ? jours.sort().at(-1)! : null;
    },
    async dernierJourDePlantages(store) {
      const jours = chronologie().flatMap(({ contenu }) => (contenu.stores?.[store]?.plantages ?? []).map((p) => p.jour));
      return jours.length ? jours.sort().at(-1)! : null;
    },
    async sauvegardes() {
      return chronologie().flatMap(({ releve, contenu: { sauvegarde } }) =>
        sauvegarde ? [{ releve: { ...releve }, ...sauvegarde }] : [],
      );
    },
  };
}
