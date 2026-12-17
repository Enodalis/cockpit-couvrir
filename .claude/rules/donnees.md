---
paths:
  - "src/data/**"
  - "_test/data/**"
---

# Couche données

La base du cockpit et les lecteurs des sources (`src/data/`).

## Règles

- **Seule couche qui parle à une base ou au réseau.** Le driver (`@libsql/client` : SQLite sur le VPS, Turso pour la
  démonstration), les migrations, le client de la base de l'app, les appels à App Store Connect et à la Play Console
  vivent uniquement dans `src/data/`. Passer de SQLite à Turso ne modifie que ce dossier.
- **Interfaces et implémentations** : le dépôt du cockpit et chaque source exposent une interface, avec une vraie
  implémentation et une factice (en mémoire, ou le jeu fictif de `src/data/fictif/`). Seul `container.ts` importe
  une implémentation.
- **Lecture seule sur l'app.** Le lecteur de la base de l'app (`src/data/sources/`) se connecte avec le rôle du
  cockpit, jamais avec le rôle de la sauvegarde ni la clé de service. Il n'émet que des `select`, nomme ses colonnes
  (jamais `select *`), ne lit que les tables utiles et jamais une adresse e-mail.
- **Les clés se lisent dans l'environnement, ici seulement** : connexion à la base de l'app, clé App Store Connect,
  compte de service Google, jeton Turso. Aucune valeur par défaut dans le code ; une variable absente rend la source
  « non branchée ». `.env.example` liste chaque variable, sans valeur.
- **La base du cockpit ne garde que des agrégats** : comptes, répartitions, points par commune (code INSEE, centre de
  la commune, nombre de lieux), relevés datés, états des sources. Aucune colonne qui désigne un utilisateur : ni
  identifiant de compte, de cheval, de couverture ou de lieu, ni e-mail, ni nom de personne ou de cheval (le nom d'une
  commune, celui d'un point de la carte, est admis).
- **Les relevés s'ajoutent, ils ne se remplacent pas** : deux relevés le même jour restent en base, le choix du
  dernier est une règle de service. Les erreurs de l'app sont recopiées en agrégats à chaque relevé, pour survivre
  à leur effacement au bout de 15 jours.
- **Migrations numérotées**, communes à SQLite et à Turso : on en ajoute une, on ne modifie jamais une migration
  livrée.
- **Aucune règle de calcul**, et aucun import des couches au-dessus (`src/services/`, `src/app/`, `src/components/`,
  `src/cli/`).
- **Tests sans réseau** : un lecteur se teste avec un `fetch` ou un client factice, sur des réponses fictives rangées
  dans `_test/fixtures/` ; le dépôt se teste sur une base SQLite en mémoire. Les fichiers de base (`*.db`,
  `*.sqlite*`) ne sont jamais versionnés.

## Comment vérifier

1. `pnpm test` passe, y compris les tests de dépôt et de lecteurs.
2. Aucun driver ni client de source hors de `src/data/` (doit ne rien renvoyer) :
   `rg -n "from \"(@libsql/client[^\"]*|better-sqlite3|node:sqlite|pg|postgres|@supabase/[^\"]+|googleapis|@googleapis/[^\"]+|jose|jsonwebtoken)\"" src -g "!src/data/**"`
3. Aucun appel réseau hors de `src/data/` (doit ne rien renvoyer) : `rg -n "\bfetch\(" src -g "!src/data/**"`
4. Aucune variable d'environnement lue hors de `src/data/` et de `container.ts` (doit ne rien renvoyer) :
   `rg -n "process\.env" src -g "!src/data/**" -g "!src/services/container.ts"`
5. Pas d'import des couches au-dessus (doit ne rien renvoyer) : `rg -n "from \"@/(services|app|components|cli)" src/data`
6. Lecture seule sur l'app (doit ne rien renvoyer) :
   `rg -n -i "\b(insert|update|delete|upsert|merge|alter|drop|truncate|grant)\b|select \*|email" src/data/sources`
7. Schéma sans identifiant d'utilisateur (doit ne rien renvoyer) :
   `rg -n -i "(compte|utilisateur|user|cheval|couverture|lieu)_id|email|prenom|nom_(du_)?(cheval|compte|utilisateur)" src/data/schema.ts`
8. Aucun fichier de base suivi par git (doit ne rien renvoyer) : `git ls-files | grep -E "\.(db|sqlite)"`
