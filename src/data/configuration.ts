// Couche données : la configuration du cockpit, lue dans l'environnement (lot 10). La démonstration est le mode par
// défaut : seule la valeur exacte « personnel » ouvre la version personnelle. Un oubli ou une faute de frappe montre
// donc le jeu fictif, avec sa mention, et jamais une tentative de lire la vraie base.
//
// Lot 6 : l'adresse de la base de l'app (le pooler de Supabase, rôle `cockpit_lecture`) se lit dans
// COCKPIT_APP_DB_URL, sans valeur par défaut. Absente, la source de l'app n'est pas branchée.
//
// Lot 9 : sur le VPS, le chemin de la copie du reçu de la sauvegarde (COCKPIT_RECU_SAUVEGARDE) et celui de la copie de
// la base faite après chaque relevé (COCKPIT_COPIE_DB), sans valeur par défaut. Les unités systemd les posent.
//
// Lot 7 : l'accès à App Store Connect se lit dans quatre variables, toutes nécessaires (ASC_ISSUER_ID, ASC_KEY_ID,
// ASC_PRIVATE_KEY_PATH, ASC_APP_ID). Il en manque une : l'App Store n'est pas branché. Le fichier de la clé (.p8) n'est
// lu qu'au moment de signer, par le lecteur.
//
// Lot 8 : l'accès à Google Play se lit dans trois variables, toutes nécessaires (GOOGLE_SERVICE_ACCOUNT_PATH, le chemin
// du JSON du compte de service, hors du dépôt ; GOOGLE_PLAY_PACKAGE ; GOOGLE_PLAY_BUCKET, tel que la Play Console le
// fait copier, « gs://… » et chemin compris). Il en manque une : Google Play n'est pas branché. Le fichier du compte de
// service n'est lu qu'au relevé, par la source.

// Revue de sécurité : le chemin du certificat racine de Supabase (COCKPIT_APP_DB_CA), qui rend TLS vérifié vers la base
// de l'app ; et les hôtes que l'écran admet dans l'en-tête Host en version personnelle (COCKPIT_HOTES_ADMIS, posée par
// deploiement/lancer-ecran.sh : l'adresse tailnet et son port, et les noms de HOTES_ADMIS), séparés par des virgules.

import { normaliserBucket } from "./sources/google-play-export";

export type ModeDuCockpit = "demonstration" | "personnel";

/** L'accès à App Store Connect : la clé d'équipe (émetteur, identifiant, chemin du fichier .p8) et l'app. */
export type AccesAppStore = { issuerId: string; keyId: string; cheminCle: string; appId: string };

/** L'accès à Google Play : le chemin du fichier du compte de service, le nom du paquet de l'app et le bucket des rapports. */
export type AccesGooglePlay = { cheminCompte: string; paquet: string; bucket: string };

export type Configuration = {
  mode: ModeDuCockpit;
  appDbUrl: string | null;
  /** Le chemin du certificat racine de la base de l'app : TLS vérifié. Absent : TLS chiffré, non vérifié. */
  appDbCa: string | null;
  /** Les hôtes (nom ou adresse, et port, en minuscules) que l'écran admet en version personnelle. */
  hotesAdmis: string[];
  appStore: AccesAppStore | null;
  googlePlay: AccesGooglePlay | null;
  /** Lot 9 : la copie du reçu de la sauvegarde, sur le VPS. */
  recuSauvegarde: string | null;
  /** Lot 9 : la copie de la base faite après chaque relevé, sur le VPS. */
  copieDb: string | null;
};

/** Une variable renseignée, ou rien. */
const valeur = (texte: string | undefined) => (texte?.trim() ? texte.trim() : null);

function lireAccesAppStore(env: Record<string, string | undefined>): AccesAppStore | null {
  const issuerId = valeur(env.ASC_ISSUER_ID);
  const keyId = valeur(env.ASC_KEY_ID);
  const cheminCle = valeur(env.ASC_PRIVATE_KEY_PATH);
  const appId = valeur(env.ASC_APP_ID);
  return issuerId && keyId && cheminCle && appId ? { issuerId, keyId, cheminCle, appId } : null;
}

function lireAccesGooglePlay(env: Record<string, string | undefined>): AccesGooglePlay | null {
  const cheminCompte = valeur(env.GOOGLE_SERVICE_ACCOUNT_PATH);
  const paquet = valeur(env.GOOGLE_PLAY_PACKAGE);
  const bucket = valeur(env.GOOGLE_PLAY_BUCKET);
  const nomDuBucket = bucket ? valeur(normaliserBucket(bucket)) : null;
  return cheminCompte && paquet && nomDuBucket ? { cheminCompte, paquet, bucket: nomDuBucket } : null;
}

export function lireConfiguration(env: Record<string, string | undefined> = process.env): Configuration {
  const appDbUrl = env.COCKPIT_APP_DB_URL?.trim() ? env.COCKPIT_APP_DB_URL : null;
  return {
    mode: env.COCKPIT_MODE === "personnel" ? "personnel" : "demonstration",
    appDbUrl,
    appDbCa: valeur(env.COCKPIT_APP_DB_CA),
    hotesAdmis: (env.COCKPIT_HOTES_ADMIS ?? "")
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
    appStore: lireAccesAppStore(env),
    googlePlay: lireAccesGooglePlay(env),
    recuSauvegarde: valeur(env.COCKPIT_RECU_SAUVEGARDE),
    copieDb: valeur(env.COCKPIT_COPIE_DB),
  };
}
