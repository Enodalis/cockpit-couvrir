# Découpage du Cockpit en lots

Chaque lot est une chose que je fais de bout en bout, de l'écran à la base. [`INTENT.md`](INTENT.md) fait foi
pour le périmètre ; les lots se livrent dans l'ordre. Chaque lot commence par **le design de ses écrans**, dérivé
du design system et validé avant le plan (process : `.claude/skills/lot/SKILL.md`).

Les lots 1 à 5 se construisent sur le **jeu fictif** : le rôle en lecture seule sur la base de l'app n'existe pas
encore, et aucune donnée réelle n'entre dans le dépôt. Les lots 6 à 8 branchent les vraies sources.

## Avant les lots · Socle

Mise en place, sans fonctionnalité visible (commit `chore:`) : le projet Next.js en trois couches, la règle
d'import qui interdit à la présentation de toucher la couche données, les règles par couche dans
`.claude/rules/`, la base SQLite du cockpit et ses migrations, la commande du relevé, le `CLAUDE.md` du projet.
Les composants d'interface viennent de **shadcn**, comme dans `pipeline` (dans `src/components/ui/`), habillés
par les jetons du design system ; ses graphiques (shadcn charts) servent de base aux diagrammes.

**Le design system du cockpit** (`docs/design-system.md`) : la direction « Avant le jour » de Couvrir or not
(dépôt `app-couvertures`), reprise pour un écran web de lecture, comme l'a fait le site. Le cockpit est un écran
de données : il lui faut ce que l'app n'a pas, une palette des graphiques (séries, répartitions, carte) et les
états d'un chiffre (approché, source non branchée, relevé en retard). Ces ajouts sont proposés sur une planche
et validés par moi avant d'entrer dans le design system.

- [x] Étant donné le dépôt, quand je lance `pnpm test` et `pnpm lint`, alors ils passent, et un import de la couche données depuis la présentation est refusé par le lint.
- [x] Étant donné la planche du design system, quand je la valide, alors ses jetons sont dans le thème du projet et `docs/design-system.md` les décrit.

## Lot 1 · Relever et voir l'audience

Je lance le relevé (sur le jeu fictif) ; il écrit dans la base du cockpit un relevé daté. J'ouvre l'écran : le
bloc Audience montre le nombre d'utilisateurs, de chevaux, la part des utilisateurs qui ont activé les
notifications, les notifications envoyées par utilisateur et l'approximation des actifs. L'écran dit la date du
dernier relevé.

Écrans à designer : l'écran et son bloc Audience ; l'écran sans aucun relevé ; un chiffre approché.

- [x] Étant donné une base du cockpit vide, quand j'ouvre l'écran, alors il me dit qu'aucun relevé n'a encore été fait et comment en lancer un.
- [x] Étant donné le jeu fictif, quand je lance le relevé puis ouvre l'écran, alors je vois les utilisateurs, les chevaux, la part des notifications activées et les notifications envoyées par utilisateur, et la date du relevé dans l'en-tête de l'écran.
- [x] Étant donné l'approximation des actifs, quand je la vois, alors elle porte la mention « approché ».
- [x] Étant donné un relevé fait, quand j'inspecte la base du cockpit, alors elle ne contient aucune donnée qui désigne un utilisateur.

## Lot 2 · Voir la monétisation

Le bloc Monétisation montre les manques, les couvertures usées sans remplaçante équivalente, le rythme d'ajout,
le diagramme des grammages les plus possédés, les marques présentes dans les stocks, et les rapports pré / box
et tondu / non tondu.

Écrans à designer : le bloc Monétisation, ses diagrammes et ses rapports.

