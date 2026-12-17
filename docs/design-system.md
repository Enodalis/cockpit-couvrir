# Design system · « Avant le jour »

## Principe

Sombre, monochrome. **La couleur est réservée à la donnée.** Un seul thème : le sombre.

---

## Jetons

### Couleurs

| Jeton | Valeur | Rôle |
|---|---|---|
| `nuit` | `#131922` | Le fond. Bleu nuit, jamais noir |
| `nuit-haute` | `#1B242F` | Surface soulevée : feuilles, champs, blocs d'état |
| `nuit-carte` | `#1B242F` | Fond d'une carte. Même valeur que `nuit-haute`, déclarée à part |
| `nuit-trait` | `#2A3644` | Filets, bordures, séparateurs |
| `nuit-survol` | `#222D39` | Fond d'un élément survolé : carte de chiffre, rangée de tableau, colonne d'un graphique en barres. Jamais un état |
| `foin` | `#EDE4D2` | Texte principal et action principale. Blanc chaud, jamais pur |
| `brume` | `#96A3AF` | Texte secondaire |
| `erreur` | `#F47C74` | Le message d'un champ manquant ou faux, et lui seul |

**Contrastes** (WCAG 2.x) : `foin`/`nuit` 13,98:1 · `brume`/`nuit` 6,85:1 · `erreur`/`nuit` 6,71:1 ·
`brume`/`nuit-survol` 5,43:1 · `foin`/`nuit-survol` 11,07:1.

### L'échelle d'état

Cinq couleurs. Elles disent un **état de confort thermique**, et rien d'autre (lot 11 : la palette des séries a ses
propres valeurs).

| État | Jeton | Valeur | Lecture | Contraste sur `nuit` |
|---|---|---|---|---|
| Froid | `froid` | `#4A7FB8` | à changer | 4,22 |
| Tiède | `tiede` | `#9CC8E6` | à surveiller | 9,93 |
| Adapté | `adapte` | `#E4DAC6` | rien | 12,73 |
| Bien chaud | `bien-chaud` | `#E6C85A` | à surveiller | 10,74 |
| Trop chaud | `trop-chaud` | `#D9614A` | à changer | 4,84 |

- Se lit « foncé = à changer, pâle = à surveiller, le beige au milieu ».
- Quand elles disent un état : **sans état, aucune couleur**.
- Deux zones voisines se distinguent par la teinte et le filet, pas par la luminance : c'est le repère et le
  texte qui disent l'état.
- **Aucune zone ne porte de texte** : le texte est à côté, en `foin` ou `brume`.

### La palette des séries

Dans un graphique, quatre jetons disent **quelle série**. Depuis le lot 11, ils ont leurs propres valeurs, détachées
de l'échelle d'état : une série ne se lit plus comme « bien chaud » ou « trop chaud ». Seul `serie-1` garde la valeur
de `froid` (le seul bleu qui passe, et la couleur d'une série seule sur tout l'écran).

| Ordre | Jeton | Valeur |
|---|---|---|
| 1 | `serie-1` | `#4A7FB8` |
| 2 | `serie-2` | `#C69612` |
| 3 | `serie-3` | `#C24838` |
| 4 | `serie-4` | `#36B3A2` |
| au-delà | « Autres » : `brume` | `#96A3AF` |

- **Ordre fixe**, attribué dans l'ordre, jamais en boucle. **La couleur suit l'entité, jamais son rang** : une série
  garde sa couleur quand une autre disparaît, et une entité qui revient dans plusieurs graphiques y a partout la même
  (les plateformes : iOS `serie-1`, Android `serie-2`, web `serie-3`).
- **Une seule série** : `serie-1`, sans légende ; le titre la nomme.
- **Quatre séries au plus** ; au-delà, les plus petites se regroupent en « Autres ».
- Un graphique d'**états de confort** (évaluations, écarts au conseil) emploie l'échelle d'état avec son sens : chaque
  couleur y est un cran, « Autre » y est en `brume`.
- **Validée** (`validate_palette.js --mode dark --surface #1B242F --pairs all`, skill dataviz) : clarté OKLCH entre
  0,48 et 0,70, chroma ≥ 0,10, pire paire pour un œil daltonien ΔE 14,0 (deutan, `serie-2`/`serie-3`), en vision
  normale ΔE 16,5 (`serie-1`/`serie-4`), contraste ≥ 3:1 sur `nuit-carte` ; entre voisines (barres de catégories), daltonisme ΔE 14,0, vision normale
  ΔE 19,3. L'ancienne palette (les couleurs d'état)
  échouait : `bien-chaud` et `tiede` trop clairs, `tiede` trop gris ; foncer `bien-chaud` dans la bande le confondait
  avec `trop-chaud` (ΔE 14,6 < 15).

### La rampe

