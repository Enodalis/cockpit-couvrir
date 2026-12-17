// Couche données : la connexion à la base de l'app, par le client `postgres`, avec le rôle du cockpit (lot 6). Le
// lecteur et les contrôles ne voient qu'un « requêteur » (du SQL et ses paramètres, des lignes en retour) dans une
// transaction : les tests le remplacent par un faux, ou par PGlite, sans jamais toucher la vraie base.
//
// TLS toujours (revue de sécurité). Le pooler de Supabase présente un certificat signé par l'autorité de Supabase, que
// les systèmes ne reconnaissent pas : son certificat racine se télécharge dans le tableau de bord de Supabase et son
// chemin se pose dans COCKPIT_APP_DB_CA. Posé : TLS vérifié (la chaîne jusqu'à ce certificat, et le nom de l'hôte).
// Absent : TLS quand même, chiffré sans vérification ; jamais en clair. Une adresse qui demande une connexion sans TLS
// (sslmode=disable, allow ou prefer) est refusée avant toute connexion.

import { readFileSync } from "node:fs";
import postgres from "postgres";
import { ErreurAffichable } from "@/lib/erreurs";

/** Une requête et ses paramètres positionnels ($1, $2…), ses lignes en retour. */
export type Requeteur = (sql: string, parametres?: readonly unknown[]) => Promise<Record<string, unknown>[]>;

/**
 * `lecture` : une transaction en lecture seule et en lecture répétable, qui voit un seul instantané de la base.
 * `ecriture` : une transaction qui lève la lecture seule par défaut du rôle, pour les seuls essais du contrôle du rôle,
 * toujours annulés.
 */
export type ModeDeTransaction = "lecture" | "ecriture";

export type Connexion = {
  transaction<R>(mode: ModeDeTransaction, travail: (requeteur: Requeteur) => Promise<R>): Promise<R>;
  fermer(): Promise<void>;
};

/** L'état de TLS vers la base de l'app, tel que les vérifications le disent. */
export type EtatTls = "verifie" | "chiffre_non_verifie" | "refuse";

/** Ce que le client reçoit : TLS vérifié (avec ou sans certificat racine donné), ou TLS chiffré sans vérification. */
export type ReglageTls =
  | { etat: "verifie"; ssl: { ca?: Buffer; rejectUnauthorized: true } }
  | { etat: "chiffre_non_verifie"; ssl: "require" };

/** Le délai de connexion, en secondes : au-delà, la base de l'app est dite injoignable. */
const DELAI_DE_CONNEXION_S = 10;
/**
 * Les délais posés sur chaque transaction (`set local`, levés à sa fin) : une requête qui dure plus de 20 s est
 * annulée par la base, une attente de verrou de plus de 5 s aussi. Le relevé ne bloque jamais la base de l'app.
 */
const DELAI_PAR_REQUETE = "20s";
const DELAI_DE_VERROU = "5s";

const SANS_TLS = "L’adresse de la base de l’app demande une connexion sans TLS (sslmode) : elle est refusée.";

/** Le `sslmode` de l'adresse, en minuscules, ou rien. Lu sans analyser l'adresse entière (le mot de passe y est). */
function sslmodeDe(url: string): string | null {
  const m = /[?&]sslmode=([^&#]*)/i.exec(url);
  return m ? decodeURIComponent(m[1]).toLowerCase() : null;
}

/**
 * Le réglage de TLS pour cette adresse : vérifié avec le certificat racine s'il est donné, chiffré sinon. Une adresse
 * en `verify-ca` ou `verify-full` sans certificat est vérifiée contre les autorités du système. Lève une phrase fixe
 * pour une adresse qui demande une connexion sans TLS.
 */
export function reglageTls(url: string, ca: Buffer | null): ReglageTls {
  const mode = sslmodeDe(url);
  if (mode === "disable" || mode === "allow" || mode === "prefer") throw new ErreurAffichable(SANS_TLS);
  if (ca) return { etat: "verifie", ssl: { ca, rejectUnauthorized: true } };
  if (mode === "verify-ca" || mode === "verify-full") return { etat: "verifie", ssl: { rejectUnauthorized: true } };
  return { etat: "chiffre_non_verifie", ssl: "require" };
}

/** L'état de TLS que la connexion aura, sans lire le certificat ni rien dire de l'adresse. */
export function etatTls(url: string, cheminCa: string | null): EtatTls {
  try {
    return reglageTls(url, cheminCa ? Buffer.alloc(1) : null).etat;
  } catch {
    return "refuse";
  }
}

/** Le certificat racine posé dans COCKPIT_APP_DB_CA ; illisible : une phrase fixe avec le code, jamais le chemin. */
function lireCertificat(chemin: string): Buffer {
  try {
    return readFileSync(chemin);
  } catch (erreur) {
    const code = (erreur as NodeJS.ErrnoException).code;
    throw new ErreurAffichable(`Le certificat racine de la base de l’app (COCKPIT_APP_DB_CA) est illisible (${code ?? "erreur inconnue"}).`);
  }
}

/**
 * Une connexion au pooler de Supabase (mode session). Une seule connexion à la fois : le rôle n'en a que deux, une
 * pour le relevé, une pour un contrôle. Les instants restent des `Date`, le `bigint` du texte. Le réglage de TLS
 * l'emporte sur l'adresse et sur PGSSLMODE.
 */
export function connexionPostgres(url: string, { cheminCa }: { cheminCa: string | null }): Connexion {
  const { ssl } = reglageTls(url, cheminCa ? lireCertificat(cheminCa) : null);
  const sql = postgres(url, { max: 1, connect_timeout: DELAI_DE_CONNEXION_S, idle_timeout: 5, prepare: false, onnotice: () => {}, ssl });
  return {
    async transaction(mode, travail) {
      const options = mode === "lecture" ? "isolation level repeatable read read only" : "read write";
      return (await sql.begin(options, async (tx) => {
        await tx.unsafe(`set local statement_timeout = '${DELAI_PAR_REQUETE}'`);
        await tx.unsafe(`set local lock_timeout = '${DELAI_DE_VERROU}'`);
        return travail(async (texte, parametres = []) => [...(await tx.unsafe(texte, parametres as postgres.ParameterOrJSON<never>[]))]);
      })) as Awaited<ReturnType<typeof travail>>;
    },
    async fermer() {
      await sql.end({ timeout: 5 });
    },
  };
}
