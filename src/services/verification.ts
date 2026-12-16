// Couche service : les vérifications du lot 6, que la propriétaire lance sur la vraie base.
//  - `verifierReleve` (critère 2) compare le dernier relevé à des comptes faits à la main, arrêtés à l'instant du
//    relevé ; seul « égal » ou « différent » sort, jamais une valeur ;
//  - `verifierRole` (critère 1) dit chaque essai du rôle conforme quand son issue est celle attendue : un refus ne
//    compte que s'il a le code attendu (42501, droits insuffisants), tout autre code laisse l'essai « indéterminé » ;
//    aucune vue du schéma `cockpit` ne doit avoir de colonne d'e-mail.

import type { BornesDuControle, ComptesALaMain, ControleDesComptes } from "@/data/controle-des-comptes";
import type { ControleDuRole, IssueDEssai } from "@/data/controle-du-role";
import type { DepotReleves, ReleveLu } from "@/data/depot-releves";
import { FENETRE_JOURS } from "./audience";
import { AGE_MINIMAL_DU_COMPTE_JOURS } from "./monetisation";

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

export type ServiceVerification = {
  verifierReleve(): Promise<VerificationDuReleve>;
  verifierRole(): Promise<VerificationDuRole>;
};

export function creerServiceVerification({
  depot,
  controleDesComptes,
  controleDuRole,
}: {
  depot: DepotReleves;
  /** Absents sans accès à la base de l'app. */
  controleDesComptes: ControleDesComptes | null;
  controleDuRole: ControleDuRole | null;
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
  };
}
