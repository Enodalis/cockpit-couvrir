# Demande au dépôt `app-couvertures` · le rôle en lecture seule du cockpit

> Prérequis du lot 6 du cockpit (`docs/lots.md`). À traiter **dans `app-couvertures`, par son propre pipeline**
> (`/ztp-flow` ou `/ztp-intent`) : ce dépôt n'accepte de changement que par ses commandes `/ztp-*`.
> Ce texte décrit le besoin ; la story, son plan et sa migration appartiennent à `app-couvertures`.

## Le besoin

Le cockpit (dépôt `cockpit-couvrir`) relève chaque jour des **comptes agrégés** sur la base de l'app : audience,
monétisation, santé technique. Il lui faut un rôle Postgres **dédié, en lecture seule**, qui ne voit que ce dont ces
comptes ont besoin et **jamais une adresse e-mail**. Aucun rôle existant n'est réutilisé.

## La forme livrée

- **Un rôle en lecture seule**, sans mot de passe dans la migration (la propriétaire le pose à la main), avec peu de
  connexions et la lecture seule par défaut.
- **Des vues limitées**, dans un schéma dédié `cockpit` : chacune ne montre que les colonnes utiles au cockpit. Le rôle
  ne lit que ces vues ; il n'a aucun droit sur les tables de l'app. Aucune vue n'a de colonne d'e-mail.
- **Le lecteur du cockpit** (`src/data/sources/`) ne lit que le schéma `cockpit`, dans une transaction en lecture
  seule ; la connexion n'est configurée que sur le VPS.

## Les critères d'acceptation (repris du lot 6 du cockpit)

- Une écriture par le rôle du cockpit est refusée par la base.
- Une lecture d'une adresse e-mail par ce rôle est refusée, et aucune vue du schéma `cockpit` n'en contient.
- Le rôle lit bien chaque vue, sur toutes les lignes.

## Ce que ça change pour l'app

Rien pour l'app installée : **aucun build, aucune mise à jour sur les magasins**. C'est une migration de base,
appliquée en production par `supabase db push`, une commande de production que le pipeline de `app-couvertures`
soumet à la confirmation de sa propriétaire.
