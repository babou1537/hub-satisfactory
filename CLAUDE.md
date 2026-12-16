# HUB Satisfactory : outil de gestion

Site web statique (`index.html`, `css/`, `js/`, sans build) pour gérer le HUB de stockage central d'une partie Satisfactory (version 1.0). Hébergée sur GitHub Pages et partagée entre deux joueurs de la même partie. Langue de l'interface et des échanges : français.

## Le HUB en jeu
- 6 halls, de A à F. Un hall est une rangée de conteneurs, avec **un item différent par conteneur**.
  - Ordre des halls sur la voie dans la partie : **F → E → A → D → C → B** (le premier répartiteur de chaque voie sert le hall F).
  - A et B : 6 conteneurs, réservés aux items à gros débit.
  - C à F : 8 conteneurs.
- Chaque hall est alimenté par **2 tapis**, Mk4 aujourd'hui, à monter jusqu'au Mk6.
- Sources : convoyeurs autour du HUB, camions (dépôt dans le bâtiment voisin, là où se trouve le dispatcheur), et plus tard trains et drones. Objectif à terme : 12 sources.
- Débits des convoyeurs : Mk3 270, Mk4 480, Mk5 780, Mk6 1200 items/min.
- Le joueur plafonne ce qu'il envoie à chaque hall à ce que le hall peut absorber.

## Le dispatcheur retenu : une matrice
- **Chaque source arrive sur 2 convoyeurs** et entre dans un **conteneur industriel d'entrée** (2 entrées, 2 sorties). Chaque sortie devient une voie : une source = 2 voies. Avec 6 sources, on a 12 voies face aux 12 tapis de hall, ce qui équilibre le HUB à niveau de convoyeur égal. Réglage `config.v` (1 ou 2 convoyeurs par source), 18 voies au maximum.
- **Les 2 voies d'une source sont empilées** : la voie 1 au-dessus de la voie 2, au même endroit au sol. Les sources se placent côte à côte (`config.p`, 3 par défaut), puis par blocs d'étages. 6 sources × 2 voies, à 3 de front, donnent 4 étages.
- **Une seule sortie par répartiteur** (`config.o = 1`, par défaut) : la voie 1 de chaque source va au collecteur gauche du hall, la voie 2 au collecteur droit. La séparation en deux se fait déjà au conteneur d'entrée, donc pas besoin de la refaire. Calcul pour 6 sources et 6 halls en Mk4 : même part garantie (80/min par voie et par hall), mais 36 mergers d'arbre au lieu de 84 et 72 ascenseurs au lieu de 144 ; l'arbre par collecteur est 3+3 → 2. Contrepartie : plus d'équilibrage automatique entre les 2 tapis d'un hall, on compte sur la répartition à peu près égale faite par le conteneur d'entrée. L'ancien mode (`o = 2` : chaque voie vers les 2 collecteurs) reste disponible.
- Sur chaque voie :
  - Un **merger d'entrée**, qui reçoit la source et la boucle.
  - **1 répartiteur programmable par hall** : en mode 1 sortie, une seule sortie latérale = les items du hall (gauche pour la voie 1, droite pour la voie 2). En mode 2 sorties, gauche et droite = les items du hall, qui alternent pour faire le 50/50. Dans les deux cas, centre = « Non défini » + « Overflow ».
  - Un **répartiteur de fin** : centre = tous les items des halls, renvoyés dans la boucle ; gauche = « Non défini », vers la quarantaine ; droite = « Overflow », vers un broyeur AWESOME (sécurité si la boucle est pleine).
  - Une **boucle de retour** avec un **conteneur industriel en tampon** (48 emplacements), juste avant le merger d'entrée. C'est le seul tampon retenu.
- **Collecteurs** : 2 par hall. Chaque voie y descend par ascenseur. On les regroupe par un **arbre de mergers de 3 entrées** (puis 2 si besoin), et non par une chaîne : en chaîne, la voie la plus éloignée n'a presque plus de place. L'arbre est parfaitement équitable pour 1, 2, 3, 4, 6, 8, 9, 12, 16 et 18 sources.
- **Overflow** : chaque hall gère lui-même ses colonnes pleines (broyeur au bout de sa ligne interne). Le dispatcheur n'envoie donc jamais d'items au broyeur juste parce qu'un collecteur est momentanément occupé.
- **Niveaux de convoyeur** : tout peut être en Mk6. Si les voies sont au même niveau que les tapis de hall, on garde chaque voie à 85-90 % pour laisser de la place à la boucle.
- **Variante moins coûteuse** envisagée : charger les véhicules avec les items d'un seul hall, les brancher sur un répartiteur simple via un « panneau de brassage », et garder une seule voie mixte avec des répartiteurs programmables.
- À vérifier en jeu :
  - Une même sortie accepte-t-elle « Non défini » et « Overflow » ensemble ?
  - Le répartiteur de fin accepte-t-il environ 44 filtres sur une sortie ?
  - Les blueprints gardent-ils les filtres des répartiteurs ?