Cinq jetons disent **quel rang dans un ordre** : une grandeur ordonnée dont chaque valeur garde toujours son pas (le
grammage d'une couverture). Une seule teinte, violette : ni une série, ni un état.

| Pas | Jeton | Valeur |
|---|---|---|
| 1 | `rampe-1` | `#694B96` |
| 2 | `rampe-2` | `#8668B6` |
| 3 | `rampe-3` | `#A388D2` |
| 4 | `rampe-4` | `#C0ABE9` |
| 5 | `rampe-5` | `#DDCFFA` |

- Du plus petit, sombre, au plus grand, clair. **Les grammages** : 0–50 g `rampe-1`, 100–150 g `rampe-2`, 200–250 g
  `rampe-3`, 300–350 g `rampe-4`, 400 g et plus `rampe-5` ; un grammage a le même pas dans tous les graphiques. Une
  catégorie hors de l'ordre (la polaire, sans grammage) est en `brume`.
- Jamais pour un rang qui change (la dernière version, le premier du classement) : la couleur suivrait le rang, pas
  la chose.
- **Validée** (`validate_palette.js --ordinal --mode dark --surface #1B242F`) : une teinte (écart 1°), clarté
  croissante, pas ≥ 0,06, le pas le plus sombre à 2,27:1 sur `nuit-carte`.

### Couleurs de donnée — teintes de couverture

Réservées au dessin d'une couverture : jamais une encre, un fond ou un état.

| Couleur | Jeton | Valeur |
|---|---|---|
| Noire | `couv-noir` | `#23272E` |
| Blanche | `couv-blanc` | `#FFFFEF` |
| Bleu marine | `couv-bleu-marine` | `#161D40` |
| Bleue | `couv-bleu` | `#0077C7` |
| Grise | `couv-gris` | `#4D5054` |
| Verte | `couv-vert` | `#0F3319` |
| Rouge | `couv-rouge` | `#9C0000` |
| Bordeaux | `couv-bordeaux` | `#551428` |
| Marron | `couv-marron` | `#45301F` |
| Violette | `couv-violet` | `#45006B` |

La couleur « Autre » n'a pas de jeton : le dessin se trace en contour seul, en `brume`.

### Typographie

| Rôle | Face | Usage |
|---|---|---|
| Chiffres et titres | **Archivo** 600/700, `letter-spacing` −0,02 à −0,04em | Chiffres, titres, libellés de bouton. **Toujours `tabular-nums`** |
| Texte et interface | **Inter** 400/500/600 | Tout le reste |

- **Échelle** : 34 / 27 / 22 / 18 / 16 / 14 / 12 px.
- Corps de texte **16 px minimum**.
- Libellés en capitales : 12 px, `letter-spacing` 0,16em.
- La taille de police du système est respectée.

### Espacements, rayons, cibles

- **Espacements** : multiples de 4, échelle `4 · 8 · 12 · 16 · 24 · 32 · 48`. Dans le doute, le plus grand.
- **Rayons** : `8` boutons et champs · `10` cartes et blocs · `22` feuilles modales · `999` pastilles.
- **Cibles** : 52 px de haut pour l'action principale, 44 px minimum pour le reste, 12 px minimum entre deux
  cibles.
### Grille

- **Téléphone (moins de 640 px)** : une seule colonne, marge latérale 16. Largeur minimale 320 px.
- **PC (640 px et plus)** : les chiffres d'un bloc en grille de **trois colonnes**, 16 entre deux ; un graphique
  prend toute la largeur du bloc ou la moitié. Marge latérale 32, contenu borné à 1 200 px.
- **Les chiffres se regroupent par thème**, sous un `SurTitre` de groupe. Un groupe commence toujours une ligne :
  les colonnes restent alignées d'une ligne à l'autre, et un groupe incomplet laisse sa place vide.
- La grille se replie sans rien réordonner.

### Emploi des jetons

Un composant se décrit **en jetons, jamais en valeurs**.

---

## La bande d'état

L'axe n'est **pas** une température : c'est un **ordre de cinq états**, et la largeur d'une zone est la
tolérance qu'on lui accorde.

| Zone | Largeur | Centre du repère |
|---|---|---|
| Froid | 15 % | 7,5 % |
| Tiède | 19 % | 24,5 % |
| Adapté | 25 % | 46,5 % |
| Bien chaud | 25 % | 71,5 % |
| Trop chaud | 16 % | 92 % |

- La **zone sûre** (adapté + bien chaud, de 34 % à 84 %) est cerclée d'un filet couleur fond.
- **Le repère est un triangle**, jamais un trait, et se pose **toujours au centre de sa zone**.
- **La bande ne remplace jamais le texte** : l'état est toujours écrit à côté.

**`BandeConfort`** : la bande pleine largeur, 60 px de haut, avec son repère.

**`MiniBande`** : la même en petit.
- Bande de 8 px, pleine largeur du contenu, les cinq zones aux largeurs ci-dessus, séparées d'un filet 1 `nuit`,
  bouts arrondis, contour 1 `brume`.
- Au-dessus, un triangle 12 × 8 `foin` pointe vers le bas, au centre de la zone de l'état. Hauteur totale :
  8 (triangle) + 10 (bande et contour).
- Aucun texte sur la couleur ; masquée au lecteur d'écran (le texte dit l'état) ; immobile.
- **Jamais sans état.**

### Identité ≠ état

