# Intention · Cockpit Couvrir or not

> Cadrage du 16/12/2026, obtenu par entretien. **Les points marqués 🟡 sont des propositions déduites,
> pas des réponses données. À confirmer.**

## Produit

Un cockpit de suivi pour Couvrir or not, l'app mobile (iOS et Android) qui dit à un propriétaire de cheval
quelle couverture de son stock mettre selon la météo, et qui l'alerte avant un changement. L'app compte une
centaine d'utilisateurs ; elle sera financée par l'affiliation (liens vers des couvertures à acheter).

Le cockpit est d'abord pour moi seule : je l'ouvre dans un navigateur, sur le PC ou le téléphone, quand je
veux, pour suivre au quotidien l'audience de l'app, son potentiel de monétisation et sa santé technique.

Il a une seconde vie : sa base de code sera publiée avec un jeu de données fictif et une démonstration en
ligne, et je serai évaluée dessus, sur la pertinence des choix et sur la qualité du code.

Un dossier de présentation pour les marques (« book ») n'est pas l'objet du cockpit. Il pourra plus tard
être tiré de ses chiffres, le jour où je négocierai un partenariat en direct.

### Ce que le cockpit montre

**Audience et conversion**

* le nombre total d'utilisateurs (comptes créés) ;
* les installations par store (App Store, Google Play), lues dans les consoles des stores ;
* la conversion de la fiche de l'app dans chaque store : vues de la fiche, puis installations ;
* 🟡 le taux d'inscription : installations, puis comptes créés. Les deux chiffres ne viennent pas de la même
  source : c'est une approximation, affichée comme telle ;
* le nombre de chevaux ;
* la part des utilisateurs qui ont activé les notifications, et le nombre de notifications réellement
  envoyées par utilisateur ;
* 🟡 une approximation des utilisateurs actifs. L'app ne mesure pas l'activité : on la déduit de signes
  d'usage (évaluations de confort, réponses au conseil), et l'écran dit que c'est une approximation.

**Monétisation**

* les manques : ce que l'app conseillerait de mettre et que le stock de l'utilisateur ne contient pas.
  L'app les calcule déjà : chaque conseil porte ses manques (`ce_que_l_app_dit`), recalculés chaque jour avec
  la météo. 🟡 Le cockpit compte **les chevaux** qui ont eu au moins un manque sur la période, et ceux qui en
  ont un au dernier relevé ; il compte chaque sorte de manque à part (grammage manquant, liner manquant, pas
  de couverture imperméable, couvre-cou manquant), et répartit le manque de grammage par grammage. Un
  manque qui dépend de la météo du jour n'est pas un besoin durable : c'est le cumul sur la période qui le
  montre ;
* les couvertures déclarées usées qui n'ont pas de remplaçante équivalente dans le stock ;
  🟡 équivalente = même grammage, même type et même imperméabilité, ni usée ni retirée (le couvre-cou
  amovible et la grande amplitude ne comptent pas) ;
* le rythme d'ajout : les couvertures ajoutées récemment par des comptes inscrits depuis plus de 7 jours.
  C'est une approche du rythme d'achat, pas une mesure : une couverture peut être déjà possédée et saisie en
  retard. L'écran le dit ;
* les grammages les plus possédés, toutes marques confondues, en diagramme ;
* les marques présentes dans les stocks ;
* les rapports pré / box et tondu / non tondu ;
* une carte de France avec un point par lieu, placé au centre de la commune, jamais à l'adresse exacte ;
* les écarts au conseil (trop chaud, trop froid, autre) et les évaluations de confort.

**Santé technique**

* les erreurs remontées par l'app (par jour, par version, par plateforme, par origine) ;
* les plantages natifs et les blocages, lus dans les consoles des stores : l'app ne les voit pas ;
* les tâches planifiées du serveur : leurs derniers passages et leurs échecs ;
* les échecs de réception de la météo (sans météo, l'app n'alerte plus) ;
* l'état de la base : 🟡 sa taille, rapportée à la limite de l'offre gratuite ;
* la date de la dernière sauvegarde de la base sur le NAS.

🟡 Chaque chiffre se lit au jour du dernier relevé et dans son évolution au fil du temps. L'historique est
celui que le cockpit garde lui-même : les erreurs de l'app s'effacent au bout de 15 jours, et les stores
livrent un rapport par jour.

### L'écran

Trois sections, une adresse chacune, réunies par un menu (décidé le 16/12/2026 sur la maquette du lot 7 : l'écran
unique devenait trop long, surtout au téléphone ; livré au lot 12) : **Téléchargements** (les stores, puis les
inscriptions), **Dans l'app** (comptes, notifications, monétisation), **Monitoring** (la santé technique). Jusqu'au
lot 12, un seul écran, en trois blocs dans cet ordre : Audience et conversion, Monétisation, Santé technique.
Chaque section garde le même en-tête : la date du dernier relevé et l'état de l'écran ; le menu dit, en mots, quelle
section a une source en échec (au téléphone, il se déplie depuis l'en-tête, dont le bouton dit l'incident d'une
autre section). Un choix de période (7, 30 ou 90 jours) s'applique aux évolutions, là où une
évolution en dépend. Un chiffre qui ne vient pas du dernier relevé le dit.