- [x] Étant donné des chevaux qui ont eu un manque de 150 g sur la période, quand j'ouvre le bloc, alors je vois le nombre de chevaux concernés, réparti par grammage, et à part ceux qui ont un manque au dernier relevé.
- [x] Étant donné les sortes de manques (grammage, liner, imperméable, couvre-cou), quand j'ouvre le bloc, alors chacune est comptée à part.
- [x] Étant donné une couverture 150 g normale imperméable usée, et une autre 150 g normale imperméable ni usée ni retirée dans le même stock, quand le relevé tourne, alors elle n'est pas comptée sans remplaçante ; sans cette seconde couverture, ou si elle n'est pas imperméable, elle l'est.
- [x] Étant donné une couverture ajoutée hier par un compte inscrit il y a 30 jours, et une autre ajoutée par un compte inscrit il y a 3 jours, quand le relevé tourne, alors seule la première compte dans le rythme d'ajout, qui porte la mention « approche du rythme d'achat ».
- [x] Étant donné le jeu fictif, quand j'ouvre le bloc, alors je vois les grammages les plus possédés toutes marques confondues, les marques présentes dans les stocks, et les rapports pré / box et tondu / non tondu.

## Lot 3 · La carte de France et la confiance dans le conseil

Une carte de France montre un point par lieu, placé au centre de sa commune. À côté, les écarts au conseil
(trop chaud, trop froid, autre) et les évaluations de confort.

Écrans à designer : la carte ; les écarts au conseil et le confort.

- [x] Étant donné des lieux dans plusieurs communes, quand j'ouvre la carte, alors chaque lieu est un point au centre de sa commune, jamais à ses propres coordonnées.
- [x] Étant donné plusieurs lieux dans la même commune, quand j'ouvre la carte, alors ils forment un seul point, plus gros, et le survol donne la ville et leur nombre.
- [x] Étant donné des écarts et des évaluations sur la période, quand j'ouvre le bloc, alors je vois leur répartition par motif et par niveau de confort.

## Lot 4 · Suivre l'évolution

Le cockpit garde un relevé par jour. Je choisis une période (7, 30 ou 90 jours) et chaque chiffre montre son
évolution sur cette période.

Écrans à designer : le choix de période ; l'évolution d'un chiffre ; une période plus longue que l'historique.

- [x] Étant donné 30 relevés quotidiens, quand je choisis 30 jours, alors chaque chiffre montre son évolution sur 30 jours.
- [x] Étant donné 10 relevés seulement, quand je choisis 30 jours, alors l'évolution montre les 10 jours connus et dit que l'historique commence là.
- [x] Étant donné deux relevés le même jour, quand je regarde l'évolution, alors ce jour compte une seule fois, avec le dernier relevé.

## Lot 5 · Voir la santé technique

Le bloc Santé technique montre les erreurs de l'app (par jour, version, plateforme, origine), les tâches
planifiées du serveur (derniers passages, échecs), les échecs de réception de la météo, la taille de la base
rapportée à la limite de l'offre gratuite et la date de la dernière sauvegarde. Les erreurs gardent leur
historique au-delà des 15 jours de l'app.

Écrans à designer : le bloc Santé technique ; une source en échec ; un relevé en retard.

La date de la dernière sauvegarde ne se lit que sur le VPS : sa carte reste « Non branché » jusqu'au lot 9.

- [x] Étant donné des erreurs de deux versions sur les deux plateformes, quand j'ouvre le bloc, alors je les vois par jour, par version, par plateforme et par origine.
- [x] Étant donné 30 relevés quotidiens, quand l'app a effacé ses erreurs de plus de 15 jours, alors le cockpit montre toujours leur évolution sur 30 jours.
- [x] Étant donné une tâche planifiée en échec, quand j'ouvre le bloc, alors je vois son nom et la date de son dernier échec.
- [x] Étant donné une source qui a échoué pendant le relevé, quand j'ouvre l'écran, alors les autres sources sont à jour et l'écran dit quelle source manque, depuis quand.

## Lot 6 · Brancher la base de l'app

Prérequis : le rôle en lecture seule du cockpit est créé dans la base de l'app (story s29 du dépôt
`app-couvertures`, en production) : `cockpit_lecture`, qui ne lit que quinze vues du schéma `cockpit`, limitées aux
colonnes demandées (`docs/demandes/lot-6-role-cockpit.md`). En version personnelle (`COCKPIT_MODE=personnel`), le
relevé lit la vraie base par `COCKPIT_APP_DB_URL` ; sans cette variable, la source de l'app est « non branchée ». La
démonstration ne construit jamais la vraie source.
Le bouton « Relever maintenant » relance le relevé des données de l'app ; il n'existe qu'en version personnelle. Le
relevé quotidien à heure fixe reste au lot 9.

