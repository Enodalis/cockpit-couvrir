// Présentation : les réponses des commandes de vérification du lot 6, que la propriétaire lance sur la vraie base.
// Elles n'écrivent jamais une valeur lue : « égal » ou « différent » par chiffre, « refusée » ou « acceptée » par
// essai du rôle, avec le code de la base. Code de sortie 0 seulement si tout concorde.

import { dateEtHeure } from "@/components/format";
import type { IssueDeLaDemande } from "@/services/demande-de-rapports";
import type {
  EssaiVerifie,
  VerificationAppStore,
  VerificationDuReleve,
  VerificationDuRole,
  VerificationGooglePlay,
} from "@/services/verification";

type Reponse = { texte: string; code: number };

/** L'état de TLS vers la base de l'app, en mots (revue de sécurité) ; rien sans accès. */
export function texteTls(tls: "verifie" | "chiffre_non_verifie" | "refuse" | null): string {
  if (tls === null) return "";
  const etat = {
    verifie: "vérifié (certificat racine et nom d’hôte).",
    chiffre_non_verifie: "chiffré, certificat non vérifié : posez COCKPIT_APP_DB_CA.",
    refuse: "refusé, l’adresse demande une connexion en clair (sslmode).",
  }[tls];
  return `TLS vers la base de l’app : ${etat}\n`;
}

const NON_BRANCHEE = "La base de l’app n’est pas branchée : COCKPIT_MODE=personnel et COCKPIT_APP_DB_URL sont attendus.\n";

/** pnpm verifier:releve : le dernier relevé comparé à des comptes faits à la main (critère 2). */
export function texteVerificationReleve(v: VerificationDuReleve): Reponse {
  if (v.etat === "non_branchee") return { texte: NON_BRANCHEE, code: 1 };
  if (v.etat === "aucun_releve") return { texte: "Aucun relevé à vérifier : lancez d’abord pnpm releve.\n", code: 1 };
  const { date, heure } = dateEtHeure(v.faitLe);
  const lignes = [
    `Relevé du ${date} à ${heure}, comparé à des comptes faits à la main :`,
    ...v.chiffres.map((c) => `  ${c.chiffre} : ${c.egal ? "égal" : "différent"}`),
  ];
  return { texte: `${lignes.join("\n")}\n`, code: v.chiffres.every((c) => c.egal) ? 0 : 1 };
}

/** Le verdict d'un essai, en clair. */
function verdictEnClair(e: EssaiVerifie): string {
  if (e.verdict === "conforme") return "conforme";
  if (e.verdict === "non_conforme") return `NON CONFORME (attendu : ${e.attendu})`;
  return "INDÉTERMINÉ (refus attendu pour manque de droits)";
}

/**
 * pnpm verifier:role : chaque essai du rôle du cockpit et sa conformité, puis l'absence de colonne d'e-mail dans les
 * vues (critère 1). Code de sortie 0 seulement si tout est conforme : un essai indéterminé n'est pas une preuve.
 */
export function texteVerificationRole(v: VerificationDuRole): Reponse {
  if (v.etat === "non_branchee") return { texte: NON_BRANCHEE, code: 1 };
  const email = v.aucuneColonneDEmail === null ? "indéterminé" : v.aucuneColonneDEmail ? "oui" : "non";
  const lignes = [
    "Le rôle du cockpit, essai par essai :",
    ...v.essais.map((e) => `  ${e.essai} : ${e.code ? `${e.issue} (${e.code})` : e.issue}, ${verdictEnClair(e)}`),
    `Aucune colonne d’e-mail : ${email}`,
  ];
  return { texte: `${lignes.join("\n")}\n`, code: v.verdict === "conforme" ? 0 : 1 };
}

// Lot 7 · pnpm verifier:appstore et pnpm appstore:demander : l'état et la forme de la lecture d'App Store Connect,
// jamais une valeur, un identifiant ni une clé.

const ouiNon = (b: boolean) => (b ? "oui" : "non");
const jour = (j: string) => dateEtHeure(`${j}T00:00:00`).date;