🟡 Les chiffres sont relevés une fois par jour, à heure fixe. Un bouton « Relever maintenant » relance le
relevé des données de l'app ; les chiffres des stores, eux, ne changent qu'une fois par jour.

## Deux versions, un seul code

* **La version personnelle** tourne sur le VPS, privée : seuls deux appareils y accèdent, mon PC et
  mon téléphone (S21 FE), jamais une adresse publique. 🟡 L'accès passe par le réseau privé Tailscale, déjà
  utilisé sur le PC : le VPS et le téléphone y entrent s'ils n'y sont pas, et le cockpit n'écoute que sur ce
  réseau. Elle lit les vraies données.
* **La version de démonstration** est déployée sur Vercel, avec une base Turso remplie d'un **jeu de données
  fictif généré**, de même forme que les vraies. Les données ne sont pas anonymisées : avec une centaine
  d'utilisateurs, même des agrégats permettent de reconnaître quelqu'un (une commune à un seul point est
  l'écurie de quelqu'un), et les vrais chiffres sont des arguments de négociation que je ne publie pas.
* On construit d'abord la version personnelle, puis on génère le jeu fictif et on déploie la démonstration.
  La bascule entre les deux sources est prévue dès le départ, pour que la démonstration ne soit pas une
  réécriture.
* Aucune donnée réelle n'entre dans le dépôt, dès le premier commit : tests et fixtures fictifs, identifiants
  et références du projet Supabase dans les variables d'environnement. Le dépôt doit pouvoir être publié tel
  quel, historique compris.

## Architecture

* **Trois couches**, comme `pipeline`, et le sens des dépendances va de la présentation aux données :

  | Couche | Rôle |
  |---|---|
  | Présentation | l'écran (Next.js), et la commande du relevé, seconde porte d'entrée comme la CLI de `pipeline` ; n'appelle que les services |
  | Service | les règles de calcul (fonctions pures) et l'orchestration du relevé, sans React, sans base, sans réseau |
  | Données | le seul accès à la base du cockpit, et les lecteurs des sources : base de l'app, App Store Connect, Play Console |

  Les sources externes sont des dépendances de la couche données, comme la source des entreprises dans
  `pipeline` : les tests les remplacent par des sources factices et n'appellent jamais le réseau.
* Un **programme de relevé**, lancé chaque jour sur le VPS, va chercher les chiffres :
  * dans la base Supabase de l'app, par un rôle en **lecture seule dédié au cockpit**. Il ne lit que les
    tables dont le cockpit a besoin, et compte les comptes sans voir leurs e-mails. Le rôle de la sauvegarde
    n'est pas réutilisé : il a d'autres droits que ceux du cockpit, et ses connexions sont celles de la
    sauvegarde ;
  * dans App Store Connect, par son API ;
  * dans les statistiques de la Play Console (export quotidien) et dans son API de suivi de qualité
    (plantages, blocages). L'app n'est pas encore publique sur Google Play (il me reste une manipulation) :
    la partie Google se branche dès qu'elle l'est ; d'ici là l'écran dit que la source n'est pas branchée.
  Il calcule les chiffres et les écrit, datés, dans la base du cockpit.
* **Aucun compte n'est exclu des chiffres** : les comptes de test (les miens, ceux des testeurs, le compte de
  démonstration de la revue Apple) y entrent comme les autres. Une exclusion pourra s'ajouter plus tard, sur la
  version personnelle seule (voir « Hors périmètre »).
* **L'écran ne lit que la base du cockpit**, jamais la base de l'app ni les stores directement.
* 🟡 La base du cockpit ne garde que des **agrégats** (comptes, répartitions, points par commune), aucune
  ligne qui désigne un utilisateur.
* La base du cockpit est en SQLite sur le VPS, et sur Turso pour la démonstration. Seule la couche données
  parle à la base : passer de l'une à l'autre ne modifie que cette couche.
