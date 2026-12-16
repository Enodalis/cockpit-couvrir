---
name: lot
description: Traiter un lot de docs/lots.md selon le process du projet : design des écrans dérivé du design system et validé, plan validé, TDD, preuves, puis proposition de PR. Utiliser quand l'utilisateur tape « /lot N » ou demande de traiter un lot.
---

# lot · notre façon de développer un lot

Ce skill définit le process du projet. Il s'applique à chaque lot, sans le redire.
Argument : le numéro du lot ($ARGUMENTS).

## 1. Préparer
- Travaille sur la branche dev, à jour avec main : `git checkout dev && git pull origin main`.
- Lis le lot $ARGUMENTS dans docs/lots.md, puis docs/INTENT.md, docs/design-system.md et les règles de
  .claude/rules/.

## 2. Designer les écrans du lot, puis attendre ma validation
- Le design system (`docs/design-system.md`) fait foi. Lis aussi les designs des lots déjà livrés
  (`docs/designs/`) : un écran du lot prolonge les leurs, il ne les contredit pas.
- Pour chaque écran de la ligne « Écrans à designer » du lot : une maquette HTML statique, dans
  `docs/designs/lot-$ARGUMENTS.html`, qui n'emploie que les jetons et les composants du design system.
  - Données du **jeu fictif** uniquement, jamais de chiffre réel.
  - Chaque état cité par le lot ou par le design system (vide, approché, source non branchée, en échec, relevé
    en retard…), côte à côte.
  - Deux largeurs : PC, et téléphone (S21 FE, 360 px de large).
- Les composants viennent de shadcn (`src/components/ui/`, ajout par `pnpm dlx shadcn@latest add <nom>`),
  habillés par les jetons du design system. La maquette nomme le composant shadcn de chaque élément.
- **Rien hors du design system.** Un jeton, un composant ou un motif qui manque ne s'improvise pas : signale-le,
  propose l'ajout (ce qu'il est, pourquoi l'existant ne suffit pas) et je tranche. Un ajout validé entre dans
  `docs/design-system.md`, dans ce lot.
- Ouvre la maquette dans le navigateur pour me la montrer.
- STOP : attends ma validation du design avant de planifier. Ce que je corrige se reporte dans la maquette.
- Un lot sans écran (la ligne « Écrans à designer » est absente) : dis-le et passe au plan.

## 3. Planifier, puis attendre ma validation
- Les tâches, couche par couche : présentation, service, données.
- La présentation suit la maquette validée : pour chaque écran, les composants employés.
- Pour chaque critère d'acceptation : le ou les tests qui le prouvent, et la couche testée.
- Si un critère est flou ou impossible à tester, signale-le.
- STOP : attends ma validation du plan et des critères avant d'écrire.

## 4. Exécuter en TDD
- Écris d'abord les tests. Ils couvrent les trois couches : service, présentation, données.
- Lance `pnpm test` : ils échouent. Garde cette sortie rouge.
- Écris le code, couche par couche, jusqu'à ce que `pnpm test` passe.
- Un seul commit pour le lot : `feat(lot-$ARGUMENTS): <titre du lot>`.

## 5. Vérifier
- `pnpm test` et `pnpm lint` passent en entier.
- Chaque critère a son test.
- La sortie rouge a été vue avant le code.
- Les règles de .claude/rules/ sont respectées.
- **L'écran est conforme à la maquette validée** : capture de l'écran réel, sur le jeu fictif, aux deux
  largeurs, posée à côté de la maquette. Tout écart est corrigé, ou signalé s'il est voulu.

## 6. Ouvrir la PR
- Une fois tous les tests verts, ouvre la PR de dev vers main (`gh pr create`) et donne-moi le lien.
- Dans le corps : les critères cochés, le test de chaque critère, la sortie rouge puis la sortie verte de
  `pnpm test`, le lien vers la maquette et les captures de l'écran réel.

## Nomenclature des commits
- `feat(lot-N): <titre du lot>` : un lot.
- `fix(lot-N): <ce qui est corrigé>` : une correction.
- `design(lot-N): <quoi>` : une maquette validée, ou un ajout au design system.
- `chore: <quoi>` : mise en place, outillage.
- `docs: <quoi>` : documentation.

## Règles
- Ne sors pas du lot. Une idée hors lot : signale-la, ne la code pas.
- Ne sors pas du design system. Un manque se propose, il ne s'improvise pas.
- Aucune donnée réelle dans le dépôt : ni dans une maquette, ni dans un test, ni dans une fixture.
- Ne fusionne jamais : la fusion est à moi.