Écrans à designer : le bouton « Relever maintenant », pendant et après le relevé.

- [x] Étant donné le rôle du cockpit, quand il tente une écriture ou une lecture des e-mails, alors la base la refuse.
- [x] Étant donné la vraie base, quand le relevé tourne, alors l'écran montre les mêmes chiffres qu'une requête faite à la main avec les droits du projet.
- [x] Étant donné l'écran ouvert, quand je clique sur « Relever maintenant », alors les chiffres de l'app se mettent à jour et la date du relevé change.

Les deux premiers critères se prouvent sur la vraie base, par la propriétaire : `pnpm verifier:role` (critère 1 : chaque
essai « conforme ») et `pnpm verifier:releve`, juste après un relevé (critère 2 : chaque chiffre « égal »). Les tests
les rejouent sur une base PGlite fictive, aux droits du rôle, sans jamais toucher la vraie base. Captures du bouton :
`docs/designs/captures/lot-6-*.png`.

## Lot 7 · Brancher l'App Store

Prérequis : une clé API App Store Connect d'équipe, créée par moi, et une demande de rapports d'analyse continue
(ONGOING) faite une fois par `pnpm appstore:demander` (une écriture dans App Store Connect, jamais dans l'app ; elle
demande le rôle Admin, la lecture quotidienne seulement « Sales and Reports »). Le relevé lit les rapports d'analyse
d'Apple : les vues de la fiche, les premiers téléchargements (les « installations ») et les plantages iOS, jour par
jour ; il relit les cinq derniers jours à chaque passage, car Apple les corrige, et garde lui-même l'historique (Apple
efface ses rapports au bout de 35 jours). Le taux d'inscription s'affiche, « approché ». Google Play apparaît « non
branché ». La démonstration ne construit jamais la vraie source.

Écrans à designer : installations et conversion par store ; un store non branché. Maquette validée :
`docs/designs/lot-7.html`. Un groupe « Stores » (un tableau par store, un graphique des installations par jour où les
stores s'additionnent) entre Comptes et Inscriptions ; le taux d'inscription à côté des nouveaux utilisateurs ; un
groupe « Plantages » dans la santé technique. Les chiffres des stores sont des valeurs de la période, arrêtées au
dernier jour publié. Un jour sans rapport d'Apple n'est jamais un zéro : « Aucun rapport ».

Le premier critère se prouve sur la vraie source par la propriétaire : `pnpm verifier:appstore` (l'état et la forme de
la lecture, jamais une clé ni une valeur).

- [ ] Étant donné les rapports d'App Store Connect, quand le relevé tourne, alors je vois les installations iOS, les vues de la fiche, la conversion et les plantages.
- [x] Étant donné Google Play non branché, quand j'ouvre l'écran, alors sa place dit « non branché » au lieu d'afficher zéro.
- [x] Étant donné les installations et les comptes, quand j'ouvre l'écran, alors je vois le taux d'inscription avec la mention « approché ».

Le premier critère est écrit et testé sur des réponses fictives d'App Store Connect ; il reste décoché jusqu'à sa preuve
sur la vraie source, par la propriétaire, une fois la demande de rapports faite (`pnpm appstore:demander`) et les
premiers rapports publiés (1 à 2 jours) : `pnpm verifier:appstore` sort sans erreur, puis `pnpm releve`. Captures :
`docs/designs/captures/lot-7-*.png`.

## Lot 8 · Brancher Google Play

Prérequis : l'app est publique sur Google Play ; un compte de service Google Cloud relié à la Play Console, créé
par moi, avec le seul droit « Voir les informations sur l'application et télécharger les rapports groupés (lecture
seule) », au niveau du compte ; l'API Google Play Developer Reporting activée dans son projet. Le relevé lit les
installations (« Daily User Installs ») et la conversion de la fiche (« Store listing acquisitions » ÷ « Store listing
visitors ») dans l'export de la Play Console (les rapports groupés, dans son bucket Cloud Storage), les plantages et
les blocages (ANR) dans Android vitals (Google Play Developer Reporting API), en nombre de rapports, jour par jour (jours
de Los Angeles). Il relit les 90 derniers jours à chaque passage : Google garde ses fichiers mensuels, l'historique est
complet dès le premier relevé. Une seule source « Google Play » pour les deux lectures ; sans accès configuré, elle est
« non branchée » ; branchée mais sans export ni jour couvert, « Aucun rapport ». Aucune dépendance Google : le jeton du
compte de service se signe par `node:crypto`. Le relevé n'enregistre jamais le message brut de Google. Il reprend le
bloc par store du lot 7 (`docs/designs/lot-7.html`, « Au lot 8 ») : Google Play prend sa rangée, une rangée « Ensemble ·
approché » s'ajoute, le graphique des installations cumule les deux stores (App Store `serie-1`, Google Play `serie-2`),
le taux d'inscription compte les deux. Les chiffres des stores s'arrêtent au dernier jour publié par tous les stores qui
ont des valeurs. Un jour qu'Android vitals couvre sans rapport compte 0. La démonstration ne construit jamais la vraie
source.