* Les règles de calcul (manques, couverture équivalente, rythme d'ajout, taux) sont des fonctions pures,
  testées sans base ni réseau.
* Stack : Next.js et TypeScript, comme le projet `pipeline` ; le programme de relevé est en TypeScript, dans
  le même dépôt.

## Approches considérées

* **Suivi interne ou book pour les marques** : le suivi d'abord. Il sert tout de suite ; le book ne sert
  qu'au jour d'une négociation directe, et l'affiliation par plateforme n'en demande pas.
* **Stack** :
  * Next.js, retenu : la démonstration sur Vercel est native ; la bascule SQLite / Turso existe déjà dans
    `pipeline` ; le travail se voit dans le code évalué.
  * Grafana, écarté pour la v1 : pas de démonstration possible sur Vercel, presque rien à évaluer (de la
    configuration), un second outil à tenir sur le VPS. Il ne dispense pas du programme de relevé : il ne
    lit ni les stores ni l'historique effacé. Il reste une piste pour la partie technique si elle grandit.
  * Loki, écarté : aucun journal à collecter aujourd'hui (les erreurs de l'app sont des lignes de table, les
    journaux de Supabase restent chez Supabase).
  * Evidence (pages en SQL et Markdown), écarté : le code évalué serait surtout du SQL, et la bascule
    SQLite / Turso serait à refaire.
  * Rust, écarté : la performance n'apporte rien à une centaine d'utilisateurs et un relevé par jour, les
    graphiques et la carte sont bien moins outillés, et un relevé en Rust avec un écran en Next.js ferait
    deux langages et deux descriptions des relevés.
* **Hébergement de la version personnelle** :
  * le VPS, retenu : toujours allumé pour le relevé quotidien, consultable depuis le téléphone, et il fait
    déjà les sauvegardes de la base ;
  * le PC, écarté : un relevé seulement quand il est allumé, donc des trous dans l'historique ;
  * Vercel protégé par un mot de passe, écarté : les clés de production seraient chez un hébergeur tiers.
* **Jeu de la démonstration** : généré, retenu ; anonymisé, écarté (voir « Deux versions »).

## Contraintes

Un seul utilisateur.
Le cockpit ne fait que lire : il n'écrit jamais dans la base de l'app et ne change rien à l'app installée.
Le seul changement qu'il demande est côté serveur : la création de son rôle en lecture seule, par une migration
du dépôt de l'app (une story de son pipeline). En attendant ce rôle, le cockpit se construit sur le jeu fictif.
Les accès aux stores sont créés par moi : un compte de service Google Cloud relié à la Play Console, une clé
API App Store Connect (au rôle qu'exigent les rapports d'analyse, à vérifier).
Ses seuls services hébergés sont le VPS, Vercel et Turso, en offre gratuite ; tout passage à une offre payante
se décide avant.
Les clés (Supabase, App Store Connect, Google) ne sont jamais dans le dépôt ni sur Vercel.
Les alertes restent à Telegram, qui les envoie déjà : le cockpit montre, il ne prévient pas.

## Hors périmètre

Les alertes.
Le book pour les marques.
La traduction des piles d'erreurs vers le code source (cartes de correspondance) : une piste pour plus tard.
La détection des plantages par l'app elle-même (Sentry ou repère au lancement) : elle demanderait une story
dans l'app.
Grafana et Loki.
Plusieurs comptes, des droits.
Toute écriture dans les données de l'app.
L'exclusion des comptes de test : une piste pour plus tard, sur la version personnelle seule. Le rôle du cockpit
ne lit pas les e-mails : la liste devra désigner les comptes autrement que par leur adresse.

## Critères d'acceptation

Relevé et données

* Le relevé tourne chaque jour sur le VPS sans action de ma part. L'écran dit la date du dernier relevé ; un
  chiffre qui ne vient pas de ce relevé le dit.
* Un relevé qui échoue sur une source (Supabase, Apple ou Google) n'empêche pas les autres ; l'écran montre
  quelle source manque et depuis quand.
* Après 30 jours, les erreurs de l'app ont une évolution sur 30 jours, bien que l'app les efface au bout de 15.
* Le rôle du cockpit sur la base de l'app ne peut que lire : une écriture est refusée, et il ne peut pas
  lire les e-mails des comptes.
* La base du cockpit ne contient aucune donnée qui désigne un utilisateur.

Écran

* J'ouvre le cockpit depuis le navigateur de mon PC et de mon téléphone (S21 FE) ; il n'est
  joignable depuis aucune adresse publique.
* Tant que Google Play n'est pas branché, l'écran le dit au lieu d'afficher zéro.
* Je vois les trois sections (Téléchargements, Dans l'app, Monitoring, réunies par un menu) et chacun des chiffres listés dans « Ce que le
  cockpit montre » ; depuis n'importe quelle section, je sais quelle source est en échec.
* Les chiffres approchés (taux d'inscription, actifs, rythme d'ajout, répartition par store) portent leur
  mention.
* La carte place chaque point au centre de sa commune.
* Je clique sur « Relever maintenant » : les chiffres de l'app se mettent à jour.

Démonstration

* La démonstration en ligne affiche le même écran, rempli par le jeu fictif, sans aucune clé de production.
* Aucun fichier du dépôt, historique compris, ne contient de donnée réelle ni d'identifiant.
* Passer de SQLite à Turso ne modifie que la couche données.

## Laissé au constructeur

La forme des graphiques et la bibliothèque de la carte, l'heure du relevé, le moyen de lire la date de la
dernière sauvegarde, la forme exacte des tables du cockpit.