/** pnpm verifier:appstore : la demande, les rapports, les jours lus et ce qu'ils contiennent (critère 1 du lot 7). */
export function texteVerificationAppStore(v: VerificationAppStore): Reponse {
  if (v.etat === "non_branchee") {
    return { texte: "L’App Store n’est pas branché : COCKPIT_MODE=personnel et les quatre variables ASC_* sont attendus.\n", code: 1 };
  }
  if (v.etat === "en_echec") return { texte: `App Store Connect n’a pas pu être lu : ${v.message}\n`, code: 1 };
  const demande = {
    active: "Demande de rapports continue : active.",
    absente: "Demande de rapports continue : aucune. Lancez pnpm appstore:demander.",
    arretee: "Demande de rapports continue : arrêtée par Apple faute de lecture. Relancez pnpm appstore:demander.",
  }[v.demande];
  const lignes = ["App Store Connect : jeton accepté.", demande];
  if (v.demande === "active") {
    const { decouverte, telechargements, plantages } = v.rapports;
    lignes.push(
      `Rapports : Discovery and Engagement ${ouiNon(decouverte)} · Downloads ${ouiNon(telechargements)} · App Crashes ${ouiNon(plantages)}`,
      v.du && v.au
        ? `Jours lus : ${v.jours} (du ${jour(v.du)} au ${jour(v.au)})`
        : "Jours lus : 0 (Apple publie les premiers rapports 1 à 2 jours après la demande)",
      `Vues de la fiche présentes : ${ouiNon(v.vues)} · Premiers téléchargements présents : ${ouiNon(v.installations)} · Plantages : ${v.joursDePlantages} jour${v.joursDePlantages > 1 ? "s" : ""} publié${v.joursDePlantages > 1 ? "s" : ""}`,
    );
  }
  return { texte: `${lignes.join("\n")}\n`, code: v.conforme ? 0 : 1 };
}

// Lot 8 · pnpm verifier:googleplay : chaque étape de la lecture de Google Play et la forme de ce qu'elle a lu, jamais une
// clé, un identifiant (ni le paquet, ni le bucket, ni l'adresse du compte de service) ni une valeur.

const echec = (e: { message: string; statut: number | null }) => `${e.message}${e.statut ? ` (HTTP ${e.statut})` : ""}`;
const periode = (n: number, du: string | null, au: string | null) => (du && au ? `${n} (du ${jour(du)} au ${jour(au)})` : `${n}`);

/** pnpm verifier:googleplay : le compte, le jeton, l'export et Android vitals (critères 1 et 2 du lot 8). */
export function texteVerificationGooglePlay(v: VerificationGooglePlay): Reponse {
  if (v.etat === "non_branchee") {
    return { texte: "Google Play n’est pas branché : COCKPIT_MODE=personnel et les trois variables GOOGLE_* sont attendus.\n", code: 1 };
  }
  const lignes = ["Google Play : l’état et la forme de la lecture, jamais une clé, un identifiant ni une valeur."];
  lignes.push(v.compte.ok ? "Compte de service : fichier lu." : `Compte de service : ${echec(v.compte)}`);
  if (v.jeton) lignes.push(v.jeton.ok ? "Jeton : accepté (rapports groupés, Android vitals)." : `Jeton : ${echec(v.jeton)}`);
  if (v.export) {
    if (!v.export.ok) lignes.push(`Export de la Play Console : ${echec(v.export)}`);
    else {
      const { fichiers, jours, du, au } = v.export;
      lignes.push(
        "Export de la Play Console : bucket lisible.",
        `  Fichiers mensuels lus : ${fichiers.installations} d’installations · ${fichiers.fiche} de la fiche du store`,
        jours > 0
          ? `  Jours lus : ${periode(jours, du, au)}`
          : "  Jours lus : 0 (la Play Console dépose le premier export 3 à 7 jours après les premières installations)",
        `  Installations présentes : ${ouiNon(v.export.installations)} · Vues de la fiche présentes : ${ouiNon(v.export.vues)}`,
      );
    }
  }
  if (v.androidVitals) {
    if (!v.androidVitals.ok) lignes.push(`Android vitals : ${echec(v.androidVitals)}`);
    else {
      const { jours, du, au } = v.androidVitals;
      lignes.push(
        "Android vitals : accessible.",
        jours > 0 ? `  Jours couverts : ${periode(jours, du, au)}` : "  Jours couverts : 0 (Android vitals n’a encore publié aucun jour pour l’app)",
      );
    }
  }
  if (v.conforme) lignes.push("Tout est lisible.");
  return { texte: `${lignes.join("\n")}\n`, code: v.conforme ? 0 : 1 };
}

/** pnpm appstore:demander : la demande de rapports continue, créée ou déjà là. */
export function texteDemandeDeRapports(issue: IssueDeLaDemande): Reponse {
  switch (issue.etat) {
    case "creee":
      return {
        texte: "Demande de rapports continue créée. Apple publie les premiers rapports en 1 à 2 jours : lancez alors pnpm verifier:appstore.\n",
        code: 0,
      };
    case "existante":
      return { texte: "Une demande de rapports continue est déjà active : rien n’a été créé.\n", code: 0 };
    case "non_branchee":
      return { texte: "L’App Store n’est pas branché : COCKPIT_MODE=personnel et les quatre variables ASC_* sont attendus.\n", code: 1 };
    default:
      return { texte: `La demande n’a pas pu être faite : ${issue.message} La clé doit avoir le rôle Admin.\n`, code: 1 };
  }
}
