# Demande au dépôt `app-couvertures` · le rôle en lecture seule du cockpit

> Prérequis du lot 6 du cockpit (`docs/lots.md`). À traiter **dans `app-couvertures`, par son propre pipeline**
> (`/ztp-flow` ou `/ztp-intent`) : ce dépôt n'accepte de changement que par ses commandes `/ztp-*`.
> Ce texte décrit le besoin ; la story, son plan et sa migration appartiennent à `app-couvertures`.

## La forme livrée (story s29 de `app-couvertures`, en production le 16/12/2026)

La demande est servie sous une autre forme que les droits par colonne décrits plus bas, pour le même résultat :

- **Le rôle `cockpit_lecture`**, sans mot de passe dans la migration (posé à la main par la propriétaire), limité à
  deux connexions, avec `default_transaction_read_only = on` (une seconde ceinture : la barrière, ce sont les droits).
- **Quinze vues dans un schéma dédié `cockpit`**, une par table de la liste, chacune limitée aux colonnes demandées :
  `cockpit.users`, `cockpit.chevaux`, `cockpit.jetons_notifications`, `cockpit.envois_notifications`,
  `cockpit.evaluations`, `cockpit.ecarts_au_conseil`, `cockpit.etat_porte`, `cockpit.couvertures`, `cockpit.liners`,
  `cockpit.recommandations`, `cockpit.lieux`, `cockpit.erreurs_app`, `cockpit.meteo_receptions`, `cockpit.job`,
  `cockpit.job_run_details`. Les vues lisent toutes les lignes ; le schéma `cockpit` n'est pas exposé par l'API.
- **Le rôle ne lit que ces vues** (`usage` sur `cockpit`, `select` sur les quinze) : aucun droit sur `public`, `auth`,
  `cron`, donc ni `auth.users.email` ni aucune autre colonne. S'y ajoute `pg_database_size(current_database())`.
- **Risque résiduel, accepté côté app** : comme tout rôle de Supabase, il hérite de `PUBLIC` quelques écritures hors
  des données de l'app (tables temporaires, gros objets, file de `pg_net`). Le lecteur du cockpit ouvre chaque relevé
  dans une transaction `read only`, qui les refuse aussi.
- **La connexion** : la chaîne du pooler de Supabase (mode session), dans `COCKPIT_APP_DB_URL`, sur le VPS seulement.

Le lecteur du cockpit (`src/data/sources/`) ne lit donc que le schéma `cockpit`, jamais `public`, `auth` ni `cron`.

## Le besoin (la demande d'origine)

Le cockpit (dépôt `cockpit-couvrir`) relève chaque jour des **comptes agrégés** sur la base Supabase de l'app :
audience, monétisation, santé technique. Il lui faut un rôle Postgres **dédié, en lecture seule**, qui ne lit que
les colonnes listées ci-dessous et **jamais une adresse e-mail**. Le rôle de la sauvegarde (`sauvegarde_lecture`)
n'est pas réutilisé : il lit tout, e-mails compris.

## Ce que le rôle lit, colonne par colonne

| Table | Colonnes |
|---|---|
| `auth.users` | `id`, `created_at` — **aucune autre**, jamais `email` |
| `public.chevaux` | `id`, `user_id`, `mode_de_vie`, `coupe` |
| `public.jetons_notifications` | `user_id`, `actives` |
| `public.envois_notifications` | `id`, `user_id`, `groupe`, `reel`, `passe_le` |
| `public.evaluations` | `id`, `user_id`, `confort`, `repondu_le` |
| `public.ecarts_au_conseil` | `id`, `user_id`, `motif`, `repondu_le` |
| `public.etat_porte` | `id`, `user_id`, `origine`, `porte_le` |
| `public.couvertures` | `id`, `user_id`, `grammage`, `polaire`, `type`, `impermeable`, `usee`, `retiree_le`, `marque`, `cree_le` |
| `public.liners` | `id`, `user_id`, `couverture_id`, `grammage`, `retiree_le` |
| `public.recommandations` | `id`, `user_id`, `cheval_id`, `jour_vise`, `calculee_le`, `ce_que_l_app_dit` |
| `public.lieux` | `id`, `user_id`, `code_insee`, `nom`, `latitude`, `longitude` |
| `public.erreurs_app` | `recu_le`, `version_app`, `plateforme`, `origine` — jamais `user_id`, `message`, `pile`, `route` |
| `public.meteo_receptions` | `statut`, `origine`, `demandee_le` |
| `cron.job` | `jobid`, `jobname`, `schedule`, `active`, `command` |
| `cron.job_run_details` | `jobid`, `status`, `start_time`, `end_time` |

S'y ajoute `pg_database_size(current_database())`, qui ne demande que le droit de connexion.

## Les contraintes

- **Lecture seule** : aucun `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, aucune fonction d'écriture.
- **Droits par colonne** (`GRANT SELECT (colonnes) ON …`), `USAGE` sur les schémas `public`, `auth` et `cron`, rien
  d'autre.
- **RLS** : les tables de l'app ont la RLS activée, avec des politiques « au propriétaire ». Le rôle doit pouvoir
  lire toutes les lignes des tables listées (des politiques `FOR SELECT TO <rôle> USING (true)`, ou un autre moyen
  que la story choisira) sans rien ouvrir de plus.
- **Aucun mot de passe dans la migration** : le rôle est créé sans, et la propriétaire pose le mot de passe à la main
  dans le SQL Editor de Supabase (`ALTER ROLE … WITH LOGIN PASSWORD '…'`), généré par son gestionnaire de mots de
  passe.
- La connexion passe par le pooler de Supabase (`<rôle>.<référence du projet>`).

## Les critères d'acceptation (repris du lot 6 du cockpit)

- Une écriture par le rôle du cockpit est refusée par la base.
- Une lecture de `auth.users.email` (ou de toute colonne non listée) par ce rôle est refusée.
- Le rôle lit bien chaque colonne listée, sur toutes les lignes.

## Ce que ça change pour l'app

Rien pour l'app installée : **aucun build, aucune mise à jour sur les magasins**. C'est une migration de base,
appliquée en production par `supabase db push`, une commande de production que le pipeline de `app-couvertures`
soumet à la confirmation de sa propriétaire.
