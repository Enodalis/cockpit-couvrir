# CLAUDE.md

Cockpit de suivi de Couvrir or not, l'app mobile qui conseille la couverture d'un cheval selon la météo : audience,
monétisation et santé technique, sur un seul écran. Mono-utilisateur. Deux versions d'un même code : la version
personnelle sur le VPS (SQLite, vraies données, réseau privé seulement) et une démonstration sur Vercel (Turso, jeu
de données fictif).

**`docs/INTENT.md` fait foi** (périmètre, contraintes, critères d'acceptation, hors-périmètre) : le lire avant toute
fonctionnalité. Le découpage et l'avancement sont dans `docs/lots.md` ; chaque lot se traite avec le skill `lot`
(`.claude/skills/lot/SKILL.md`) : design dérivé du design system et validé, plan validé, TDD, preuves, PR de `dev`
vers `main`. On ne fusionne jamais : la fusion est à la propriétaire du dépôt.

- Design system : `docs/design-system.md` (thème sombre seul). Les maquettes validées : `docs/designs/`.
- Règles par couche : `.claude/rules/` (présentation, service, données, données fictives).
- **Aucune donnée réelle dans le dépôt**, historique compris : il doit pouvoir être publié tel quel.

État : socle, lots 1 à 5 livrés. Le relevé lit le jeu fictif (`src/data/fictif/`, graine fixe dans
`container.ts`, jusqu'au lot 6), calcule l'audience (`src/services/audience.ts`) et la monétisation
(`src/services/monetisation.ts`) sur une fenêtre de 30 jours, et écrit un relevé daté en une transaction (comptes
dans `audience` et `monetisation`, répartitions par catégorie dans `repartitions`). L'écran montre la date du dernier
relevé, le bloc Audience et le bloc Monétisation (dont la carte des lieux et la confiance dans le conseil), ou l'état
« aucun relevé ». La carte (`src/components/carte/`) projette le contour IGN de la métropole côté serveur et pose les
points en HTML par-dessus ; elle se zoome (boutons, pincement, glisser) sans grossir les points. Les graphiques (`graphique-barres.tsx`,
Recharts) sont immobiles et portent leurs valeurs en texte pour le lecteur d'écran ; les tests lisent ce texte, car
Recharts ne dessine rien sous jsdom. L'évolution (lot 4) : un choix de période (7, 30 ou 90 jours, `?periode=30` dans
l'adresse) règle le tracé et la variation de chaque carte `Chiffre`, jamais sa valeur ; `src/services/evolution.ts`
garde un point par jour (son dernier relevé, jour à l'heure de Paris : `src/lib/horloge.ts`), l'historique commence au
tout premier relevé. `pnpm releve:historique` écrit 90 jours de relevés tirés du jeu fictif dans une base vide. La santé technique (lot 5) :
le relevé isole ses sources (`src/services/releve.ts` : la base de l'app, et la sauvegarde, non branchée jusqu'au lot
9) et écrit l'état de chacune à chaque relevé (`etats_sources`), même quand l'une échoue ; `src/services/sante.ts`
recopie chaque jour les erreurs de production des jours complets (J−14 à J−1, jour de Paris) et les réceptions de la
météo (J−29 à J−1), résume les tâches planifiées sur 30 jours, et rend 30 jours d'erreurs pris chacun dans le dernier
relevé qui l'a recopié ; `src/services/etat-des-sources.ts` dit l'état de chaque source et celui de l'écran (un seul
`EtatDegrade` : aucun relevé, relevé en retard passé 06:00 + 1 h, source en échec). Une source en échec garde ses
dernières valeurs, et chaque carte, graphique ou tableau qui en vient porte sa note d'incident à la place de la
variation. Le SQL de la santé vit dans `src/data/depot-sante.ts`, le jeu fictif de la santé dans
`src/data/fictif/sante-fictive.ts` (tiré jour par jour : deux relevés voient le même passé).

## Commandes

```bash
pnpm install
pnpm dev            # http://127.0.0.1:3000, sur la machine seulement
pnpm build
pnpm lint           # ESLint 10 : règles Next + les règles d'import des trois couches
pnpm test           # Vitest, passage unique
pnpm test _test/data/schema.test.ts   # un seul fichier
pnpm test -t "est vide au départ"      # par nom de test
pnpm --silent releve                  # le relevé, réponse en JSON (sans --silent, pnpm écrit une ligne avant)
pnpm --silent releve:historique       # 90 jours de relevés fictifs, dans une base vide seulement
```

`pnpm releve` ouvre la base de `COCKPIT_DB_URL` (par défaut `file:data/cockpit.db`), applique les migrations et
lance le relevé. Code de sortie 1 seulement si le relevé n'a pas pu tourner ; un échec de source se lit dans le JSON.

## Architecture

Trois couches ; les dépendances vont de la présentation vers les données, et `eslint.config.mjs` les tient
(`_test/lint/architecture.test.ts` le vérifie).

| Couche | Dossier | Rôle |
|---|---|---|
| Présentation | `src/app/`, `src/components/`, `src/cli/` | L'écran (Next.js) et la commande du relevé. N'appelle que les services, par `src/services/container.ts` |
| Service | `src/services/` | Les règles de calcul (fonctions pures) et l'orchestration du relevé. Sans React, sans base, sans réseau ; n'importe de `src/data/` que des types |
| Données | `src/data/` | Le seul accès à la base du cockpit (`base.ts`, `schema.ts`, dépôts) et, avec les lots, les lecteurs des sources |

- `src/services/container.ts` est le seul point de branchement : il ouvre la base, choisit les sources et passe
  l'horloge (`src/lib/horloge.ts`) aux services.
- Un seul client `@libsql/client` pour les deux bases : un fichier SQLite ou une adresse Turso, selon
  `COCKPIT_DB_URL`. Les migrations sont numérotées dans `src/data/schema.ts` (version dans la table
  `schema_version`) : on en ajoute une, on ne modifie jamais une migration livrée.
- Le thème : `src/app/globals.css`, jetons du design system dans `:root` et utilitaires dans `@theme inline`
  (Tailwind 4, sans `tailwind.config.js`). `_test/app/theme.test.ts` vérifie que chaque jeton décrit dans le design
  system y est, avec sa valeur, et qu'aucune autre couleur n'y est écrite.
- Les composants d'interface viennent de shadcn (`src/components/ui/`, ajout par
  `pnpm dlx shadcn@latest add <nom>`), habillés par les jetons ; les graphiques partent de shadcn charts (Recharts).

## Tests

À part, dans `_test/`, qui reprend l'arborescence de `src/` (`src/services/releve.ts` →
`_test/services/releve.test.ts`). Vitest ne lance que `_test/**/*.test.{ts,tsx}`. En Node par défaut ; un test de
composant commence par `// @vitest-environment jsdom`. Les tests n'appellent jamais le réseau ni la vraie base :
dépôts en mémoire, base libsql `:memory:`, sources factices.