## La page
- Site statique sans build ni framework, servi tel quel par GitHub Pages. Scripts classiques (pas de modules) qui partagent leurs déclarations, chargés dans cet ordre par `index.html` :
  - `index.html` : structure seule ; `css/app.css` : tous les styles ;
  - `js/items.js` : catalogue (`CATS`, `ITEMS`) ;
  - `js/core.js` : config Firebase (`FB`), état `S`, `sanitize()`, `save()`, calculs (`derive`, `inlets`, `suggest`…), étapes du chantier, registres `ACT` et `RENDER`, `act()` / `refresh()` ;
  - `js/picker.js` : sélecteur d'items ;
  - `js/tab-repartiteurs.js`, `js/tab-hub.js`, `js/tab-flux.js`, `js/tab-items.js` : un fichier par onglet (rendu et actions) ;
  - `js/chantier.js` : dialogue de checklist ; `js/sync.js` : import, export, partage en direct, sauvegardes ; `js/main.js` : écouteurs communs, onglets, démarrage.
- Chaque onglet ajoute sa fonction de rendu à `RENDER` et ses actions à `ACT` : un élément `data-a="nom"` appelle `ACT[nom](élément, data-id)` au clic (bouton) ou au changement (champ). Une action qui renvoie `false` n'a rien changé : pas de sauvegarde.
- three.js r128 (cdnjs) et OrbitControls (jsdelivr) pour la 3D. Si three.js ne charge pas, le reste de la page marche.
- 4 onglets, choisis par le hash de l'URL : `#repartiteurs`, `#hub`, `#flux`, `#items`.
  - **Gestion répartiteurs** : liste des sources (ordre = ordre des voies) avec leur état de construction, voies par étage, niveaux des voies et des tapis de hall. Vue 3D générée (étages, boucles, tampons, arbres de mergers, halls), où les voies d'une source pas encore construite sont transparentes ; compteurs de pièces, part de chaque source.
  - **Gestion HUB** : chantier en cours (sources et conteneurs pas terminés, avec leur prochaine étape), ordre des halls sur la voie (↑ ↓ sur chaque hall), conteneurs de chaque hall (un item par conteneur, nommés lettre du hall + numéro : A1, A2… B1…) avec leur bouton de checklist, charge du hall, recherche « Où est stocké… », bouton pour copier les filtres d'un hall et ceux du répartiteur de fin, items reçus sans conteneur avec leur placement suggéré (« Placer en X », « Tout placer selon les suggestions »).
  - **Gestion flux** : une carte par entrée (`inlets()`), avec sa barre de charge (repère à 90 %), ses items et un badge si la source n'est pas encore construite. « + Ajouter un item » ouvre le sélecteur ; l'item arrive à 0 /min, débit sélectionné pour être tapé (`addTo`). Par ligne : débit (suggestions des vitesses de tapis, `#rates`), ⇄ pour changer d'entrée, × pour supprimer, placement suggéré ou « Placer dans un hall… » si l'item n'a pas de conteneur. On glisse un item par son icône vers une autre carte. Déplacer vers une entrée qui a déjà l'item additionne les débits (`moveFlux`). Les flux d'une source supprimée apparaissent dans une carte « Source supprimée ». En dessous : charge des halls et tableau de tous les flux (repliable).
  - **Items** : tout le catalogue par rubrique (même style que le sélecteur), recherche, filtres Tous / Stockés / Reçus / Sans conteneur ; les items ni stockés ni reçus sont grisés. La fiche de l'item choisi montre son conteneur et son chantier, la charge de son hall, ses flux par entrée (débits modifiables, ajout d'une entrée), les réglages de répartiteurs, ou son placement suggéré. Le nom ou l'icône d'un item ailleurs dans la page (lien `data-goto`) ouvre sa fiche. Sélection, rubrique et filtre sont gardés dans `localStorage` (`hubSatisfactory.items`).