- **Une bande horizontale colorée appartient à l'échelle d'état, et à elle seule.**
- Les couleurs venues des données (la couleur d'une couverture) vivent **dans un dessin**, jamais en bande.
- Dans une icône d'identité, le dessin porte les couleurs de donnée et le fond porte l'état, présent exactement
  quand la `MiniBande` l'est.

---

## Composants

### Base

| Composant | Usage |
|---|---|
| `Button` | Actions. Variante pleine (`foin`) et variante calme (contour `nuit-trait`) |
| `Input` | Saisie de texte et de nombre |
| `Select` | Choix dans une liste fermée **longue** (quatre valeurs et plus). Jamais pour 2 ou 3 valeurs : `ChoixVisible` |
| `Checkbox` | Case déclarative, dans un formulaire |
| `Radio` | Jamais employé nu : base de `ChoixVisible` |
| `Switch` | Jamais employé nu : base de l'`Interrupteur` |
| `ToggleGroup` | Jamais employé nu : base du sélecteur de période (voir « L'écran du cockpit ») |
| `Modal` | Feuille de bas d'écran |
| `List` | Liste |

### Composants du système

| Composant | Usage |
|---|---|
| `LienTexte` | Action légère en texte souligné |
| `AideChamp` | La règle d'un champ, dite avant la faute |
| `SaisieCode` | Un seul champ pour un code à six chiffres |
| `ChoixVisible` | Un choix à 2 ou 3 valeurs, toutes visibles, le défaut coché |
| `Interrupteur` | Un réglage qui s'allume et se coupe, appliqué sans bouton « Enregistrer » |
| `EtatDegrade` | Bloc d'état : calcul en cours, donnée périmée, source indisponible, hors connexion |
| `FeuilleDeConfirmation` | La feuille d'un geste destructeur |
| `SurTitre` | Le fil de progression d'un parcours, ou le titre d'un groupe de chiffres |
| `Chiffre` | Un chiffre du cockpit, dans sa carte, avec son état |
| `PisteHoraire` | Une série horaire qui défile à l'horizontale |
| `SettingsContainer`, `SettingsItem`, `SettingsParagraphe` | Un bloc de réglages, sa ligne, son texte long |

### `Button` — en cours et désactivé

- **En cours** (attente du serveur) : le bouton garde sa place, sa taille et son libellé, passe à l'opacité 0,4
  et n'est plus pressable. **La raison s'écrit dessous** : Inter 400, 14 px, `brume`, à 8 (« Vérification en
  cours »). Les champs sont gelés, leur valeur conservée. Rien ne bouge. Au-delà d'une dizaine de secondes, la
  phrase change (« Toujours en cours. Le réseau est lent. »).
- **Désactivé** : opacité 0,4, et **une seule raison visible** : la ligne sous le bouton, ou un `EtatDegrade`
  déjà présent au-dessus. Jamais les deux. La réactivation est silencieuse.
- **Ne jamais** : un compte à rebours, un libellé qui change pendant l'attente, un bouton gris sans phrase.

### `Input` — champ en erreur

- La bordure passe de 1 px `nuit-trait` à **2 px `foin`** ; la hauteur ne bouge pas (52 px).
- Le message vient **sous le champ**, à 8, en `erreur`, Inter 500, 14 px. Il dit ce qui ne va pas et comment le
  corriger. Aucune icône.
- Ordre de lecture : **libellé → aide → champ → message**. Le champ est annoncé invalide, le message lui est lié
  comme description. Au retour d'une erreur, le focus revient sur le champ.
- **Quand** : après une soumission ou en quittant le champ, jamais à la première frappe. La valeur saisie reste.
- Le rouge `erreur` n'apparaît que sur un formulaire, jamais sur une bande ni à côté d'un état. Le message
  d'échec **sous un bouton** (aucun champ fautif) reste en `foin`.
- **Ne jamais** : une couleur de l'échelle, un résumé d'erreurs en haut de page, un code serveur brut, un champ
  vidé.

### `LienTexte`

- **Usage** : une action légère, jamais l'action principale d'un écran.
- **Anatomie** : un texte souligné dans une zone pressable. Le soulignement est la marque de pressabilité.
- **Jetons** : texte et soulignement `foin`.
- **Tailles** : Inter 500, 16 px. Zone de touche de 44 px de haut minimum, texte + 8 px de chaque côté, 12 px
  avec la cible voisine. Grandit avec la police, ne se tronque pas.
- **États** : pressé opacité 0,7 · focus contour 3 px `brume` décalé de 2 px · **pas d'état désactivé** : un lien
  indisponible ne s'affiche pas.
- **Ne jamais** : un lien pour un geste qui engage (enregistrer, supprimer, envoyer), deux liens sur la même
  ligne.

### `AideChamp`

- **Usage** : la règle d'un champ, dite **avant** la faute. L'erreur qui suit reprend la même phrase.
- **Anatomie** : une ligne entre le libellé et le champ, déclarée comme description du champ.
- **Jetons et tailles** : `brume`, Inter 400, 14 px. 4 sous le libellé, 8 au-dessus du champ.
- L'aide reste quand l'erreur apparaît.
- **Ne jamais** : une aide en placeholder, une aide qui répète le libellé, une aide de plus d'une ligne à 320 px.

### `SaisieCode`

- **Un seul champ, pas six cases.**
- **Anatomie** : libellé au-dessus, chiffres centrés. Ni case, ni tiret, ni placeholder.
- **Jetons** : surface `nuit-haute`, bordure 1 px `nuit-trait`, chiffres `foin`.
- **Tailles** : Archivo 600, 27 px, `tabular-nums`, `letter-spacing` 0,4em. Hauteur 52 px minimum, pleine largeur.
- **Saisie** : clavier numérique, six caractères au plus, focus à l'ouverture, remplissage automatique du code
  reçu, coller accepté.
- **États** : défaut · focus · en erreur · gelé pendant la vérification.
- Le bouton de confirmation reste actif sous six chiffres : la validation dit qu'il en manque, sous le champ.
- **Ne jamais** : envoyer à la sixième frappe, masquer les chiffres, vider le champ après une erreur.

### `ChoixVisible`

- **Usage** : un choix fermé à 2 ou 3 valeurs dont la bonne réponse n'est pas connue d'avance, avec un défaut
  qui est la valeur de référence. Un seul composant, y compris pour deux valeurs.
- **Anatomie** : le libellé du groupe au-dessus, puis les options **empilées**, une par ligne : un disque à
  gauche, un libellé, une ligne d'aide dessous. Toute la ligne est la cible.
- **Jetons** : disque 20 px, anneau 1 px `nuit-trait` ; sélectionné : anneau `foin` et point central 10 px
  `foin`. Libellé `foin`, aide `brume`. Aucune surface.
- **Tailles** : libellé Inter 500, 16 px ; aide Inter 400, 14 px, à 4. Option de 52 px de haut minimum, pleine
  largeur, remplissage vertical 12, aucun espace entre deux options ; 8 entre le disque et le texte. Le texte
  passe à la ligne, il ne se tronque pas.
- **États** : non coché · sélectionné · pressé 0,7 · focus autour de la ligne entière · désactivé 0,4 sur tout
  le groupe, avec sa raison sous le groupe. Pas d'état « en erreur » : un groupe a toujours une valeur.
- **Le défaut est toujours coché**, à l'ouverture comme après une erreur. Son aide le décrit comme les autres,
  sans l'annoncer comme la référence.
- **Accessibilité** : chaque option est un radio (libellé, aide en description, état coché) ; le groupe est un
  `radiogroup` annoncé avec son libellé.
- **Ne jamais** : un segment horizontal (une seule exception, le sélecteur de période de l'écran du cockpit), une
  feuille pour 2 ou 3 valeurs, un groupe sans valeur cochée, un libellé tronqué, une couleur de l'échelle sur le
  disque.

### `Interrupteur`

- **Usage** : un réglage appliqué sans bouton « Enregistrer ». Jamais dans un formulaire, où le `Checkbox` reste.
- **Anatomie** : 50 × 28, arrondi 999, pouce 22. **Coupé** : fond `nuit-trait`, contour 1 `brume`, pouce `brume`
  à gauche. **Allumé** : fond `foin`, pouce `nuit-haute` à droite.
- **Aucun glissement** : le pouce change de côté d'un coup.
- **La cible est la ligne entière**, 52 de haut au moins.
- **États** : coupé · allumé · désactivé 0,4 avec sa raison · focus autour de la ligne entière.
- **Ne jamais** : le `Switch` nu, un pouce blanc pur, un pouce qui glisse, une couleur de l'échelle.

**La ligne à interrupteur** : dans un `SettingsContainer`, le nom à gauche, l'`Interrupteur` à droite, un
`SettingsParagraphe` 4 dessous. La ligne et sa phrase forment une seule cible, 52 de haut au moins, remplissage
vertical 8. Tant que l'état n'est pas lu : le nom seul, ni interrupteur ni phrase, et la ligne ne se touche pas.
Le toucher bascule le réglage sans confirmation. Accessibilité : rôle `switch`, le nom pour libellé, la phrase en
description.

### `EtatDegrade`

- **Anatomie** : deux phrases dans un bloc arrondi 10, fond `nuit-haute`, remplissage
  16 × 12. La première en `foin`, Inter 16 px : ce qui manque. La seconde en `brume`, 14 px, à 4, qui peut porter
  un fragment en `foin` (une heure, une date). 32 au-dessus du bloc.
- **L'action est facultative** : un `Button` calme **hors du bloc**, 16 dessous. Un état sans recours n'en porte
  aucun.
- **Ne jamais** : une icône, du rouge, une couleur de l'échelle, un bouton de fermeture.

### `FeuilleDeConfirmation`

- **Usage** : un geste destructeur (retrait, suppression, déconnexion).
- **Anatomie** : sur le `Modal`, surface `nuit-haute`, arrondi 22 en haut, poignée ; remplissage latéral 24, bas
  32. Le **titre** en Archivo 700, 22, `foin`, 16 dessous. Le **texte** en Inter 400, 16, `brume` (une liste sans
  puce, une ligne par élément, si besoin ; la phrase irréversible 8 au-dessus, 24 dessous). Le **bouton plein**
  qui nomme le geste, puis le **bouton calme** « Annuler », 16 entre les deux.
- Le bouton plein n'agit qu'**armé**, 300 ms après l'ouverture ; il ferme la feuille puis lance le geste.
- Hauteur au contenu, bornée aux trois quarts de l'écran, puis le contenu défile.
- **Aucune variante destructive** : ni rouge, ni icône. La gravité tient au titre, au texte et à « Cette action
  ne s'annule pas. ».

### `SurTitre`

Le fil de progression d'un parcours : Inter 500, 12 px, capitales, espacement 0,16em, `brume`, 48 au-dessus et
8 au-dessous. Il porte la marge haute de l'écran : le titre qui le suit n'en a pas. Il compte et nomme les
étapes : « Étape 1 sur 4 · {nom de l'étape} ». Au-dessus d'un groupe de chiffres, il nomme le groupe
(« Comptes », « Notifications ») : 16 au-dessus (rien pour le premier groupe d'un bloc), 8 au-dessous.

### `Chiffre`

- **Anatomie** : une carte (arrondi 10, fond `nuit-carte`, remplissage 16). De haut en bas : le **libellé** (Inter
  500, 14, `brume`) ; la **valeur** (Archivo 700, 34, `foin`, `tabular-nums`), 8 dessous ; un **complément**
  facultatif (Inter 400, 14, `brume`, à 4 : « comptes créés », « sur 30 jours ») ; en bas, une **note** facultative
  (Inter 400, 14, `brume`, un fragment en `foin`).
- **Une taille unique** : toutes les cartes de chiffre ont la même hauteur, **168**, quel que soit leur état.
- **La date du relevé n'y figure pas** : l'en-tête de l'écran la dit pour tous les chiffres.
- **États** — des mots, jamais une couleur, une icône ni une pastille :
  - **exact** : libellé, valeur, complément ;
  - **approché** : le mot « approché » suit le libellé (« Utilisateurs actifs · approché »), sans autre phrase ;
  - **non branché** : aucune valeur, jamais « 0 » ; à la place, « Non branché » (Inter 500, 16, `brume`), et la
    note dit ce qui manque (« La Play Console n'est pas encore reliée au relevé. ») ;
  - **source en échec** : la dernière valeur reste lisible ; la note dit sa date et depuis quand la source manque
    (« Valeur du 13 déc. à **06:00** · en échec depuis le 14 déc. ») ;
  - **pas encore relevé** : la source est branchée mais n'a jamais répondu, il n'y a donc aucune valeur à
    garder ; jamais « 0 » ; à la place, « Pas encore relevé » (Inter 500, 16, `brume`), et la note dit ce qui
    manque et depuis quand (« La base de l'app n'a jamais répondu · en échec depuis le 14 déc. ») ;
  - **aucun rapport** (lot 7) : la source répond, mais n'a rien publié pour ces jours (demande de rapports toute neuve,
    seuil de confidentialité d'Apple) ; jamais « 0 », jamais « en échec » ; à la place, « Aucun rapport » (Inter 500, 16,
    `brume`), et la note dit pourquoi (« Apple ne publie pas un jour où moins de 5 utilisateurs sont concernés. »).
    **Un vrai zéro** (lot 8) : une source qui dit quels jours elle couvre (Android vitals) écrit 0 pour un jour couvert
    sans rapport (« Android vitals couvre les 30 jours : aucun plantage. ») ; « Aucun rapport » reste pour les jours
    qu'elle ne couvre pas, et pour Apple.
- **Évolution** (lot 4) : la carte montre l'évolution du chiffre sur la période choisie (voir « L'écran du
  cockpit »), sans changer de taille.
  - **Le tracé**, à droite de la valeur, aligné sur son bas, 12 entre les deux : **136 × 40**, sans graduation ni
    axe, trait 2 `brume`, le dernier relevé en disque de rayon 3 `foin` (c'est la valeur affichée). L'axe
    horizontal est **la période** : un jour par relevé, le dernier au bord droit.
  - **Échelle ajustée** à la série, mais sur une amplitude d'**au moins 10 % de la dernière valeur**, centrée sur
    la série : un écart de 1 sur 131 reste un trait presque plat. Une série constante est un trait plat.
  - **Un jour sans relevé coupe le tracé** : les deux jours voisins ne sont pas reliés.
  - **Historique plus court que la période** : l'échelle reste celle de la période ; les jours connus sont à
    droite, la gauche reste vide. Un seul relevé : le disque seul, au bord droit.
  - **Survol** (toucher sur le téléphone) : curseur vertical 1 `brume`, point de 8 cerné de 2 de surface, et
    l'infobulle des graphiques (le jour, puis le nom du chiffre et sa valeur). Le tracé est masqué au lecteur
    d'écran : la variation écrite le dit.
  - **La variation** occupe la **note**, **toujours en chiffre** : le dernier relevé moins le premier de la période,
    calculée sur les **valeurs exactes** (pas sur les valeurs arrondies de la carte), le nombre en `foin`, la suite en
    `brume`. Sa précision est la précision utile : un **entier** pour un compte (« **+16** en 30 jours », « **−3** en
    30 jours », signe moins typographique), **une décimale** pour une part, en points (« **+0,8 point** en 30
    jours », « **+2,4 points** »), et pour un rapport (« **+0,2** en 30 jours »). Historique plus court :
    « **+4** depuis le 6 déc. ». Une variation nulle s'écrit « **0** en 30 jours » (« **0,0 point** » pour une
    part), jamais un mot à la place du chiffre. Un seul relevé : « Évolution dès le prochain relevé », jamais « +0 ».
  - Une note d'incident (non branché, source en échec, pas encore relevé) prend la place de la variation ; une carte
    sans valeur n'a ni tracé ni variation.
  - **Une carte dont la courbe est dans un graphique du même groupe n'a pas de tracé** (lot 11 : Utilisateurs,
    Utilisateurs actifs et Chevaux, sous les « Courbes de comptes ») ; elle garde sa variation.
- **Valeur de la période** (lot 11, étendue au lot 7 ; la seule exception à « la période ne règle jamais la valeur ») : une carte peut compter
  ce qui s'est passé pendant la période choisie (« Nouveaux utilisateurs », les comptes créés). Sa valeur suit le
  sélecteur ; son complément nomme la période (« comptes créés en 30 jours ») ; elle n'a ni tracé ni variation. Sa
  valeur ne dépend pas de la longueur de l'historique : elle se compte au dernier relevé. **Les chiffres des stores**
  (lot 7 : vues de la fiche, installations, conversion, taux d'inscription) sont aussi des valeurs de la période ; ils
  s'arrêtent au dernier jour publié par le store, que leur sous-titre ou leur note dit (« du 15 nov. au 14 déc. »),
  puisqu'il n'est pas celui du relevé. **Les jours communs** (lot 8) : ils s'arrêtent au dernier jour publié par tous les
  stores qui ont des valeurs (« le dernier jour publié par les deux stores ») ; un store sans valeur (aucun rapport, non
  branché) ne retient pas les autres. Un rapport qui rapproche deux sources (le taux d'inscription : les comptes de
  l'app, les installations des stores) se calcule sur les mêmes jours, et porte « approché ».
- **Survol** (souris seulement) : le fond passe à `nuit-survol`, rien d'autre. Une carte ne se focalise pas : elle ne
  mène nulle part.
- **Ne jamais** : une couleur de l'échelle ou d'une série, une flèche de tendance colorée, un chiffre sans libellé.

### `PisteHoraire`

- **Usage** : une série horaire qui défile à l'horizontale, une colonne par heure. Aucun métier : ce que les
  chiffres mesurent, l'appelant le sait.
- **Anatomie**, par colonne de **56 px** : l'étiquette (l'heure, 16), un glyphe d'état (22), une légende
  facultative (16), le **grand chiffre** (Archivo 600, 18 px, `tabular-nums`, ligne de 24). Dessous, le
  **tracé** de la série (40 px, échelle ajustée à la série, sans graduation) : un disque de rayon 2 par heure,
  de rayon 3,5 au minimum et au maximum ; la ligne du zéro en pointillé `nuit-trait`, seulement si la série
  traverse zéro. Puis des **rangées** de petits chiffres (Inter 12 px, `brume`) : 16 de haut pour une rangée
  simple, 36 pour une rangée empilée (glyphe au-dessus de la valeur, à 4).
- **Légendes** : collées au bord gauche, par-dessus la piste qui défile (Inter 12 px, `brume`).
- **Encre du grand chiffre**, choisie par l'appelant : `extremes` (le minimum et le maximum en `foin`, le reste
  en `brume`) ou `principale` (tout en `foin`, les extrêmes ressortent par leur disque).
- Une rangée empilée dont aucune case n'a de glyphe se resserre sur 16. Une rangée sans donnée n'existe pas, ni
  sa légende.
- **Surface** : une carte, remplissage haut 12 et bas 8, piste et légendes en retrait de 12.
- **Accessibilité** : un seul libellé, sur la piste, écrit par l'appelant ; colonnes non focalisables, glyphes
  décoratifs. Chiffres bornés à 1,3 fois la taille de police.
- **Ne jamais** : une couleur de l'échelle.

### Bloc de réglages

- **`SettingsContainer`** : titre facultatif au-dessus (16 dessus, 8 dessous), puis un bloc fond `nuit-haute`,
  contour 1 `nuit-trait`.
- **`SettingsItem`** : une ligne, remplissage 16 × 8. À gauche le nom ; à droite la valeur en `brume` et, si la
  ligne se touche, une flèche `brume`. Pendant le geste qu'elle a lancé, la ligne dit ce qui se passe
  (« Suppression en cours »), sans flèche ni appui.
- **`SettingsParagraphe`** : un texte long pleine largeur, Inter 400, 14 px, `brume`, retrait latéral 16, qui
  passe à la ligne. Rien n'est pressable. 12 entre deux paragraphes. Sous une ligne, il porte la raison d'un
  geste retenu ou son échec, en `brume`, bas 8 ; la phrase d'échec s'efface à la tentative suivante.

---

## Patterns

### Cartes

- Arrondi 10, fond `nuit-carte`, **sans contour ni ombre**. Le texte garde ses jetons.

### L'écran du cockpit

- **Trois sections, une adresse chacune** (lot 12, `docs/designs/lot-7.html` section 6 et `docs/designs/lot-12.html`) :
  **Téléchargements** (`/telechargements` : Stores, Inscriptions), **Dans l'app** (`/app` : Comptes, Notifications,
  puis la Monétisation sous son titre), **Monitoring** (`/monitoring` : Météo, Erreurs de l'app, Plantages, Tâches
  planifiées, Base et sauvegarde). `/` mène à Téléchargements ; la période se garde d'une section à l'autre. Chaque
  section a le même en-tête ; son titre est celui de la section. Chaque groupe suit sa propre source : une source sans
  valeur (« Pas encore relevé », « Non branché ») le dit sur ses cartes, sans retenir les groupes des autres sources.
- **Le menu des sections, sur PC** (640 et plus) : shadcn `Sidebar`, 232 de large, **non repliable**, fond `nuit`, filet
  droit `nuit-trait`, remplissage 32 × 16, fixé à gauche sur la hauteur de l'écran. En tête, le nom du produit
  (`SurTitre`, « Couvrir or not » ou « Couvrir or not · démonstration ») et « Cockpit » (Archivo 700, 22), 24 dessous ;
  puis une entrée par section (`SidebarMenuButton`, un lien, 44 de haut au moins, remplissage 10 × 12, arrondi 8,
  4 entre deux) : son nom (Inter 500, 16) et, 2 dessous, sa ligne de contenu (Inter 400, 14, `brume`) — ou, à sa place,
  **le signe d'incident en mots** : les sources en échec qui la nourrissent, dans l'ordre des sources, en `foin`
  (« App Store en échec », « Base de l'app et App Store en échec »). Une source jamais relevée compte ; une source non
  branchée n'est pas un incident. Au repos en `brume` ; survolée en `foin`, sans fond ; la section courante en `foin`,
  sur `nuit-haute`, contour 1 `nuit-trait`, annoncée « page courante » ; pressé 0,7 ; focus contour 3 `brume` décalé
  de 2. Chaque entrée garde la période (`/app?periode=7`). Ni pastille, ni icône, ni couleur de l'échelle.
- **Le menu des sections, au téléphone** (moins de 640, décidé le 17 déc. à la place de la barre d'onglets) : le même
  menu, **dépliant**. Il s'ouvre par un `Button` calme en tête de l'en-tête, 16 au-dessus du `SurTitre` : « Menu ·
  *section courante* » (Inter 500, 14, `foin`, 44 de haut), qui porte « · en échec » quand une source en échec nourrit
  **une autre** section que la courante (l'état de l'écran dit déjà celle de la section courante). Ouvert : un panneau
  de 288 à gauche (shadcn `Sheet`), fond `nuit`, filet droit `nuit-trait`, remplissage 16, sur un voile `nuit` à 70 % ;
  en tête, « Fermer le menu » (`Button` calme), puis le menu du PC. Il se replie au choix d'une section, par « Fermer
  le menu », par un appui sur le voile et par Échap ; le focus entre dans le panneau à l'ouverture et revient au bouton
  à la fermeture. L'ouverture se fond en 150 au plus, sans mouvement si le mouvement réduit est demandé. Rien ne déborde
  à 360, ouvert comme fermé.
- **En-tête** : un `SurTitre` (le nom du produit ; sur PC, il est en tête du menu), le titre de la section (Archivo
  700, 27), et à droite — dessous sur le téléphone — **la date du dernier relevé** (Inter 14, `brume`, l'heure en `foin`) : « Dernier relevé le 15 déc. à
  **06:00** ». Elle vaut pour tous les chiffres de l'écran.
- **« Relever maintenant »** (lot 6, version personnelle seulement) : un `Button` calme (44 de haut), dans l'en-tête, à
  16 à droite de la date du dernier relevé qu'il change ; sur le téléphone, 12 sous la date, aligné à gauche. Il est au
  même endroit dans tous les états de l'écran. Une **ligne de retour** vient 8 sous le bouton (Inter 14, alignée sur
  lui, annoncée au lecteur d'écran) :
  - **en cours** (règle du `Button` en cours) : le bouton à 0,4, non pressable, même libellé ; la ligne en `brume` :
    « Relevé en cours : lecture de la base de l'app. », puis après 10 secondes « Toujours en cours. La base de l'app
    répond lentement. » Les chiffres ne bougent pas avant le retour ;
  - **relevé** (« Retours après action ») : « Relevé à **14:32** : les chiffres de l'app sont à jour. », en `brume`,
    l'heure en `foin` ; la date de l'en-tête et les chiffres changent ;
  - **relevé sans la base de l'app** : « Relevé à 14:32, sans la base de l'app. », en `foin` (un échec sous un
    bouton) ; l'état « source en échec » dit le reste ;
  - **relevé impossible** (rien n'a été écrit) : « Le relevé n'a pas pu tourner. Réessayez dans un moment. », en
    `foin`.
  La ligne reste tant que la page est ouverte et s'efface à la pression suivante. Jamais de message technique.
- **En démonstration** (lot 10) : le `SurTitre` nomme la version, « Couvrir or not · démonstration », et 8 sous le
  titre vient **la mention** : « **Données fictives** : les chiffres sont générés. » (Inter 400, 14, `brume`, le
  fragment « Données fictives » en `foin`). Elle vaut pour tous les chiffres, comme la date du dernier relevé : sur
  PC, la date est sur sa ligne, à droite ; sur le téléphone, dessous. La mention n'est pas un état de l'écran : ni
  bloc, ni couleur, ni icône, jamais sur une carte. Le titre de l'onglet suit : « Cockpit · démonstration · Couvrir
  or not », le nom de la section devant (lot 12 : « Monitoring · Cockpit · démonstration · Couvrir or not »). La démonstration est une **base fixe** de 90 jours, remplie une fois : elle n'a ni « Relever
  maintenant », ni état « relevé en retard » ; la date de l'en-tête reste celle du relevé figé.
- **Sélecteur de période** (lot 4, revu au lot 10) : sous l'en-tête, 24 au-dessus, **aligné à droite**, sur PC comme
  sur le téléphone ; seulement sur les sections dont une évolution dépend (lot 12 : Téléchargements et Dans l'app ; pas
  sur Monitoring, où tout est sur 30 jours fixes). Sur une ligne, « Évolutions sur » (Inter 14, `brume`), 12, puis **trois segments côte à côte**,
  « 7 jours », « 30 jours » (le défaut), « 90 jours », 4 entre deux : 44 de haut au moins, remplissage latéral 12,
  libellés Inter 500, 14, `brume`, sans fond ni contour ; le segment actif en `foin`, sur `nuit-haute`, contour 1
  `nuit-trait`, arrondi 8. Quand la ligne ne tient pas (téléphone), « Évolutions sur » passe au-dessus, à droite
  lui aussi. Un segment inactif survolé passe en `foin`, sans fond. Pressé 0,7 ; focus contour 3 `brume` décalé de 2 ;
  annoncé comme un groupe de radios, « Période des évolutions ». **Exception au `ChoixVisible`**, qui interdit le segment horizontal : elle vaut pour ce sélecteur
  seul. Les options ne portent pas de dates. Quand l'historique commence après le début de la période choisie, une
  ligne le dit une fois, 4 sous les segments, alignée à droite (Inter 14, `brume`, la date en `foin`) :
  « L'historique commence le **6 déc.** » ; sinon, aucune ligne. La période règle **le tracé et la variation** des cartes `Chiffre`, jamais leur valeur ni la fenêtre d'un
  chiffre « sur 30 jours » (une exception : la carte « valeur de la période », voir `Chiffre`), et les « Courbes de
  comptes » ; les graphiques de répartition et la carte restent au dernier relevé. Elle se garde dans l'adresse
  (`?periode=30`).
- **Groupes** dans un ordre fixe, ses chiffres regroupés par thème (voir « Grille »), 24 sous l'en-tête. Téléchargements :
  Stores (lot 7 : le tableau par store et les installations par jour, côte à côte sur PC), Inscriptions (nouveaux
  utilisateurs, taux d'inscription). Dans l'app : Comptes (les « Courbes de comptes », puis leurs trois cartes),
  Notifications, puis le titre de bloc « Monétisation » (Archivo 600, 18, 32 au-dessus, 12 dessous) et ses groupes.
  Monitoring (lot 11) : Météo, Erreurs de l'app, Plantages (lot 7 : iOS, puis Android et les blocages au lot 8 ; lus
  chez les stores, comptés à part des erreurs de l'app), Tâches planifiées, Base et sauvegarde.
- **États de l'écran** : un `EtatDegrade` sous l'en-tête, un seul à la fois, le même sur chaque section (il paraît aussi
  sur une section que la source en échec ne nourrit pas : le menu dit où regarder).
  - **Aucun relevé** : « Aucun relevé pour l'instant. » · « **Relever maintenant** fait le premier. » En
    démonstration, sans recours : « Aucun relevé pour l'instant. » · « La base de démonstration n'a pas encore été
    remplie. »
  - **Relevé en retard** : « Le relevé du jour n'a pas tourné. » · « Dernier relevé le 14 déc. à **06:00**. »,
    Le geste qui le relance est « Relever maintenant », dans l'en-tête : aucun second bouton sous le bloc. Jamais en
    démonstration (base fixe).
  - **Source en échec** : « L'App Store n'a pas répondu. » · « Ses chiffres datent du 13 déc. à **06:00** ; les
    autres sources sont à jour. » La fin de la phrase (« ; les autres sources sont à jour ») ne s'écrit que si une
    autre source l'est ; sinon la phrase s'arrête à la date.
  - **Source jamais relevée** : « La base de l'app n'a pas répondu. » · « Elle n'a encore jamais été relevée. » ; ses
    cartes sont dans l'état « pas encore relevé ».
  - **Un seul état à la fois**, dans cet ordre : aucun relevé, relevé en retard, source en échec (la première dans
    l'ordre des sources : la base de l'app, l'App Store, Google Play, la sauvegarde). Le relevé est en retard quand aucun relevé n'a été fait le jour attendu, une fois passées
    l'heure prévue du relevé et sa marge.

### Graphiques

- **Couleurs** (lot 11) : une couleur dit **quelle série**, **quelle catégorie**, **quel rang dans un ordre** ou
  **quel état**, jamais rien de décoratif.
  - **Une catégorie sans ordre prend une couleur de série fixe, par catégorie** : `serie-1..4` dans l'ordre où les
    catégories sont déclarées, jamais selon leur rang ou leur valeur ; la même catégorie garde sa couleur d'un relevé à
    l'autre ; la cinquième et les suivantes en `brume`, avec leur nom. Sortes de manque : Grammage, Liner,
    Imperméable, Couvre-cou ; motifs d'échec de la météo : Délai, Erreur, Abandon, Quota, puis Clé refusée en `brume`.
    Jamais des tons d'une même teinte pour des catégories sans ordre : ils feraient lire un ordre qui n'existe pas.
  - **Une grandeur ordonnée prend la rampe** (les grammages, dans les trois graphiques qui les montrent).
  - **Une série unique d'une mesure continue** (par jour, la carte des lieux) **reste en `serie-1`**.
  - Une catégorie qui a déjà un sens de couleur le garde : motifs d'écart et confort en couleurs d'état, plateformes
    en couleurs de série fixes. **Un store prend la couleur de sa plateforme** (lot 7) : App Store `serie-1`, Google
    Play `serie-2`.
  - Le nom reste toujours écrit (légende, bout de courbe, sous la barre) : la couleur ne porte jamais seule
    l'identité. Le texte d'un graphique reste en `foin` et `brume`, jamais dans la couleur d'une série.
- **Barres** : bout arrondi 4 du côté de la valeur, ancrées à la ligne de base ; 2 de surface entre deux segments
  empilés. Une répartition sur une échelle ordonnée (les grammages) se lit en **barres verticales**, les valeurs de
  l'échelle en abscisse par ordre croissant, le nombre sur l'axe vertical, chaque barre dans le pas de la rampe de sa
  valeur. **Barres empilées à total écrit** (lot 11 : les erreurs par version et par origine, empilées par plateforme) :
  le total au-dessus de la pile, la répartition dans l'infobulle.
- **Courbes de comptes** (lot 11) : plusieurs comptes de même unité sur la période choisie (Utilisateurs, Utilisateurs
  actifs, Chevaux). Un seul axe, depuis 0 ; pleine largeur ; tracé de 260 de haut sur PC, 196 sur le téléphone. Au
  bout de chaque courbe, son nom court (Inter 12 `brume`) et sa dernière valeur (Archivo 600 13 `foin`) : une ligne
  sur PC, deux sur le téléphone, écartées pour ne pas se chevaucher ; c'est la seule valeur écrite sur une courbe. Un
  jour sans relevé coupe la courbe ; un historique plus court laisse la gauche vide. Focalisable : ← → parcourent les
  jours, l'infobulle suit.
- **Lignes** : trait 2 ; sous le survol, un point de 8 cerné de 2 de surface, et un curseur vertical 1 `brume`.
- **Grille et axes** : filets 1 `nuit-trait`, horizontaux seulement ; graduations en Archivo 12, `brume`,
  tabulaires.
- **Légende** dès deux séries, au-dessus du tracé (un carré de 10 arrondi 2, le nom en Inter 14 `brume`) ; jusqu'à
  quatre séries, le nom est aussi écrit au bout de chaque ligne.
- **Valeurs** : écrites au-dessus ou au bout des barres quand elles sont peu nombreuses ; jamais un chiffre sur
  chaque point d'une courbe.
- **Survol** (lot 11, souris ; toucher pour ce qui donne une information) : sur une courbe, le curseur, un point par
  série et l'infobulle du jour ; survoler un nom de la légende met sa courbe en avant, les autres à 0,3. Sur une
  barre à valeur écrite, les autres passent à 0,4 et son libellé en `foin`, sans infobulle. Sur une colonne d'un
  graphique à axe, une bande `nuit-survol` derrière elle, et l'infobulle.
- **Infobulle** — seulement sur un graphique dont les chiffres ne se lisent pas déjà : au survol, au toucher sur
  le téléphone. Surface `nuit-haute`, contour 1 `nuit-trait`, arrondi 8, remplissage 8 × 12 ; le titre (le jour,
  la catégorie) en Inter 500 14 `foin`, puis une ligne par série : le carré de sa couleur, son nom en `brume`, sa
  valeur en Archivo 600 `foin`, alignée à droite.
- **Source en échec** : le graphique garde ses dernières valeurs ; sous son sous-titre, une seconde ligne
  (Inter 14 `brume`, l'heure en `foin`) porte la note du `Chiffre` : « Valeurs du 14 déc. à **06:00** · en échec
  depuis le 15 déc. ». Même règle pour un tableau. Un graphique qui mêle deux sources (lot 8) nomme celle qui est en
  échec : « Google Play : valeurs du 15 déc. à **06:00** · en échec depuis le 16 déc. ».
- **Installations par jour** (lot 7) : un seul graphique pour les deux stores, qui s'additionnent : barres empilées par
  store, sur la période choisie, le total de la période écrit dans le sous-titre (« **222** installations »), celui du
  jour en titre de l'infobulle, puis une ligne par store. Un store sans valeur garde sa place dans la légende, écrit
  sans carré, avec son mot (« Google Play non branché », « Google Play aucun rapport ») : rien n'est empilé pour lui,
  jamais un zéro.
- **Un graphique sans valeur** (lot 7 : source non branchée, aucun rapport) : sa carte garde titre et sous-titre, puis
  le mot de l'état (Inter 500, 16, `brume`) et sa note, comme le `Chiffre` ; ni tracé, ni axe.
- **Ne jamais** : deux axes verticaux, une couleur d'état hors d'un graphique d'états, une série ou une catégorie
  colorée par son rang ou sa valeur, des tons d'une teinte pour des catégories sans ordre.

### Tableaux

- Un tableau (shadcn `Table`) sur une carte : en-têtes Inter 500 14 `brume`, cellules Inter 14 `brume`, la
  première colonne en `foin`, le nombre principal en Archivo 600 `foin`, tabulaire, aligné à droite ; un filet 1
  `nuit-trait` entre deux rangées, aucun fond alterné. Une rangée survolée prend le fond `nuit-survol` (lot 11).
- **Sur le téléphone, il se replie en lignes**, sans rien réordonner : une ligne par rangée, le nom en `foin`, puis
  les colonnes écrites en phrases `brume` (« Passée le 15 déc. à 05:00 · 8 fois par jour »), un filet 1
  `nuit-trait` entre deux lignes.
- L'état d'une rangée (« En échec ») est un mot en `foin` en tête de sa seconde ligne, sur PC comme sur le
  téléphone : ni couleur, ni pastille, ni icône.
- **Le tableau par store** (lot 7) : une rangée par store, les mêmes colonnes (Vues de la fiche, Installations,
  Conversion). Un store sans valeur garde sa rangée : son nom, puis sur la seconde ligne son état (« **Non branché** ·
  le compte de service Google n'est pas configuré. » : aucun accès configuré, lot 8), « **Aucun rapport** · … » (branché,
  mais rien de publié : app pas encore publique, premier export pas encore produit), « **En échec** depuis … »), jamais 0 ni
  un tiret. Quand deux stores ont des valeurs, une dernière rangée « Ensemble · approché » (lot 8 : elle additionne des
  vues et des conversions de définitions voisines, pas identiques), sous un filet 1 `brume`.

### Formulaires

- Un champ par ligne, libellé **au-dessus**, jamais en placeholder.
- La règle d'un champ se dit avant la faute (`AideChamp`) ; l'erreur s'affiche sous le champ (`Input` en erreur).
  Ordre de lecture fixe : **libellé → aide → champ → erreur**.
- Une erreur d'authentification **ne désigne aucun champ** : « Adresse ou mot de passe incorrect. », sous le
  champ mot de passe.
- Une action légère est un `LienTexte` ; un geste qui engage est un `Button`.
- Liste fermée longue : `Select`. Choix à 2 ou 3 valeurs : `ChoixVisible`, défaut coché. Jamais de saisie libre
  là où une valeur connue est attendue.
- Le bouton de validation nomme le geste : « Enregistrer », pas « Valider ».
- **Squelette d'un écran de formulaire** : 48 du haut de l'écran au titre · 8 du titre au sous-titre · 32 du
  sous-titre au premier libellé · 8 du libellé au champ · 24 entre deux champs. Aucune hauteur fixe : un texte
  plus long pousse le formulaire vers le bas.
- **Choix sans défaut** : quand aucune valeur ne doit être cochée d'avance, des lignes radio avec leur aide, rien
  de coché ; envoyer sans choix affiche une phrase sous le bouton, jamais un bouton grisé.
- **Feuille de question à un toucher** : une question courte dont chaque réponse agit, sans bouton d'envoi.
  `Modal` à 85 % de la hauteur ; titre Archivo 700 22 `foin` ; un rappel de ce qui fonde la réponse ; le libellé
  du groupe (Inter 500 14 `foin`) et son aide (Inter 14 `brume`, à 4) ; une ligne-bouton par valeur (disque,
  libellé Inter 500 16 `foin`, description Inter 400 14 `brume`, 52 de haut au moins, remplissage 12, 12 du disque
  au texte, aucun espace entre les lignes) ; enfin un `Button` calme « Fermer sans répondre », 24 sous le groupe.
  Rien n'est coché à l'ouverture. Au toucher, le disque se remplit et l'envoi part : un seul envoi, les lignes
  gelées (« Envoi en cours » sous le groupe). Un refus garde la feuille ouverte avec sa phrase. Glisser vers le
  bas vaut fermer. Chaque ligne est un **bouton** pour le lecteur d'écran.
- **Liste à ajouter / enlever dans une fiche** : la liste paraît sous la case qui l'ouvre, en retrait de 28.
  Chaque élément est un bloc de champs dans la fiche : un sur-titre numéroté (capitales 12 `brume`, 22 au-dessus,
  8 dessous), ses champs, puis un `LienTexte` « Enlever ». Le numéro se recalcule quand on en enlève un. Aucune
  confirmation : rien ne s'écrit avant l'enregistrement de la fiche. Sous le dernier élément, un `Button` calme
  « Ajouter » ; liste vide : une phrase Inter 400 14 `brume` au-dessus du bouton. Décocher la case cache la liste,
  la recocher la rend telle qu'elle était.
- **Cases en retrait avec un maximum** : sous une case cochée, en retrait de 28, une case par élément ; deux
  éléments identiques s'affichent pareil. Décocher la case du dessus fait disparaître les siennes. Au maximum
  atteint, les autres cases du groupe passent à 0,4, sans phrase.

### Boutons et parcours

- Deux boutons empilés sont à 16 l'un de l'autre.
- **Une seule action pleine par état** ; elle change quand le contenu change, les autres sont calmes.
- **Parcours à plusieurs écrans** : le fil est un `SurTitre`, jamais une barre. Le report est un `Button` calme
  « Plus tard », le dernier de l'écran, sans confirmation ni écriture.
- **Le rappel d'une étape manquante** réemploie `EtatDegrade`, le geste en bouton calme hors du bloc. Un seul
  rappel à la fois, dans un ordre fixe. Il invite, il n'alerte pas : ni rouge, ni icône, ni encre de l'échelle,
  ni bouton de fermeture.
- **Une étiquette d'état non thermique dans une ligne de liste** est un mot en tête de la seconde ligne : ni
  couleur, ni opacité, ni pastille.

### États

**Règle unique : jamais un chiffre sans sa fraîcheur.**

| État | Ce que l'écran fait |
|---|---|
| **Chargement** | Un **squelette** : des blocs arrondis 8 aux places du contenu, qui pulsent de 0,4 à 0,8 d'opacité en 900 ms ; immobiles si le mouvement réduit est demandé. Jamais un rond qui tourne. À l'échelle d'une rangée de texte : une barre `nuit-haute` de 16 de haut, 60 % de la largeur |
| **Donnée périmée** | La donnée reste lisible **et porte son heure** : « Calculé hier à 21:14 » |
| **Source indisponible** | On dit ce qui manque et depuis quand, et on n'affirme rien à la place |
| **Hors connexion** | Lecture du dernier état connu, et file d'attente en écriture : un changement noté sans réseau ne se perd jamais |
| **Liste vide** | Invitation à agir, avec le bouton |
| **Survol** | Souris seulement (`hover: hover`). Un changement de fond (`nuit-survol`), d'encre (`brume` vers `foin`) ou d'opacité (les voisins à 0,4 ou 0,3) ; jamais un déplacement, une ombre ni un agrandissement. Rien ne se dit au survol seul : ce qu'il montre est écrit ailleurs, ou s'obtient au toucher et au clavier |
| **Pressé** | Opacité 0,7, pas de déplacement |
| **Focus clavier** | Contour 3 px `brume`, décalé de 2 px. Toujours visible. Jamais une encre de l'échelle. Un élément focalisable montre au focus ce que la souris montre au survol |
| **Désactivé** | Opacité 0,4, et la raison dite à côté |
| **En cours (envoi)** | Voir `Button` |
| **Champ en erreur** | Voir `Input` |

Rien n'est affirmé tant que la donnée n'est pas lue : ni invitation, ni rappel, ni bouton.

### Ce qui vient du système

- Une permission du système n'est pas un état de donnée : elle se dit **sur la ligne qui la règle**, et nulle
  part ailleurs.
- Renvoyer vers les réglages du système seulement quand une phrase visible a dit quoi y faire. Au retour, l'état
  se relit, sans message.
- Une invite du système s'ouvre à l'arrivée sur un écran, ses lectures faites, jamais pendant une navigation ni
  sur un écran de saisie. L'écran ne change pas après la réponse.
- Un lien vers l'extérieur n'a pas d'icône de lien sortant.

### Retours après action

- Un changement enregistré s'affiche **en ligne, là où le geste a été fait**, jamais en toast. Le verbe est celui
  du bouton.
- Quand le geste fait disparaître l'écran (fin de session), la confirmation prend la place du sous-titre de
  l'écran d'arrivée, en mémoire seulement.

### Mouvement

- **Un seul mouvement orchestré** : le repère de la bande d'état glisse vers sa nouvelle zone (900 ms).
- Une attente volontaire **dit ce qu'elle apprend**, jamais une barre qui ne mesure rien.
- Un changement de survol se fond en 120 ms au plus, sur la couleur et l'opacité seulement ; aucun fondu si le
  mouvement réduit est demandé.
- Tout le reste est immobile. Le mouvement réduit est respecté partout.

### Micro-copie

- Indicatif, calme, à la deuxième personne. L'action nomme le geste.
- Ni urgence, ni compte à rebours, ni point d'exclamation.
- **Fragment mis en valeur** dans une phrase : la phrase en `brume`, le fragment en `foin`, même face, même
  taille, même graisse. Jamais Archivo pour un mot, jamais une couleur de l'échelle, jamais un gras ajouté. Dans
  une phrase en `foin`, rien ne ressort en `brume`.

### Icônes d'interface

- **Aucune icône d'interface tant qu'un écran n'en a pas besoin.** Une action se dit par son libellé, un lien par
  son soulignement, un état par son mot. Le triangle de la bande est une forme, pas une icône.
- Une icône admise : trait d'une seule couleur, fond transparent, **teintée** par le jeton (`foin` pour l'action
  ou l'élément actif, `brume` sinon), jamais une encre de l'échelle. Un libellé pour le lecteur d'écran. Cible de
  52 × 52, le dessin centré dedans. États : pressé 0,7 · focus contour 3 `brume` décalé de 2.
- **Barre d'onglets** : icônes seules, chacune avec son libellé pour le lecteur d'écran. Hauteur 52 + l'encart
  bas, fond `nuit`, filet haut `nuit-trait`. Onglet actif : la teinte `foin` et un trait de 2 en haut de
  l'onglet, sur sa largeur ; les autres en `brume`.

---

## Do / Don't

- ✅ Une seule action forte par écran, et elle dit le geste.
- ✅ Le silence est un état lisible : il s'écrit, il ne se devine pas.
- ✅ Chiffres en Archivo, tabulaires, alignés en colonne.
- ✅ Tout état de l'échelle est **écrit** en plus d'être coloré.
- ✅ Un besoin non couvert se signale comme manque du design system, avant d'être dessiné.

- ❌ Aucune couleur de l'échelle hors d'un état ou d'une série de graphique. Pas de rouge « attention » : un
  incident se dit par des mots.
- ❌ Aucune bande horizontale colorée hors de l'échelle.
- ❌ Aucun blanc pur ni noir pur.
- ❌ Aucun composant nouveau sans passer par ce document. On compose avec l'existant.
- ❌ Aucune illustration de banque d'images.
- ❌ Aucun placeholder en guise de libellé.
- ❌ Aucune donnée affichée sans son heure : celle du dernier relevé, dans l'en-tête, ou la sienne quand elle
  diffère.