Écrans à designer : les deux stores branchés et leur ensemble ; les états de Google Play (en échec, aucun rapport, non
branché) ; les plantages et les blocages Android. Maquette validée : `docs/designs/lot-8.html`.

Les deux critères se prouvent sur la vraie source par la propriétaire : `pnpm verifier:googleplay` (l'état et la forme
de la lecture, jamais une clé, un identifiant ni une valeur). Si un geste côté Google Cloud demande d'activer la
facturation (lecture du bucket), on s'arrête avant toute dépense. Les tests les rejouent sur des réponses écrites à la
main ; captures de l'écran sur le jeu fictif : `docs/designs/captures/lot-8-*.png`.

- [ ] Étant donné l'export de la Play Console, quand le relevé tourne, alors je vois les installations Android, les vues de la fiche et la conversion, à côté de celles de l'App Store.
- [ ] Étant donné l'API de suivi de qualité, quand le relevé tourne, alors je vois les plantages et les blocages Android.

## Lot 9 · La version personnelle sur le VPS

Prérequis : le VPS et le S21 FE dans le réseau privé Tailscale. Le cockpit tourne sur le VPS, n'écoute que sur ce
réseau, et le relevé y tourne chaque jour sans moi.

Pas d'écran nouveau : la carte « Dernière sauvegarde sur le NAS », dessinée au lot 5, prend ses états branchés (la date
du dernier fichier écrit sur le NAS, « Aucune », un tirage qui n'a rien écrit, la note d'une source en échec, « Pas
encore relevé »), tous tirés du composant `Chiffre`. Le déploiement est dans `deploiement/` (unités systemd, scripts
d'installation et de mise à jour, `README.md` pas à pas, aucune valeur réelle) : l'écran n'écoute que sur l'adresse
tailnet du VPS, le relevé tourne à 06:00 heure de Paris (`Persistent=true`), la base vit hors du code et sa copie
cohérente part dans l'archive hebdomadaire du VPS. La date de la dernière sauvegarde se lit dans le reçu que la chaîne
de sauvegarde laisse sur le VPS après chaque tirage du NAS, copié pour le cockpit sans toucher la chaîne.

Les trois critères se prouvent sur le VPS, par la propriétaire, avec les commandes de `deploiement/README.md`
(« Les preuves des critères du lot 9 ») : ils restent à cocher après l'installation et deux jours de relevés. Les
tests (`_test/deploiement/`, `_test/data/sources/sauvegarde.test.ts`, `_test/services/sauvegarde.test.ts`,
`_test/components/carte-sauvegarde.test.tsx`) prouvent ce qui se prouve hors du VPS : le lanceur refuse toute adresse
hors du tailnet, le timer est à 06:00 Europe/Paris et rattrape un relevé manqué, l'écran et le relevé démarrent au boot,
et la lecture du reçu.

- [ ] Étant donné le cockpit sur le VPS, quand je l'ouvre depuis mon PC et depuis le S21 FE, alors il s'affiche ; depuis une adresse publique, il est injoignable.
- [ ] Étant donné deux jours sans action de ma part, quand j'ouvre l'écran, alors il montre deux nouveaux relevés.
- [ ] Étant donné un redémarrage du VPS, quand il revient, alors le cockpit et le relevé quotidien reprennent seuls.

## Lot 10 · Publier la démonstration

Le jeu fictif est généré dans une base Turso ; l'écran est déployé sur Vercel, sans aucune clé de production. Le
dépôt est vérifié avant d'être rendu public.

Écrans à designer : la mention « données fictives » de la démonstration.

La démonstration est une base fixe : 90 jours fictifs, ceux d'une app en lancement et en croissance, écrits une fois
par `pnpm releve:historique` dans Turso, puis jamais relevés. Elle n'a ni « Relever maintenant » ni état « relevé en
retard ». Le mode se choisit par `COCKPIT_MODE` (la démonstration par défaut). Les deux premiers critères se prouvent
sur la démonstration en ligne, après le déploiement : https://cockpit-couvrir.vercel.app (capture
`docs/designs/captures/lot-10-en-ligne-pc.png`) ; `vercel env ls production` n'y montre que `COCKPIT_DB_URL` et
`TURSO_AUTH_TOKEN`.

