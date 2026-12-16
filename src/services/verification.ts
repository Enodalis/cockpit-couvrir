// Couche service : les vérifications du lot 6, que la propriétaire lance sur la vraie base.
//  - `verifierReleve` (critère 2) compare le dernier relevé à des comptes faits à la main, arrêtés à l'instant du
//    relevé ; seul « égal » ou « différent » sort, jamais une valeur ;
//  - `verifierRole` (critère 1) dit chaque essai du rôle conforme quand son issue est celle attendue : un refus ne
//    compte que s'il a le code attendu (42501, droits insuffisants), tout autre code laisse l'essai « indéterminé » ;
//    aucune vue du schéma `cockpit` ne doit avoir de colonne d'e-mail ;
//  - `verifierAppStore` (lot 7, critère 1) lit App Store Connect comme le premier relevé (35 jours) et ne dit que
//    l'état et la forme de la lecture : la demande, les rapports, les jours lus, ce qu'ils contiennent.

import type { BornesDuControle, ComptesALaMain, ControleDesComptes } from "@/data/controle-des-comptes";
import type { ControleDuRole, IssueDEssai } from "@/data/controle-du-role";
import type { DepotReleves, ReleveLu } from "@/data/depot-releves";
import type { EtatDeLaDemande, InspectionAppStore } from "@/data/sources/app-store";
import { FENETRE_JOURS } from "./audience";
import { AGE_MINIMAL_DU_COMPTE_JOURS } from "./monetisation";
import { calculerAppStore, jourDepuisLequelRelire } from "./stores";

export type ChiffreVerifie = { chiffre: string; egal: boolean };

export type VerificationDuReleve =
  | { etat: "aucun_releve" }
  | { etat: "non_branchee" }
  | { etat: "verifie"; faitLe: string; chiffres: ChiffreVerifie[] };

/** Ce qu'un essai, ou le rôle entier, prouve. */
export type Verdict = "conforme" | "non_conforme" | "indetermine";

export type EssaiVerifie = Omit<IssueDEssai, "refusConformes"> & { verdict: Verdict };

export type VerificationDuRole =
  | { etat: "non_branchee" }
  | { etat: "verifie"; verdict: Verdict; essais: EssaiVerifie[]; aucuneColonneDEmail: boolean | null };

/** Le verdict d'un essai : son issue attendue, et pour un refus attendu, un code qui le prouve. */
export function verdictDeLEssai({ attendu, issue, code, refusConformes }: IssueDEssai): Verdict {
  if (issue !== attendu) return "non_conforme";
  if (issue === "acceptée") return "conforme";
  return code !== null && refusConformes.includes(code) ? "conforme" : "indetermine";
}

const JOUR = 86_400_000;

/**
 * Les bornes d'un relevé fait à `faitLe` (AAAA-MM-JJTHH:MM:SS), lues comme le relevé les a lues : sa fin, le début de
 * sa fenêtre de 30 jours, et l'inscription la plus récente admise dans le rythme d'ajout.
 */
export function bornesDuReleve(faitLe: string): BornesDuControle {
  const fin = Date.parse(faitLe);
  const iso = (t: number) => new Date(t).toISOString();
  return { fin: iso(fin), debut: iso(fin - FENETRE_JOURS * JOUR), inscritAvant: iso(fin - AGE_MINIMAL_DU_COMPTE_JOURS * JOUR) };
}

/** Chaque chiffre vérifié : son nom, et ce que le relevé en a écrit. */
const CHIFFRES: [string, keyof ComptesALaMain, (r: ReleveLu) => number | undefined][] = [
  ["Utilisateurs", "utilisateurs", (r) => r.audience.utilisateurs],
  ["Utilisateurs actifs", "utilisateursActifs", (r) => r.audience.utilisateursActifs],
  ["Chevaux", "chevaux", (r) => r.audience.chevaux],
  ["Notifications activées", "utilisateursNotifsActives", (r) => r.audience.utilisateursNotifsActives],
  ["Notifications envoyées", "notificationsEnvoyees", (r) => r.audience.notificationsEnvoyees],
  ["Couvertures en service", "couvertures", (r) => r.monetisation?.couvertures],
  ["Couvertures usées", "usees", (r) => r.monetisation?.usees],
  ["Couvertures ajoutées", "couverturesAjoutees", (r) => r.monetisation?.couverturesAjoutees],
  ["Chevaux au pré", "chevauxAuPre", (r) => r.monetisation?.chevauxAuPre],
  ["Chevaux tondus", "chevauxTondus", (r) => r.monetisation?.chevauxTondus],
  ["Communes de la carte", "communes", (r) => r.monetisation?.pointsCarte.length],
];

