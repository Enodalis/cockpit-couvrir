---
paths:
  - "src/services/**"
  - "_test/services/**"
---

# Couche service

Règles de calcul et orchestration du relevé (`src/services/`).

## Règles

- **Porte toutes les règles de calcul**, et aucune ne vit dans la présentation ni dans la couche données :
  - les manques : chevaux qui ont eu au moins un manque sur la période, et ceux qui en ont un au dernier relevé ;
    chaque sorte comptée à part (grammage, liner, imperméable, couvre-cou) ; le manque de grammage réparti par
    grammage ;
  - la couverture usée sans remplaçante équivalente (même grammage, même type, même imperméabilité, ni usée ni
    retirée ; le couvre-cou amovible et la grande amplitude ne comptent pas) ;
  - le rythme d'ajout (comptes inscrits depuis plus de 7 jours), le taux d'inscription, la conversion de la fiche,
    les actifs approchés ;
  - l'évolution sur 7, 30 ou 90 jours : un jour compte une fois, avec son dernier relevé ; l'historique commence au
    premier relevé connu ;
  - l'état de chaque source : à jour, non branchée, en échec depuis …, en retard.
- **Fonctions pures** : ni React, ni Next, ni driver, ni `fetch`, ni `process.env`. La date du jour et la période
  arrivent en paramètre : jamais `new Date()` ni `Date.now()` dans une règle. La date du jour vient de
  `src/lib/horloge.ts`, branchée par `container.ts`.
- **Un chiffre porte sa provenance** : le service renvoie chaque chiffre avec sa valeur ou son absence, la date de son
  relevé, sa source et sa nature (exact, ou approché avec la mention à afficher). Une absence n'est jamais un `0`.
- **Le relevé isole ses sources** : chaque source est relevée à part ; l'échec de l'une est enregistré (source, date,
  message) et n'empêche pas les autres. Une source sans accès configuré est « non branchée », pas « en échec ».
- **Le relevé n'écrit que des agrégats** : les lignes lues dans la base de l'app restent en mémoire le temps du
  calcul. Ce qui part vers la couche données ne contient ni identifiant de compte, de cheval ou de couverture, ni
  e-mail, ni nom.
- **Les dépendances sont injectées** : dépôt du cockpit, sources et horloge sont reçus en paramètre
  (`creerServiceReleve({ depot, sources, horloge })`). Un service n'importe de `src/data/` que des types
  (`import type`).
- **Un seul point de branchement : `src/services/container.ts`.** Seul fichier de service qui importe une
  implémentation ; il choisit entre les vraies sources et le jeu fictif, et ne contient aucune règle.
- **Tests écrits avant le code**, dans `_test/services/` (`src/services/xxx.ts` → `_test/services/xxx.test.ts`). On
  voit d'abord le test échouer pour la bonne raison (résultat faux ou fonction absente, pas une erreur d'import).
  Dépôts et sources en mémoire, jamais le réseau. Un critère d'acceptation qui touche une règle donne au moins un
  test, nommé d'après le critère.

## Comment vérifier

1. `pnpm test` passe.
2. Chaque module de service, sauf `container.ts`, a son test (doit ne rien afficher) :
   `for f in src/services/*.ts; do case $f in */container.ts) ;; *) t="_test/services/$(basename "${f%.ts}").test.ts"; [ -f "$t" ] || echo "sans test : $f";; esac; done`
3. Ni React, ni Next, ni implémentation de données hors de `container.ts` (doit ne rien renvoyer) :
   `rg -n -P "from \"(react|next)|^import (?!type ).*\"@/data" src/services -g "!container.ts"`
4. Ni horloge, ni réseau, ni environnement dans les règles (doit ne rien renvoyer) :
   `rg -n "new Date\(\)|Date\.now\(\)|\bfetch\(|process\.env" src/services -g "!container.ts"`
5. Test d'abord : le compte rendu montre la sortie rouge du nouveau test avant le code, puis la sortie verte.
