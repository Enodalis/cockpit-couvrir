# Cockpit · Couvrir or not

Un cockpit de suivi pour **Couvrir or not**, l'app mobile qui dit à un propriétaire de cheval quelle couverture
mettre selon la météo. Sur un seul écran, il montre l'audience de l'app, son potentiel de monétisation (les
couvertures qui manquent aux stocks des utilisateurs) et sa santé technique (erreurs, tâches planifiées, réception de
la météo).

## Deux versions, un seul code

| | Version personnelle | Démonstration |
|---|---|---|
| Où | un VPS, sur un réseau privé | Vercel |
| Base du cockpit | SQLite | Turso |
| Données | les vraies, relevées chaque jour | un **jeu fictif généré**, figé sur 90 jours |
| Mode | `COCKPIT_MODE=personnel` | par défaut |

La démonstration montre le même écran, avec la mention « Données fictives : les chiffres sont générés. ». Son jeu
fictif est celui d'une app en lancement : une poignée de testeurs, puis des inscriptions qui s'accélèrent. Il est
généré à partir d'une graine fixe, de même forme que les vraies données, et n'est dérivé d'aucune d'elles. Aucune
donnée réelle ni aucun identifiant n'entre dans ce dépôt, historique compris.

## Architecture

Next.js 16, TypeScript, Tailwind 4, composants shadcn, graphiques Recharts, base libsql, tests Vitest.

Trois couches, dont le sens des dépendances est tenu par ESLint et vérifié par un test :

| Couche | Dossier | Rôle |
|---|---|---|
| Présentation | `src/app/`, `src/components/`, `src/cli/` | L'écran et la commande du relevé. N'appelle que les services |
| Service | `src/services/` | Les règles de calcul, en fonctions pures, et l'orchestration du relevé |
| Données | `src/data/` | Le seul accès à la base du cockpit et aux sources ; le jeu fictif |

- **Un relevé par jour** lit les sources, calcule des agrégats (jamais une ligne qui désigne un utilisateur) et les
  écrit, datés, dans la base du cockpit. L'écran ne lit que ces relevés.
- **Un seul point de branchement**, `src/services/container.ts`, choisit la base, les sources et l'horloge.
- **Passer de SQLite à Turso** ne change que `COCKPIT_DB_URL` : `src/data/base.ts` ouvre un fichier avec le client
  natif de libsql, une adresse Turso avec son client web.
- Le design system de l'écran est décrit dans [`docs/design-system.md`](docs/design-system.md) ; le cadrage dans
  [`docs/INTENT.md`](docs/INTENT.md) ; le découpage en lots, avec leurs maquettes, dans [`docs/lots.md`](docs/lots.md)
  et [`docs/designs/`](docs/designs/).

## Lancer le cockpit

Prérequis : Node 24 et pnpm.

```bash
pnpm install
pnpm --silent releve:historique   # 90 jours de relevés fictifs dans data/cockpit.db (une base vide)
pnpm dev                          # http://127.0.0.1:3000, en démonstration sauf COCKPIT_MODE=personnel dans .env.local
```

Les variables sont décrites dans [`.env.example`](.env.example). Sans elles, le cockpit est la démonstration, sur le
fichier SQLite `data/cockpit.db`.

```bash
pnpm test     # les tests (Vitest), sans réseau ni vraie base
pnpm lint     # ESLint, dont les règles d'import des trois couches
pnpm build    # le build de production
```

## Droits

Tous droits réservés. Ce code est publié pour être lu et évalué ; il n'est pas placé sous une licence libre.
