# CLAUDE.md

Cockpit de suivi de Couvrir or not, l'app mobile qui conseille la couverture d'un cheval selon la météo : audience,
monétisation et santé technique, en trois sections réunies par un menu. Mono-utilisateur. Deux versions d'un même code : la version
personnelle sur le VPS (SQLite, vraies données, réseau privé seulement) et une démonstration sur Vercel (Turso, jeu
de données fictif).

**`docs/INTENT.md` fait foi** (périmètre, contraintes, critères d'acceptation, hors-périmètre) : le lire avant toute
fonctionnalité. Le découpage et l'avancement sont dans `docs/lots.md` ; chaque lot se traite avec le skill `lot`
(`.claude/skills/lot/SKILL.md`) : design dérivé du design system et validé, plan validé, TDD, preuves, PR de `dev`
vers `main`. On ne fusionne jamais : la fusion est à la propriétaire du dépôt.

- Design system : `docs/design-system.md` (thème sombre seul). Les maquettes validées : `docs/designs/`.
- Règles par couche : `.claude/rules/` (présentation, service, données, données fictives).
- **Aucune donnée réelle dans le dépôt**, historique compris : il doit pouvoir être publié tel quel.

État : socle, lots 1 à 7 et 9 à 12 livrés ; lot 8 (Google Play) en revue. En démonstration, le relevé lit le jeu fictif (`src/data/fictif/`, graine
fixe dans `container.ts`) ; en version personnelle, la vraie base de l'app (lot 6, ci-dessous). Il calcule l'audience (`src/services/audience.ts`) et la monétisation
(`src/services/monetisation.ts`) sur une fenêtre de 30 jours, et écrit un relevé daté en une transaction (comptes
dans `audience` et `monetisation`, répartitions par catégorie dans `repartitions`). L'écran montre la date du dernier
relevé et les chiffres de chaque section (la Monétisation, dont la carte des lieux et la confiance dans le conseil, est
dans « Dans l'app »), ou l'état « aucun relevé ». La carte (`src/components/carte/`) projette le contour IGN de la métropole côté serveur et pose les
points en HTML par-dessus ; elle se zoome (boutons, pincement, glisser) sans grossir les points. Les graphiques (`graphique-barres.tsx`,
Recharts) sont immobiles et portent leurs valeurs en texte pour le lecteur d'écran ; les tests lisent ce texte, car
Recharts ne dessine rien sous jsdom. L'évolution (lot 4) : un sélecteur de période aligné à droite (segments 7, 30 ou
90 jours, shadcn `ToggleGroup`, `?periode=30` dans l'adresse ; une ligne dit quand l'historique commence après le début
de la période) règle le tracé et la variation de chaque carte `Chiffre`, jamais sa valeur ; `src/services/evolution.ts`
garde un point par jour (son dernier relevé, jour à l'heure de Paris : `src/lib/horloge.ts`), l'historique commence au
tout premier relevé. `pnpm releve:historique` écrit 90 jours de relevés tirés du jeu fictif dans une base vide. La santé technique (lot 5) :
le relevé isole ses sources (`src/services/releve.ts` : la base de l'app, et la sauvegarde, branchée au lot 9) et écrit l'état de chacune à chaque relevé (`etats_sources`), même quand l'une échoue ; `src/services/sante.ts`
recopie chaque jour les erreurs de production des jours complets (J−14 à J−1, jour de Paris) et les réceptions de la
météo (J−29 à J−1), résume les tâches planifiées sur 30 jours, et rend 30 jours d'erreurs pris chacun dans le dernier
relevé qui l'a recopié ; `src/services/etat-des-sources.ts` dit l'état de chaque source et celui de l'écran (un seul
`EtatDegrade` : aucun relevé, relevé en retard passé 06:00 + 1 h, source en échec). Une source en échec garde ses
dernières valeurs, et chaque carte, graphique ou tableau qui en vient porte sa note d'incident à la place de la
variation. Le SQL de la santé vit dans `src/data/depot-sante.ts`, le jeu fictif de la santé dans
`src/data/fictif/sante-fictive.ts` (tiré jour par jour : deux relevés voient le même passé).

Lire l'écran d'un coup d'œil (lot 11) : le bloc Audience s'ouvre sur les courbes des comptes
(`graphique-courbes.tsx` : utilisateurs, actifs, chevaux, un seul axe, bouts nommés, survol et clavier), dont les trois
cartes n'ont plus de tracé ; la carte « Nouveaux utilisateurs » (groupe Inscriptions) est la seule dont la valeur suit
la période : le relevé écrit les comptes créés par jour sur 90 jours (`inscriptions_par_jour`, migration 6,
`inscriptionsParJour` dans `audience.ts`) et `evolution.ts` les somme sur la période. La santé commence par la météo ;
erreurs par version et par origine s'empilent par plateforme. Les couleurs des graphiques sont fixées par
`libelles.ts` (une catégorie sans ordre : sa couleur de série ; les grammages : la rampe `rampe-1..5` ; les
plateformes : toujours la même) ; le survol (`nuit-survol`, 120 ms, `motion-reduce`) ne dit rien qui ne soit écrit.

**Trois sections et un menu** (lot 12) : `/telechargements` (Stores, Inscriptions), `/app` (Comptes, Notifications,
Monétisation) et `/monitoring` (la santé technique, plantages et sauvegarde compris) ; `/` y redirige, `?periode=` se
garde d'une section à l'autre. `src/services/sections.ts` dit les sections, les sources qui nourrissent chacune et le
menu (`getServiceSections` : l'écran et le menu de la section courante) ; chaque page (`src/app/<section>/page.tsx`) ne
lit que ses services et rend `ecran-de-section.tsx` (en-tête, état de l'écran, sélecteur sauf sur Monitoring, contenu).
Le menu (`menu-des-sections.tsx`) : shadcn `Sidebar` non repliable sur PC ; au téléphone (`menu-telephone.tsx`), le même
dans un `Sheet` ouvert par « Menu · *section* » dans l'en-tête, qui dit « · en échec » quand une source en échec nourrit
une autre section. Chaque groupe suit sa propre source (`sansValeurDeLApp` dans `note-d-incident.tsx`) : sans la base de
l'app, les stores, les plantages et la sauvegarde s'affichent, et les cartes de la base de l'app disent « Non branché ».

**La vraie base de l'app** (lot 6) : `src/data/sources/app-postgres.ts` la lit par le client `postgres`, avec le rôle
`cockpit_lecture` (`COCKPIT_APP_DB_URL`, version personnelle seulement ; absente, la source est « non branchée », jamais
le jeu fictif). Le rôle ne lit que quinze vues du schéma `cockpit` (`docs/demandes/lot-6-role-cockpit.md`) ; le lecteur
lit tout en une transaction en lecture seule, ne filtre par date que les conseils et les passages des tâches (31 jours)
et rend `LignesApp` inchangé ; son échec s'écrit en phrase fixe avec le code, jamais le texte du pilote. Les tests ne
touchent jamais la vraie base : réponses écrites à la main, ou PGlite en mémoire remplie du jeu fictif
(`_test/fixtures/base-app-pglite.ts`). « Relever maintenant » : une Server Action (`src/app/actions.ts`) appelle
`src/services/releve-a-la-demande.ts` (relevé complet, une seule demande à la fois, refus en démonstration) puis
`refresh()` ; le bouton (`relever-maintenant.tsx`) est dans l'en-tête, en version personnelle seulement. Les critères 1
et 2 se vérifient sur la vraie base par `pnpm verifier:role` et `pnpm verifier:releve` (`src/data/controle-du-role.ts`,
`src/data/controle-des-comptes.ts`, `src/services/verification.ts`), qui n'écrivent jamais une valeur lue.

**Les stores** (lot 7 ; Google Play au lot 8, posé sur le menu du lot 12) : `src/data/sources/app-store-connect.ts` lit App Store Connect
(jeton ES256 signé par la clé d'équipe `.p8`, les quatre variables `ASC_*`, version personnelle seulement ; la demande de
rapports continue se fait une fois par `pnpm appstore:demander`) et rend les lignes des trois rapports d'analyse
Standard (découverte, téléchargements, plantages), la dernière instance d'un jour l'emportant. `src/services/stores.ts`
en tire des comptes par jour publié (vues uniques de la fiche, premiers téléchargements, ceux faits depuis la fiche,
plantages par version), relit les cinq derniers jours connus (35 au premier relevé) et les recopie dans
`stores_par_jour` et `plantages_par_jour` (migration 7, `src/data/depot-stores.ts`, une colonne `store`). La vue de
l'écran prend chaque jour d'un store dans son dernier relevé : chaque store sur la période arrêtée au dernier jour
publié, leur « Ensemble » dès deux stores, les installations par jour cumulées, le taux d'inscription (approché, comptes
créés et installations sur les mêmes jours) et les plantages sur 30 jours. Écrans : `groupe-stores.tsx`,
`tableau-stores.tsx` ; un jour non publié n'est jamais un zéro (« Aucun rapport »). Le jeu fictif de l'App Store
(`src/data/fictif/app-store-fictive.ts`) suit les comptes du jeu fictif de l'app, sur son propre flux de hasard.
`pnpm verifier:appstore` dit l'état et la forme de la lecture, jamais une valeur.

**Google Play** (lot 8) : `src/data/sources/google-play.ts` lit, avec un seul jeton, l'export de la Play Console (les
rapports groupés du bucket `pubsite_prod_rev_…`, CSV mensuels UTF-16 : `google-play-export.ts`, `csv.ts` ; « Daily User
Installs », « Store listing visitors » et « Store listing acquisitions », pays additionnés) et Android vitals
(`google-play-vitals.ts`, Reporting API : `errorCountMetricSet`, rapports CRASH et ANR par jour de Los Angeles ; un jour
couvert sans rapport vaut 0). Le jeton est un JWT RS256 signé par `node:crypto` (`src/data/jeton-google.ts`, hors de
`sources/`, comme le fichier du compte de service : `compte-de-service-google.ts`), sans dépendance Google ; toute erreur
sort en phrase du cockpit (`ErreurGoogle`), jamais le message de Google. Trois variables `GOOGLE_*`, version personnelle
seulement. `stores.ts` relit 90 jours d'export et 30 d'Android vitals à chaque relevé ; les blocages vivent dans la
colonne `blocages` de `plantages_par_jour` (migration 9). La vue arrête la période aux **jours communs** (le dernier jour
publié par tous les stores qui ont publié), rend l'ensemble « approché », et donne à chaque store ses 30 jours de
plantages (blocages et vrai zéro pour Android). Jeu fictif : `src/data/fictif/google-play-fictive.ts` (son propre flux,
export à J−4, Android vitals à J−2). `pnpm verifier:googleplay` dit chaque étape (compte, jeton, export, Android
vitals) et la forme de la lecture ; si Google Cloud demande la facturation pour lire le bucket, on s'arrête.

**Deux modes** (lot 10), choisis par `COCKPIT_MODE` (lu dans `src/data/configuration.ts`) : la **démonstration** par
défaut, la **version personnelle** seulement avec exactement `COCKPIT_MODE=personnel`. `src/services/mode.ts` dit ce que
le mode change : en démonstration, le relevé ne branche que le jeu fictif (la vraie source n'est jamais construite),
l'en-tête porte « Couvrir or not · démonstration » et la mention « Données fictives : les chiffres sont générés. »,
l'état « aucun relevé » dit que la base de démonstration n'est pas remplie, et la base est **fixe** : 90 jours remplis une
fois par `pnpm releve:historique`, jamais relevés ensuite, donc jamais d'état « relevé en retard » (`baseFixe` dans
`src/services/etat-des-sources.ts`). Le jeu fictif montre une app en lancement : sortie 105 jours avant le relevé,
quelques testeurs la première semaine, puis des inscriptions qui s'accélèrent jusqu'à 248 comptes ; rien n'est daté
avant la création de son compte. La démonstration tourne sur Vercel avec une base Turso : `src/data/base.ts` ouvre une
adresse distante (`libsql://`, `https://`, `wss://`) avec `@libsql/client/web`, sans module natif, et un fichier avec
le client natif, chargé à la demande.

**Garde-fous de sécurité** (deuxième revue) : TLS toujours vers la base de l'app (`connexion-postgres.ts` : vérifié avec
le certificat racine de `COCKPIT_APP_DB_CA`, chiffré sans lui, jamais en clair) ; chaque appel réseau a son délai
(30 s), chaque liste 50 pages au plus, chaque téléchargement une taille bornée (`src/data/reseau.ts`) ; chaque source
du relevé a son délai (5 min) ; seul le message d'une `ErreurAffichable` (`src/lib/erreurs.ts`, phrase fixe) est gardé,
toute autre erreur devient « Erreur imprévue. » ; en version personnelle, `src/proxy.ts` refuse (421) un en-tête Host
hors de `COCKPIT_HOTES_ADMIS` (`src/services/hotes.ts`) ; « Relever maintenant » garde son verrou jusqu'à la vraie fin
du relevé.

**La version personnelle sur le VPS** (lot 9) : `deploiement/` (unités systemd en modèles, `installer.sh`,
`mettre-a-jour.sh`, `README.md` pas à pas, aucune valeur réelle : `_test/deploiement/` le vérifie, fins de ligne LF par
`.gitattributes`). L'écran (`next start`) n'écoute que sur l'adresse tailnet du VPS, lue au démarrage par
`lancer-ecran.sh`, qui refuse toute adresse hors de `100.64.0.0/10` ; le relevé tourne par un timer à 06:00, heure de
Paris (`Persistent=true`), puis `pnpm base:copier` écrit une copie cohérente de la base (`VACUUM INTO`,
`COCKPIT_COPIE_DB`). La sauvegarde : la chaîne de sauvegarde de l'app laisse sur le VPS un reçu en `clé=valeur` après
chaque tirage du NAS ; une unité `.path` en fait une copie lisible (lue sous l'utilisateur de la sauvegarde,
`copier-recu.sh`), que `src/data/sources/sauvegarde.ts` lit (`COCKPIT_RECU_SAUVEGARDE`, version personnelle seulement :
`sourceReelleDuMode`). Le relevé garde le reçu (`sauvegarde`, migration du lot 9, SQL dans `src/data/depot-sauvegarde.ts`) ;
`src/services/sauvegarde.ts` donne la date du dernier fichier écrit sur le NAS, même quand le dernier tirage n'a rien
écrit, et `carte-sauvegarde.tsx` l'affiche. `pnpm releve:historique` est refusé en version personnelle.

## Commandes

```bash
pnpm install
pnpm dev            # http://127.0.0.1:3000, sur la machine seulement (démonstration, sauf COCKPIT_MODE=personnel)
pnpm build
pnpm lint           # ESLint 10 : règles Next + les règles d'import des trois couches
pnpm test           # Vitest, passage unique
pnpm test _test/data/schema.test.ts   # un seul fichier
pnpm test -t "est vide au départ"      # par nom de test
pnpm --silent releve                  # le relevé, réponse en JSON (sans --silent, pnpm écrit une ligne avant)
pnpm --silent releve:historique       # 90 jours de relevés fictifs, dans une base vide seulement
pnpm verifier:role                    # lot 6, sur la vraie base : les essais du rôle (refusée / acceptée)
pnpm verifier:releve                  # lot 6, sur la vraie base : le dernier relevé contre des comptes faits à la main
pnpm appstore:demander                # lot 7, une fois : la demande de rapports continue d'App Store Connect (clé Admin)
pnpm verifier:appstore                # lot 7 : l'état et la forme de la lecture d'App Store Connect, jamais une valeur
pnpm verifier:googleplay              # lot 8 : chaque étape de la lecture de Google Play et sa forme, jamais une valeur
pnpm --silent base:copier             # lot 9 : une copie cohérente de la base dans COCKPIT_COPIE_DB (après le relevé)
```

`pnpm releve` lit `.env.local` s'il existe, ouvre la base de `COCKPIT_DB_URL` (par défaut `file:data/cockpit.db`),
applique les migrations et lance le relevé. Code de sortie 1 seulement si le relevé n'a pas pu tourner ; un échec de source se lit dans le JSON.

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
- Un seul pilote libsql pour les deux bases : un fichier SQLite (client natif) ou une adresse Turso (client web),
  selon `COCKPIT_DB_URL`. Les migrations sont numérotées dans `src/data/schema.ts` (version dans la table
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