- [x] Étant donné la démonstration en ligne, quand je l'ouvre, alors je vois le même écran, rempli par le jeu fictif, avec la mention « données fictives ».
- [x] Étant donné le déploiement Vercel, quand j'inspecte ses variables, alors aucune clé de production n'y figure.
- [x] Étant donné le dépôt, historique compris, quand je cherche les identifiants et références du projet Supabase, les adresses de comptes et toute donnée réelle, alors je n'en trouve aucune.
- [x] Étant donné la bascule de SQLite à Turso, quand je regarde le diff, alors seule la couche données a changé.

## Lot 11 · Lire l'écran d'un coup d'œil

Les utilisateurs, les utilisateurs actifs et les chevaux se lisent ensemble, en courbes, dans un seul graphique plus
grand, sur la période choisie ; leurs trois cartes perdent leur petit tracé. Une carte dit combien de comptes ont été
créés pendant cette période, dans un groupe « Inscriptions ». Dans la santé technique, la météo passe en tête ; les
erreurs de l'app et les échecs de réception de la météo restent comptés à part (deux sources, deux auteurs). L'écran
réagit au survol de la souris (au toucher sur le téléphone), sans que rien d'essentiel n'en dépende. Les graphiques
sont moins monochromes, sans couleur décorative : une couleur dit quelle série, quelle catégorie, quel rang dans un
ordre ou quel état.

Écrans à designer : le graphique des comptes et son survol ; la carte « Nouveaux utilisateurs » ; le bloc Santé
technique réordonné ; les états de survol et de focus des cartes, des barres, des tableaux et du sélecteur ; les
couleurs des graphiques. Maquette : `docs/designs/lot-11.html`.

La démonstration est une base fixe : après la fusion, la base Turso est vidée puis remplie de nouveau une fois
(`pnpm releve:historique`), pour porter le nombre de comptes créés par jour.

