# HUB Satisfactory : outil de gestion

Page web autonome (un seul `index.html`, sans build) pour gérer le HUB de stockage central d'une partie Satisfactory (version 1.0). Hébergée sur GitHub Pages et partagée entre deux joueurs de la même partie. Langue de l'interface et des échanges : français.

## Le HUB en jeu
- 6 halls, de A à F. Un hall est une rangée de conteneurs, avec **un item différent par conteneur**.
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

## La page (`index.html`)
- HTML, CSS et JS d'un seul fichier, sans framework.
- three.js r128 (cdnjs) et OrbitControls (jsdelivr) pour la 3D. Si three.js ne charge pas, le reste de la page marche.
- 3 onglets, choisis par le hash de l'URL : `#repartiteurs`, `#hub`, `#flux`.
  - **Gestion répartiteurs** : liste des sources (ordre = ordre des voies), voies par étage, niveaux des voies et des tapis de hall. Vue 3D générée (étages, boucles, tampons, arbres de mergers, halls), compteurs de pièces, part de chaque source.
  - **Gestion HUB** : conteneurs de chaque hall (un item par conteneur), charge du hall, recherche « Où est stocké… », bouton pour copier les filtres d'un hall et ceux du répartiteur de fin, items reçus sans conteneur à placer.
  - **Gestion flux** : saisie rapide en phrase (« Plaque de fer 30/min dans Camions ») ou par formulaire. Tableau de bord : charge des voies (repère à 90 %) et des halls. Tableau des flux modifiable.
- Règles de calcul :
  - Capacité d'un hall = 2 × débit du tapis de hall.
  - Capacité d'une voie = débit du niveau des voies.
  - Un item présent dans deux halls compte pour le premier dans l'ordre des voies.
  - Les noms d'items sont comparés sans casse ni accents (`norm`).

## Données
- Sauvegarde automatique dans `localStorage`, clé `hubSatisfactory.v1`.
- Format, validé par `sanitize()` :
  ```json
  {
    "version": 2,
    "savedAt": "ISO",
    "config": { "p": 3, "ml": 4, "mh": 4, "v": 2, "o": 1 },
    "sources": [{ "id": "…", "nom": "Camions" }],
    "halls": [{ "id": "…", "items": ["Vis", "", "…"] }],
    "flux": [{ "id": "…", "item": "Plaque de fer", "debit": 30, "source": "<id de source>" }]
  }
  ```
  `p` = sources côte à côte ; `o` = sorties utilisées par répartiteur (1 ou 2) ; `ml` / `mh` = niveaux Mk des voies et des tapis de hall ; `v` = convoyeurs (voies) par source. La charge d'une source se compare à `v` × débit d'une voie. Les lettres des halls viennent de leur position dans la liste.
- Partage : **Exporter** ou **Copier le JSON**, puis commit de `hub-data.json` à côté de `index.html`. Au chargement, la page lit `hub-data.json` : elle l'applique si le navigateur n'a rien, sinon elle propose de le charger. Pas de fusion : le dernier qui enregistre écrase l'autre.

## Conventions
- Toute valeur saisie passe par `esc()` avant d'entrer dans du HTML.
- Une modification passe par `act()` / `refresh()` : sauvegarde, puis nouveau rendu, en gardant le focus.
- Clair et sombre via `light-dark()`. Accent orange `#fa9549`. Polices Barlow et Barlow Condensed.
- Garder un seul fichier, sans étape de build, pour que GitHub Pages le serve tel quel.
- Les noms d'items proposés (`ITEMS`) sont une traduction approximative : à corriger avec les vrais noms du jeu en français.

## Idées pour la suite
- Lier les flux à des usines ou à des trajets de véhicules.
- Calculer le remplissage des conteneurs (taille de pile × emplacements).
- Exporter une fiche « réglages des répartiteurs » à imprimer.
- Fusionner deux fichiers JSON au lieu d'en écraser un.
