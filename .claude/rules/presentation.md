---
paths:
  - "src/app/**"
  - "src/components/**"
  - "src/cli/**"
  - "_test/app/**"
  - "_test/components/**"
  - "_test/cli/**"
---

# Couche présentation

L'écran (`src/app/`, `src/components/`) et les commandes (`src/cli/` : le relevé, le générateur du jeu fictif). Les
commandes sont une seconde porte d'entrée : mêmes règles d'accès (services seulement) ; les règles de style ne
concernent que l'écran.

## Règles

- **N'appelle que la couche service**, par les services prêts à l'emploi de `src/services/container.ts`. Jamais
  d'import de `src/data/`, ni d'accès à la base du cockpit ou à une source (base de l'app, App Store Connect, Play
  Console). L'écran ne lit que des relevés déjà écrits ; « Relever maintenant » est une Server Action qui appelle le
  service du relevé.
- **Aucun calcul.** Ni taux, ni part, ni manque, ni cumul, ni tri métier dans un composant : l'écran affiche ce que
  le service renvoie. Mettre un nombre en forme (séparateur, `%`, date en français) est de la présentation ; le
  calculer n'en est pas.
- **Un chiffre ne s'affiche jamais nu.** L'en-tête de l'écran dit la date du dernier relevé ; une carte ne parle de
  sa provenance qu'en cas d'incident (« non branché », « en échec depuis … »). Un chiffre approché porte le mot
  « approché ». Une source absente ne s'affiche jamais comme `0`. Chaque état a son rendu dans le composant `Chiffre`
  ou dans `EtatDegrade`, le même partout.
- **Composants du design system seulement** : `src/components/ui/` (shadcn), et les graphiques à partir de shadcn
  charts. Pas de `<button>`, `<input>`, `<select>`, `<textarea>` ni `<table>` nu hors de `ui/`. Un composant manquant
  s'ajoute avec `pnpm dlx shadcn@latest add <nom>`, puis s'ajuste au thème.
- **Aucune couleur en dur, graphiques et carte compris.** Les couleurs viennent des jetons de `globals.css`, dont la
  palette des graphiques (`--chart-*`) et les états d'un chiffre. Une bibliothèque qui attend une couleur en
  JavaScript (série d'un graphique, point de la carte) la reçoit en `var(--…)` ou lue dans le jeton, jamais écrite
  dans le code. Interdits : les codes couleur (`#…`, `rgb()`, `oklch()`) hors de `globals.css`, la palette brute de
  Tailwind (`bg-blue-600`, `text-gray-500`, `bg-white`).
- **Polices du thème** : `font-heading` (Archivo) pour les titres, `font-sans` (Inter) pour le texte,
  `font-chiffre tabular-nums` (Archivo, chiffres tabulaires) pour les chiffres. Les tailles du design system qui
  manquent à Tailwind sont des jetons du thème : `text-chiffre` (34), `text-titre` (27), `text-feuille` (22).
- **Style par les classes Tailwind seulement** : pas d'autre feuille que `globals.css`, pas de CSS modules, pas de
  `style` (sauf une valeur calculée à l'exécution), pas de `@apply` hors de `globals.css`. Classes conditionnelles
  avec `cn()` de `@/lib/utils`. L'échelle du thème d'abord ; une valeur entre crochets seulement si l'échelle n'a pas
  d'équivalent, jamais pour une couleur. Tailwind 4 se configure dans `globals.css` (`@theme`), sans
  `tailwind.config.js`.
- **Lisible sur le téléphone** : chaque écran tient à 360 px de large sans défilement horizontal ; un tableau ou un
  graphique trop large se replie, il ne déborde pas.
- **La maquette validée fait foi** (`docs/designs/lot-N.html`). Un écart voulu se signale.
- **La commande du relevé** répond en JSON et affiche, pour chaque source, relevée, non branchée ou en échec avec son
  message. Un échec de source ne la fait pas échouer : elle ne sort en erreur que si elle n'a pas pu tourner
  (configuration illisible, base du cockpit injoignable).

## Comment vérifier

1. `pnpm lint` passe : `no-restricted-imports` refuse tout import de `src/data/` depuis la présentation.
2. Aucun code couleur hors du thème (doit ne rien renvoyer) :
   `rg -n "#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|oklch\(" src/app src/components -g "!src/app/globals.css" -g "!src/components/ui/**"`
3. Aucune classe de la palette brute de Tailwind (doit ne rien renvoyer) :
   `rg -n "\b(bg|text|border|ring|fill|stroke|outline|from|via|to|decoration|shadow)-(white|black|(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})\b" src/app src/components -g "!src/components/ui/**"`
4. Aucun contrôle natif hors du design system (doit ne rien renvoyer) :
   `rg -n "<(button|input|select|textarea|table)[\s>]" src/app src/components -g "!src/components/ui/**"`
5. Les imports internes ne viennent que de `@/services/`, `@/components/` et `@/lib/utils` :
   `rg -n "from \"@/" src/app src/components src/cli -g "!src/components/ui/**"`
6. Pas d'autre feuille de style que le thème (doit ne rien renvoyer) :
   `git ls-files "src/**/*.css" | grep -vx "src/app/globals.css"`
7. Pas d'attribut `style` (chaque résultat doit être une valeur calculée à l'exécution) :
   `rg -n "style=\{" src/app src/components -g "!src/components/ui/**"`
8. Captures de l'écran réel, sur le jeu fictif, à 360 px et en largeur PC, posées à côté de la maquette.