- **Sélecteur d'items** (`#picker`) :
  - Sur les champs `data-pick` (conteneurs, « Où est stocké… ») : s'ouvre au clic ou à la frappe (pas au focus, pour ne pas se rouvrir après un rendu), la saisie du champ filtre, choisir remplit le champ et déclenche `input` + `change`.
  - Depuis un bouton (`pkOpen(bouton, rappel)`) : affiche son propre champ de recherche et appelle le rappel avec l'item.
  - Rubriques du jeu à gauche, grille d'icônes, conteneur où l'item est déjà placé. Entrée prend le premier résultat, Échap ferme, flèches dans la grille.
- **Chantier** (`STEPS_ITEM`, `STEPS_SRC`, dialogue `#ckDlg`) : les étapes à cocher en jeu, dans l'ordre, stockées en masque de bits.
  - Conteneur, 6 étapes. Dans le HUB : 1 répartiteurs intelligents du HUB vers la colonne, 2 connecter le Digital Storage, 3 configurer le conteneur Digital Storage (conteneur industriel modifié en haut de la colonne). Au dispatcheur : 4 répartiteurs programmables des voies, 5 répartiteur de fin de ligne, 6 connecter l'item par son entrée source. Chaque étape affiche le détail concret (colonne, sortie gauche ou droite, voies construites, entrées qui apportent l'item). Changer l'item d'un conteneur (`setSlot`) remet sa checklist à zéro.
  - Source, 4 étapes : construire ses voies, régler les répartiteurs de hall, régler le répartiteur de fin, brancher la source. État affiché : Prévue (rien de coché), En construction, En service (tout coché). Une source compte comme construite (`built`) dès l'étape 1 : ses voies entrent alors dans les étapes 4 et 5 des conteneurs.
  - Le dialogue propose « Suivant à terminer » : les sources d'abord, puis les conteneurs dans l'ordre des halls sur la voie.
- **Placement suggéré** (`suggest()`) : les items reçus sans conteneur, du plus gros débit au plus petit, vont chacun dans le hall qui reste le moins chargé après eux (tapis par tapis en mode 1 sortie), sans saturer si possible. Les halls de 6 conteneurs ou moins (A, B) sont gardés aux gros débits (au moins un demi-tapis). À égalité, un hall qui a déjà des items de la même rubrique est préféré.
- **Entrée d'une source** (avec 2 convoyeurs, `sources[].sep`) :
  - conteneur industriel (par défaut) : les 2 voies se partagent les items, une seule entrée de capacité 2 × voie ;
  - 2 petits conteneurs (`sep`) : chaque voie est une entrée indépendante de capacité 1 × voie, et chaque flux est rattaché à une voie (`flux[].lane`). Passer une source en `sep` répartit ses flux sur la voie la moins chargée.
  - Les « entrées » (`inlets()`) servent aux charges, aux listes de sources des flux et au tableau de bord.
