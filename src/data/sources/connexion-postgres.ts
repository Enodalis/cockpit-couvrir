// Couche données : la connexion à la base de l'app, par le client `postgres`, avec le rôle du cockpit (lot 6). Le
// lecteur et les contrôles ne voient qu'un « requêteur » (du SQL et ses paramètres, des lignes en retour) dans une
// transaction : les tests le remplacent par un faux, ou par PGlite, sans jamais toucher la vraie base.

import postgres from "postgres";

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

/** Le délai de connexion, en secondes : au-delà, la base de l'app est dite injoignable. */
const DELAI_DE_CONNEXION_S = 10;

/**
 * Une connexion au pooler de Supabase (mode session). Une seule connexion à la fois : le rôle n'en a que deux, une
 * pour le relevé, une pour un contrôle. Les instants restent des `Date`, le `bigint` du texte.
 */
export function connexionPostgres(url: string): Connexion {
  const sql = postgres(url, { max: 1, connect_timeout: DELAI_DE_CONNEXION_S, idle_timeout: 5, prepare: false, onnotice: () => {} });
  return {
    async transaction(mode, travail) {
      const options = mode === "lecture" ? "isolation level repeatable read read only" : "read write";
      return (await sql.begin(options, (tx) =>
        travail(async (texte, parametres = []) => [...(await tx.unsafe(texte, parametres as postgres.ParameterOrJSON<never>[]))]),
      )) as Awaited<ReturnType<typeof travail>>;
    },
    async fermer() {
      await sql.end({ timeout: 5 });
    },
  };
}