- [x] Étant donné 90 relevés quotidiens, quand je choisis 30 jours, alors un seul graphique montre en courbes, sur un seul axe, les utilisateurs, les utilisateurs actifs (« approché ») et les chevaux des 30 derniers jours, chaque courbe nommée à son bout avec sa dernière valeur.
- [x] Étant donné ce graphique, quand je survole un jour (ou le touche sur le téléphone, ou l'atteins au clavier), alors une infobulle donne sa date et les trois valeurs de ce jour.
- [x] Étant donné des comptes créés le 12 déc., le 20 nov. et le 1er oct., et un dernier relevé le 16 déc., quand je choisis 7, 30 puis 90 jours, alors « Nouveaux utilisateurs » vaut 1, 2 puis 3, et dit sa période.
- [x] Étant donné 10 relevés seulement, quand je choisis 90 jours, alors « Nouveaux utilisateurs » compte tout de même les comptes créés sur 90 jours : leur date de création vient de la base de l'app, pas de l'historique du cockpit.
- [x] Étant donné le bloc Santé technique, quand je l'ouvre, alors le groupe Météo vient en premier, et les erreurs de l'app et les échecs de réception de la météo restent comptés à part.
- [x] Étant donné la souris sur une carte de chiffre, une ligne de tableau, une barre ou un segment du sélecteur, quand je la survole, alors l'élément réagit sans bouger ; ce qui s'atteint au clavier réagit pareil au focus ; aucune information n'est donnée par le survol seul.
- [x] Étant donné des erreurs Android et aucune erreur iOS, quand j'ouvre le bloc, alors Android garde sa couleur (`serie-2`) dans chaque graphique ; un grammage a le même pas de la rampe dans les trois graphiques de grammages ; et chaque sorte de manque garde sa couleur de série, quel que soit son nombre.
- [x] Étant donné la base du cockpit, quand le relevé tourne, alors elle garde des nombres de comptes créés par jour, jamais un compte.

## Lot 12 · Trois sections et un menu

Décidé le 16/12/2026 sur la maquette du lot 7 (`docs/designs/lot-7.html`, section 6) : après le lot 7, l'écran unique
mesure environ 6 800 px sur PC et 11 500 px au téléphone. Le cockpit passe à trois sections, une adresse chacune :
**Téléchargements** (`/telechargements` : les stores, puis les inscriptions), **Dans l'app** (`/app` : comptes,
notifications, monétisation), **Monitoring** (`/monitoring` : la santé technique, plantages compris). `/` mène à la
première ; `?periode=` se garde d'une section à l'autre. Sur PC, un menu latéral (shadcn `Sidebar`) ; sur le téléphone,
le même menu, dépliant, ouvert par un bouton de l'en-tête (décidé le 17/12/2026, à la place de la barre d'onglets). Chaque section garde l'en-tête (date du dernier relevé, mention de
démonstration ou « Relever maintenant », état de l'écran) ; le sélecteur de période n'est que là où une évolution en
dépend (pas sur Monitoring). Une section qu'une source en échec nourrit le dit dans le menu, en mots. Livré après le
lot 7, avant le lot 8.

Écrans à designer : le menu sur PC et sur le téléphone, ses états (section active, source en échec), d'après la
variante validée de la maquette du lot 7 ; ses ajouts entrent dans `docs/design-system.md` dans ce lot. Les états qui
manquaient à cette maquette, et le menu dépliant du téléphone : `docs/designs/lot-12.html` (validée le 17/12/2026).

Un défaut corrigé dans ce lot : en version personnelle sans la base de l'app, les groupes Stores, Plantages et la carte
de la sauvegarde ne s'affichaient pas, les blocs attendant la base de l'app. Chaque groupe suit désormais sa propre source.

- [x] Étant donné le cockpit, quand j'ouvre `/telechargements`, `/app` ou `/monitoring`, alors je vois la section et son en-tête, et `/` mène à Téléchargements.
- [x] Étant donné l'App Store en échec, quand j'ouvre « Dans l'app », alors l'état de l'écran le dit en tête, et le menu dit « App Store en échec » sur Téléchargements et sur Monitoring.
- [x] Étant donné 7 jours choisis, quand je passe d'une section à l'autre, alors la période reste 7 jours.
- [x] Étant donné le téléphone (360 px), quand j'ouvre une section, alors le menu se déplie depuis l'en-tête et se replie ; sans défilement horizontal, ouvert comme fermé ; un incident d'une autre section se lit sur le bouton du menu.
- [x] Étant donné la version personnelle sans la base de l'app, quand j'ouvre Téléchargements et Monitoring, alors les stores, les plantages et la carte de la sauvegarde s'affichent selon leur propre source, et les cartes de la base de l'app disent « Non branché » : chaque groupe suit sa propre source.