- Règles de calcul :
  - Capacité d'un hall = 2 × débit du tapis de hall. En mode 1 sortie (`v = 2`, `o = 1`), chaque tapis est compté à part (voie 1 → gauche, voie 2 → droit) : un flux de source à conteneur industriel compte pour moitié de chaque côté, un flux de source `sep` entièrement du côté de sa voie.
  - Capacité d'une entrée = `v` × débit d'une voie (conteneur industriel) ou 1 × (voie d'une source `sep`).
  - Un item présent dans deux halls compte pour le premier dans l'ordre des voies.
  - Les noms d'items sont comparés sans casse ni accents (`norm`).

## Données
- Sauvegarde automatique dans `localStorage`, clé `hubSatisfactory.v1`.
- Format, validé par `sanitize()` :
  ```json
  {
    "version": 4,
    "savedAt": "ISO",
    "config": { "p": 3, "ml": 4, "mh": 4, "v": 2, "o": 1 },
    "sources": [{ "id": "…", "nom": "Camions", "sep": false, "ck": 1 }],
    "halls": [{ "id": "…", "l": "F", "items": ["Vis", "", "…"], "ck": [63, 0, "…"] }],
    "flux": [{ "id": "…", "item": "Plaque de fer", "debit": 30, "source": "<id de source>", "lane": 0 }]
  }
  ```
  `p` = sources côte à côte ; `o` = sorties utilisées par répartiteur (1 ou 2) ; `ml` / `mh` = niveaux Mk des voies et des tapis de hall ; `v` = convoyeurs (voies) par source ; `sep` = source à 2 petits conteneurs (voies indépendantes) ; `lane` = voie du flux (0 ou 1), utilisée seulement si sa source est `sep`. `l` = lettre du hall, qu’il garde quand on change l’ordre ; l’ordre de la liste `halls` est l’ordre des halls sur la voie (`HALL_ORDER` par défaut). Un nouveau hall prend la première lettre libre. Passage en version 3 (`sanitize()`) : les données sans lettre prennent la lettre de leur position, puis les 6 halls d’origine sont rangés dans l’ordre `HALL_ORDER`. `ck` = cases cochées du chantier, en masque de bits : par source (4 étapes, 15 = en service) et par conteneur (`halls[].ck`, parallèle à `items`, 6 étapes, 63 = en service). Passage en version 4 : rien de coché.
- **Partage en direct** (si `FB` est renseigné en haut de `js/core.js`) : Firebase Realtime Database, SDK compat chargé à la demande depuis gstatic. Tout tient sous `hubs/<salle>` : `data` (l'état en chaîne JSON, pour éviter que Firebase transforme les tableaux, avec `by` = l'onglet qui l'a écrit, pour ignorer son propre écho), `savedAt`, `by`, et les sauvegardes `snaps/<t>` (état) et `snapIdx/<t>` (« type|résumé »). On écrit toujours avec `update()`, jamais `set()`, pour ne pas effacer les sauvegardes ; on n'écoute que `data` et `snapIdx`. La salle est un code de 16 caractères, porté par le lien `?salle=…` puis gardé dans `localStorage` (`hubSatisfactory.salle`). C'est la seule protection : qui a le lien peut modifier.
  - Chaque `save()` pousse l'état (300 ms d'attente) ; les mises à jour des autres sont appliquées tout de suite, sauf si on est en train de saisir dans un champ rendu (`data-k`) : elles attendent la sortie du champ, ou sont prises comme base de la prochaine `act()`.
  - À la connexion : base vide, ou état local plus récent → on pousse le local ; sinon on prend la base.
  - Pas de fusion : le dernier qui modifie écrase l'autre.
- **Sauvegardes automatiques** (bouton « Sauvegardes ») : une copie de l'état au plus une fois par heure, au moment d'une modification (`autoSnap`). Avec le partage en direct, dans la base (48 gardées, communes aux joueurs) ; sinon dans ce navigateur (`hubSatisfactory.snaps`, 12 gardées). « Sauvegarder maintenant » en crée une à la main ; « Restaurer » crée d'abord une sauvegarde « avant restauration », puis applique l'ancienne version (avec Annuler). Une sauvegarde envoyée à la base part avec `data` dans le même `update()`, car les règles exigent que `data` existe dans la salle.
  - Règles Firebase conseillées : lecture et écriture refusées à la racine, autorisées sur `hubs/$salle` si `$salle.length >= 12` et `data` est une chaîne de moins de 1 Mo.
- Partage hors ligne : **Exporter** ou **Copier le JSON**, puis commit de `hub-data.json` à côté de `index.html`. Sans partage en direct, la page lit `hub-data.json` au chargement : elle l'applique si le navigateur n'a rien, sinon elle propose de le charger.

## Conventions
- Toute valeur saisie passe par `esc()` avant d'entrer dans du HTML.
- Une modification passe par `act()` / `refresh()` : sauvegarde, puis nouveau rendu, en gardant le focus.
- Clair et sombre via `light-dark()`. Accent orange `#fa9549`. Polices Barlow et Barlow Condensed.
- Pas d'étape de build : des fichiers servis tels quels par GitHub Pages. Un nom déclaré au niveau supérieur d'un script est visible des autres : ne jamais déclarer deux fois le même nom.
- Les items (`ITEMS`, 151) viennent de `Items Catalog.csv` : nom français du jeu, catégorie (`CATS`) et icône (`icons/<nom>.png`, 64 px, copiées une fois depuis satisfactory-calculator.com qui bloque l'affichage direct de ses images sur un autre site). Les anciens noms approximatifs sont convertis par `RENAME` (dans `canon()`, appliqué aussi par `sanitize()`).

## Idées pour la suite
- Lier les flux à des usines ou à des trajets de véhicules.
- Calculer le remplissage des conteneurs (taille de pile × emplacements).
- Exporter une fiche « réglages des répartiteurs » à imprimer (en partie couvert par le détail des étapes du chantier).
- Fusionner deux fichiers JSON au lieu d'en écraser un.