/** La lecture d'App Store Connect, sans une valeur : la demande, les rapports, les jours lus et leur contenu. */
export type VerificationAppStore =
  | { etat: "non_branchee" }
  | { etat: "en_echec"; message: string }
  | {
      etat: "verifie";
      demande: EtatDeLaDemande["demande"];
      rapports: EtatDeLaDemande["rapports"];
      jours: number;
      du: string | null;
      au: string | null;
      vues: boolean;
      installations: boolean;
      joursDePlantages: number;
      conforme: boolean;
    };

export type ServiceVerification = {
  verifierReleve(): Promise<VerificationDuReleve>;
  verifierRole(): Promise<VerificationDuRole>;
  verifierAppStore(): Promise<VerificationAppStore>;
};

export function creerServiceVerification({
  depot,
  controleDesComptes,
  controleDuRole,
  appStore = null,
  maintenant = () => "",
}: {
  depot: DepotReleves;
  /** Absents sans accès à la base de l'app. */
  controleDesComptes: ControleDesComptes | null;
  controleDuRole: ControleDuRole | null;
  /** App Store Connect (lot 7) ; absent sans accès. */
  appStore?: InspectionAppStore | null;
  /** Le moment présent (AAAA-MM-JJTHH:MM:SS), pour lire 35 jours comme le premier relevé. */
  maintenant?: () => string;
}): ServiceVerification {
  return {
    async verifierReleve() {
      if (!controleDesComptes) return { etat: "non_branchee" };
      const dernier = await depot.dernier();
      if (!dernier) return { etat: "aucun_releve" };
      const comptes = await controleDesComptes.compter(bornesDuReleve(dernier.releve.faitLe));
      return {
        etat: "verifie",
        faitLe: dernier.releve.faitLe,
        chiffres: CHIFFRES.map(([chiffre, cle, duReleve]) => ({ chiffre, egal: duReleve(dernier) === comptes[cle] })),
      };
    },
    async verifierRole() {
      if (!controleDuRole) return { etat: "non_branchee" };
      const { essais: issues, aucuneColonneDEmail } = await controleDuRole.essayer();
      const essais = issues.map(({ refusConformes, ...e }) => ({
        ...e,
        verdict: verdictDeLEssai({ ...e, refusConformes }),
      }));
      const verdicts = [...essais.map((e) => e.verdict), aucuneColonneDEmail === null ? "indetermine" : aucuneColonneDEmail ? "conforme" : "non_conforme"];
      const verdict: Verdict = verdicts.includes("non_conforme")
        ? "non_conforme"
        : verdicts.includes("indetermine")
          ? "indetermine"
          : "conforme";
      return { etat: "verifie", verdict, essais, aucuneColonneDEmail };
    },
    async verifierAppStore() {
      if (!appStore) return { etat: "non_branchee" };
      try {
        const { demande, rapports } = await appStore.inspecter();
        const lignes = demande === "active" ? await appStore.lire(jourDepuisLequelRelire(null, maintenant())) : null;
        const { jours, plantages } = lignes ? calculerAppStore(lignes) : { jours: [], plantages: [] };
        const conforme =
          demande === "active" && rapports.decouverte && rapports.telechargements && rapports.plantages && jours.length > 0;
        return {
          etat: "verifie",
          demande,
          rapports,
          jours: jours.length,
          du: jours[0]?.jour ?? null,
          au: jours.at(-1)?.jour ?? null,
          vues: jours.some((j) => j.vuesFiche > 0),
          installations: jours.some((j) => j.telechargements > 0),
          joursDePlantages: new Set(plantages.map((p) => p.jour)).size,
          conforme,
        };
      } catch (erreur) {
        return { etat: "en_echec", message: erreur instanceof Error ? erreur.message : String(erreur) };
      }
    },
  };
}
