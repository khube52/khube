# Tracube — 0.3.9 alpha · Phase 3

Application locale d’entraînement au cube 3×3, sous licence MIT. Cette archive contient l’application autonome compilée, le Chrono connecté, le catalogue CFOP, la relecture et l’analyse CFOP. La validation matérielle des nouveaux correctifs reste à effectuer.

## Essayer immédiatement (Windows, sans npm install)

1. Décompresser l'intégralité du ZIP.
2. Avoir Node.js 22.12+ ou 24 LTS installé (https://nodejs.org/).
3. Dans PowerShell, se placer dans le dossier `khube` et lancer :
   ```powershell
   node scripts/serve.mjs
   ```
   Ou double-cliquer sur `scripts/start-windows.bat`.
4. Ouvrir http://localhost:5173 dans Chrome/Edge. Laisser le terminal ouvert. Ctrl+C pour arrêter.

Le dossier `dist/` contient les fichiers JS compilés, sans dépendance d'exécution. Ne pas ouvrir index.html par double-clic (`file://`), afin de conserver les modules ES et IndexedDB. Garder la même origine et le même port pour retrouver les données. Le serveur écoute uniquement en local.

## Développement avec dépendances

```sh
npm install
npm run dev:react
```

Cette entrée React/Vite appelle `cubing/scramble` (`randomScrambleForEvent('333')`), puis utilise le moteur et l'UI communs. L'installation n'a pas été possible dans le conteneur de génération (registre npm inaccessible) : cette branche est **à vérifier**. Le premier `npm install` génère le lockfile ; le committer ensuite, puis employer `npm ci`. Les versions du manifeste sont des plages proposées, pas des versions résolues. Le build autonome bascule volontairement sur un mélange de 25 mouvements, marqué **non WCA** ; l'entrée React utilise ce même secours si cubing.js échoue.

```sh
npm run typecheck
npm test
npm run build:offline
npm run build:react
```

`npm run dev` construit puis lance le serveur autonome. `npm run lint` effectue uniquement le contrôle TypeScript (pas ESLint). Le code source est dans `apps/` et `packages/` ; `dist/` permet le lancement direct. Ne pas modifier le JS compilé à la place du TS.

### Test navigateur (à effectuer)

```sh
python -m pip install playwright
python -m playwright install chromium
npm run test:e2e
```

Le script démarre un serveur sur 5179 et teste le chrono, une résolution virtuelle au clavier, l'historique, les pénalités, IndexedDB après rechargement, les sessions, l'export, le thème et le format mobile. Il n'a pas pu être exécuté ici : la politique du Chromium installé bloque la navigation locale. `CHROMIUM_PATH` permet de choisir un Chromium local autorisé.

## Utilisation

- Chrono manuel : espace lorsque le focus n'est pas sur un autre contrôle, ou bouton Démarrer/Arrêter ; ensuite Mélange suivant. Le mélange et la vue sont générés automatiquement.
- Mode virtuel : cliquer sur Mode virtuel, utiliser U R F D L B, Maj+lettre pour l'inverse, Alt+lettre pour un double mouvement (ou les boutons tactiles). Premier mouvement = démarrage ; état résolu = arrêt. Pour un test rapide, lire le mélange à l'envers et inverser chaque mouvement (les doubles restent identiques). Un clic sur Annuler ne sauvegarde pas la tentative.
- Glisser sur le cube pour changer son orientation ; 2D et 3D ; ↺ recentre. La vue 3D utilise des plans CSS 3D ; les changements de stickers sont exacts, l'animation n'est qu'un retour visuel, pas encore une animation par tranche.
- Historique : détails, pénalités (cycle aucune → +2 → DNF → aucune), suppression avec confirmation. Stats : best, mo3, ao5, ao12, ao50, ao100, évolution et histogramme de la session.
- Réglages : sessions, export JSON/CSV et import JSON (remplacement explicite). Le stockage IndexedDB est versionné, mais actuellement sous forme de snapshot transactionnel unique. Utiliser un seul onglet à la fois et exporter régulièrement.
- Cube : diagnostic BLE préliminaire et simulation d'un quaternion ; aucune donnée physique ne pilote encore le cube. Voir `docs/BLE_PROTOCOL.md`.

## État de validation

- Compilation TypeScript stricte : réussie (Node 22.16.0, TS 5.8.3).
- 29 tests Node réussis : permutations, mouvements, notation simple, statistiques, flux virtuel, résolution virtuelle avec modèle de chrono et validation d'enregistrement, format de sauvegarde et quaternions.
- Parcours navigateur / IndexedDB réel : non validé, navigation locale bloquée par la politique du navigateur de l'environnement.
- React, Vite et cubing.js : installation et build non validés, réseau npm inaccessible.
- GAN i4 Maglev UV : test physique nécessaire. Aucun test matériel, aucune confirmation de génération BLE ni gyro réel.

**La Phase 1 n'est pas encore acceptée intégralement** : il reste la vérification navigateur de la sauvegarde, le mode état aléatoire et quelques écarts au brief (inspection 15 s, appui long tactile, animations de tranches, filtres avancés, i18n complète, séparation des flux volumineux). Les phases 2–5 restent à faire après validation. Voir DECISIONS.md et docs/BACKLOG.md.

## Nouveautés 0.1.1

- Mélange remonté, cube et chronomètre agrandis, présentation plus compacte.
- Réglages > Apparence : polices système indépendantes, chrono à segments SVG original, 5 fonds prédéfinis, teinte personnalisée, image locale PNG/JPEG/WebP (2 Mio), opacité 0–40 %, tailles 75–125 %. Les polices dépendent des polices disponibles sur l’appareil ; aucun téléchargement ni fichier de police tiers.
- Migration additive des sauvegardes v1, sans changement de l’origine ou du nom IndexedDB. Exporter une sauvegarde JSON avant mise à jour.
- Diagnostic BLE : service Gen4 ajouté à la liste autorisée, journal étendu à 5 000 lignes. Aucun décodage matériel à ce stade.

## v0.2.0 — mise à jour expérimentale Phase 2

Décompresser l'archive et lancer `scripts/start-windows.bat` (ou `node scripts/serve.mjs`), puis ouvrir `http://localhost:5173`. Exporter les données avant de changer de version. Garder la même origine pour retrouver les données IndexedDB.

- Chrono : navigation gauche réductible, panneau de droite avec moyennes de la session, records toutes sessions (fenêtres calculées séparément par session), et TPS moyen en mode virtuel. Les deux panneaux sont repliables; sur écran étroit les statistiques passent en dessous. Les réglages visuels précédents restent disponibles.
- Cube : fermer Cube Station; saisir la MAC dans le champ local, cliquer Connecter / tester BLE et sélectionner le GAN i4. Attendre « Gen4 synchronisé ». Tenir blanc dessus et vert devant, puis cliquer Recentrer orientation. Tester R R' U U' F F' et tourner le cube entier. La MAC n'est pas incluse dans l'archive ni le journal; elle est conservée dans localStorage pour ce navigateur.
- Ce moniteur est indépendant du chrono principal : les solves physiques, les commandes BLE, la récupération d'historique, la batterie et les TPS matériels ne sont pas encore implémentés. Le gyroscope a été décodé sur une capture mais les axes doivent être validés en direct.
- 37 tests automatisés réussis; relecture de 349 paquets réels : 313 gyro, 30 états, 6 mouvements, 0 erreur et 0 divergence d'état. La navigation du navigateur de test est toujours bloquée par une règle administrateur; test visuel et matériel à faire sur Windows.

## v0.2.2 — calibration, palettes et centrage

- Dans Cube, tenir blanc dessus, vert face à soi, puis cliquer sur Recentrer orientation. Basculer le cube entier pour amener le blanc devant, revenir, puis présenter le rouge et faire une rotation autour de la face avant. Aucun mouvement de tranche pendant ce test. Les quaternions relatifs utilisent désormais l’ordre inverse(référence) × courant. Les trois axes sont testés avec une référence arbitraire, mais le rendu physique reste à confirmer.
- Sur ordinateur (≥1051 px), le cube et le chrono sont centrés sur la fenêtre indépendamment de l’ouverture des panneaux. Sous ce seuil : navigation inférieure et statistiques sous le chrono. Animation de 220 ms désactivée si l’utilisateur préfère les mouvements réduits.
- Réglages → Apparence → Palette de l’interface : Sauge, Océan, Lavande, Terracotta, Graphite, Rose poudré. Choix indépendant du fond, des polices et du mode clair/sombre. Les anciens JSON restent compatibles.
- 42 tests Node réussis. Le test Playwright mis à jour n’a pas pu démarrer la navigation : ERR_BLOCKED_BY_ADMINISTRATOR. Le chrono physique, le mélange guidé et les TPS physiques restent à implémenter.

## v0.2.3 — déroulement, couleurs et vue 2D

- Gyroscope : rotations validées par le testeur sur GAN i4. La calibration v0.2.2 est conservée.
- Les panneaux se déplient progressivement (380 ms), avec glissement des libellés à gauche et apparition échelonnée des cinq repères à droite. Le centre reste fixe sur ordinateur, même pendant la transition. Les animations respectent les préférences de mouvement réduit.
- Réglages → Apparence : 12 palettes, 11 fonds prédéfinis et couleur personnalisée, image locale et polices indépendantes. Les anciens choix restent compatibles.
- Les boutons 2D / 3D sont désormais disponibles dans Chrono et Cube ; la vue dépliée affiche les 54 stickers de l’état courant. Le choix est partagé et enregistré.
- 44 tests Node réussis. Le rendu navigateur reste à vérifier sur le PC : ERR_BLOCKED_BY_ADMINISTRATOR dans notre environnement. Aucun changement au chrono physique, qui reste à intégrer.

## v0.2.4 — déploiement des panneaux

- Le menu de gauche se déploie horizontalement par révélation de sa largeur ; les métriques de droite se déploient verticalement sans fondu prématuré. Les deux transitions durent 480 ms, avec colonnes centrales fixes sur ordinateur.
- Réglages → Apparence → Animations des panneaux : Selon le système (par défaut), Toujours activer, Désactiver. Le choix est sauvegardé dans le snapshot existant ; les anciens fichiers sont migrés sans perte. Si les animations ne s'affichent pas, choisir Toujours activer.
- Test ciblé sur Chromium avec le vrai code compilé chargé en mémoire : dimensions intermédiaires dans les deux sens, centre inchangé à 1366 px, respect du mouvement réduit, forçage, désactivation, statistiques sur mobile. `npm run test:panels` (Python Playwright + Chromium ; `CHROMIUM_PATH` facultatif). Ce test ne couvre ni le serveur local, ni IndexedDB, ni BLE.
- Aucune modification du gyroscope, de la vue 2D ou des couleurs dans cette correction. Chronométrage physique encore à intégrer.

## v0.2.5 — chrono compact et animations explicites

- Nouveau profil : thème sombre et animations activées par défaut. Les choix explicites enregistrés dans les anciennes sauvegardes sont conservés (y compris le thème clair et le respect du système). Pour activer les animations sur une installation existante : Réglages → Apparence → Animations des panneaux → Toujours activer.
- Déroulement mesuré en JavaScript sur 520 ms, largeur à gauche, hauteur à droite. Les clics rapides inversent le mouvement à partir de la dimension courante. Sur écran de largeur inférieure à 900 px, la navigation passe en bas et n'a pas de bouton de déploiement ; les statistiques restent repliables.
- Palette personnalisée : couleur d’accent via sélecteur, fond et thème indépendants. Ajustement de contraste contre la couleur de fond standard du thème ; les fonds/images personnalisés peuvent nécessiter un choix différent pour la lisibilité.
- Résumé des cinq derniers temps de la session, du plus ancien au plus récent, sous le chrono. Les +2 et DNF sont affichés, le dernier est mis en évidence. Les entrées non disponibles restent en tirets.
- En-tête compact, Bluetooth au coin supérieur droit, centre invariant à partir de 900 px. Taille du cube et du chrono adaptée à la hauteur de fenêtre ; commandes virtuelles compactées. Pas de masquage forcé du défilement : les écrans très petits ou les agrandissements importants peuvent encore défiler. Les réglages, l’historique et les autres onglets restent naturellement défilables.
- Lancer uniquement le serveur de cette version (le terminal doit indiquer v0.2.5). Les ressources de la version autonome sont envoyées sans cache ; CSS et point d'entrée portent un paramètre de version. Actualiser Chrome si nécessaire.
- 46 tests Node réussis. `npm run test:compact` charge les fichiers compilés en mémoire dans Chromium, teste cinq tailles de fenêtre de 1024×600 à 1920×900, le déroulement, le centrage, les cinq temps et la vue 2D. La navigation via le serveur reste bloquée dans cet environnement, donc pas de validation du stockage réel ni de test Windows/BLE pour cette version.


## v0.2.6 — panneaux mobiles et animation rapide

- Les cinq derniers temps disposent de leur propre panneau repliable, sous Repères par défaut. Le dernier temps est mis en évidence ; +2 et DNF sont conservés.
- Sur ordinateur (largeur à partir de 900 px), saisir la poignée ⠿ de chaque panneau pour le déplacer. Au clavier, sélectionner la poignée puis utiliser les flèches (Maj pour un déplacement plus grand). Positions mémorisées dans le stockage local du navigateur ; Réglages → Apparence → Réinitialiser la position des panneaux restaure la disposition d'origine. Le centre ne bouge pas. Des panneaux déplacés peuvent se superposer volontairement ; les petits écrans reviennent à la disposition verticale.
- Animation native Web Animations API de 190 ms (largeur navigation, hauteur des deux panneaux) ; état final CSS indépendant du déroulement. Masquage complet des libellés repliés. Respect des choix de mouvement existants. Commandes 2D/3D/recentrage plus discrètes.
- 46 tests Node et scénario Chromium avec modules chargés en mémoire : six transitions mesurées, libellés masqués, glisser-déposer, flèches clavier, réinitialisation, retour mobile, centrage et absence de défilement sur les cinq dimensions de référence. Le stockage persistant réel, Chrome Windows et BLE n'ont pas été retestés.

## v0.2.7 — phase 2 : chrono GAN et relecture

**Version candidate à valider sur le GAN physique.** Les animations de déploiement des trois panneaux et le réglage associé ont été retirés. Ils restent repliables instantanément et les deux widgets restent déplaçables. L'apparence, les positions enregistrées et la calibration gyroscope v0.2.2 sont conservées.

1. Sauvegarder en JSON si possible, arrêter l'ancien serveur, décompresser la nouvelle archive. Lancer `scripts/start-windows.bat` (Node 22.12+ ou 24 LTS) ou `node scripts/serve.mjs` depuis la racine. Chrome/Edge : `http://localhost:5173`, actualiser si nécessaire. Le terminal indique v0.2.7.
2. Fermer Cube Station, réveiller le GAN i4. Cliquer sur le Bluetooth en haut à droite, renseigner la MAC localement, cliquer sur Connecter / tester BLE et attendre « Gen4 synchronisé ». Tenir blanc dessus, vert devant, puis Recentrer orientation.
3. Revenir au Chrono et cliquer sur **Mode Connecté**. Si le cube n'est pas résolu, le résoudre avant le mélange. Le premier mouvement restant est mis en évidence. Les demi-tours sont détaillés en deux quarts de tour. En cas d'erreur, suivre les corrections proposées. Le cube affiché est l'état physique, non le mélange cible. Le chrono n'est armé qu'une fois la cible atteinte.
4. Effectuer un solve : le premier mouvement déclenche le chrono et le dernier mouvement résolvant le cube le fige. Attendre « Résolution terminée » avant toute nouvelle rotation de tranche, pendant la confirmation de l'état complet (jusqu'à 5 s). Le temps est calculé d'après l'horloge du GAN, du premier au dernier mouvement détecté ; le chrono affiché en direct est une estimation locale. Le TPS est le nombre de mouvements reçus par seconde (deux quarts de tour comptent deux). Les temps, mouvements et TPS sont visibles dans Repères, les cinq derniers temps et l'Historique.
5. Dans Historique → Détail, lancer Relecture 3D, avancer/reculer, utiliser la barre de position et sélectionner la vitesse. Les états des stickers sont rejoués dans l'ordre et au rythme des horodatages ; les rotations physiques du cube entier et les animations continues des couches ne sont pas enregistrées/rejouées dans cette version.
6. Si un paquet manque, si le cube se déconnecte, si la vérification d'état échoue ou n'arrive pas, le solve est interrompu et n'est pas enregistré. Attendre la resynchronisation, résoudre le cube puis générer un nouveau mélange. Quitter le mode connecté revient au chrono manuel.

Tests : `npm test` (Node + TypeScript), `npm run test:compact` et `npm run test:gan` (Python Playwright + Chromium, `CHROMIUM_PATH` facultatif). Les deux tests navigateur chargent les modules compilés en mémoire. Le test GAN simule GATT et le flux de paquets Gen4 en clair ; le chiffrement AES est vérifié indépendamment dans les tests Node. Le stockage IndexedDB réel, Chrome Windows, un solve physique complet et sa relecture restent à valider sur matériel. Le mélange autonome est à mouvements aléatoires (non WCA) ; le parcours React/Vite avec cubing.js reste à vérifier avec les dépendances installées. Pas de récupération de l'historique des mouvements perdus, batterie, inspection WCA ou mode Marathon validé à ce stade. Ne pas passer à la phase 3 avant le feu vert du testeur.

### v0.2.8 — Phase 2 follow-up
The GAN guide preserves half-turn notation, resumes from exact known setup prefixes after a full-state resynchronization, and otherwise asks to solve the cube before retrying. A loss during a timed solve still invalidates it. A green ready indicator and automatic focus mode hide the scramble and secondary statistics until the attempt ends. Gyro rendering uses quaternion smoothing; face turns are animated with a cached 3D cubie model. Panel animations remain disabled. Run `npm test`, `npm run test:gan` and `npm run test:compact` to reproduce the unit and synthetic browser checks. Real hardware and actual browser-local storage remain to be verified.

### v0.2.9 — cube motion and visible times
Les panneaux Repères et 5 derniers temps restent visibles en mode concentration s’ils sont ouverts. Le mélange et les commandes secondaires restent masqués. Les animations des panneaux restent désactivées. Les rotations de couche sont pilotées par `requestAnimationFrame` (125 ms / 180 ms pour un demi-tour), avec interpolation gyroscopique et une file visuelle limitée à un mouvement en attente. En cas de rafale, l’affichage rejoint l’état exact sans modifier les mouvements ni les temps sauvegardés. Dans Réglages → Apparence → Animations du cube, l’option est activée par défaut, indépendamment des préférences système ; elle peut être désactivée. Tester avec `npm test`, `npm run test:gan`, `npm run test:render` et `npm run test:compact`. Le test de rendu mesure les callbacks du navigateur, pas les images effectivement présentées à l’écran ; la fréquence dépend du matériel. Validation réelle sur GAN i4 et Chrome Windows toujours requise.

### v0.2.10 — circular move counter and recenter
Le suivi Gen4 compare les compteurs modulo 256, même si les champs transmis sont sur 16 bits. Le passage 255 → 0 est journalisé ; les doublons et anciens paquets sont signalés. Un état complet au compteur 0 identique à celui du compteur 255 confirme les stickers sans avancer prématurément le compteur. Le bouton **Mode Connecté** remplace Mode GAN, et **↺ Recentrer** est disponible directement sur le Chrono, même en mode concentration, après réception du gyroscope. Tenir le cube blanc dessus et vert devant. Aucun changement de l'état des stickers, du mélange ni du chrono lors du recentrage. La capture de l'incident s'arrête à 255 : la cause est fortement probable mais le retour à zéro physique n'a pas été capturé. Tests Node et Chromium simulé, validation matérielle requise.

### v0.2.11 — frontal recenter and personal best feedback
Le recentrage connecté utilise un angle de -15° autour de X et 0° autour de Y : vert de face, blanc légèrement visible au-dessus. La calibration et le suivi Gen4 validés par le testeur sont conservés. Une notification non bloquante apparaît pendant 5,5 s si un nouveau solve améliore strictement le PB single global (toutes sessions et tous modes, pénalités incluses, DNF exclus). Le gain est calculé en millisecondes avant insertion du solve. Pas de notification sur le premier solve, une égalité, un import ou une relecture. Le son original de trois notes est synthétisé localement avec Web Audio, après interaction utilisateur ; si le navigateur bloque le son, le message reste visible. Animation de 240 ms respectant la préférence de mouvement réduit ; aucun retour des animations des panneaux. Tests : `npm test` et `npm run test:gan` (GAN simulé, animation et programmation des trois notes vérifiées, sortie audio physique non testée).

## v0.2.12 — connexion directe et récupération
Depuis Chrono, cliquer sur **Mode Connecté** ouvre le sélecteur Bluetooth si la MAC est déjà renseignée. À la première utilisation sans MAC, la page Cube permet de la configurer. Si le cube est déjà synchronisé, la connexion est réutilisée.

Une notification d’état en avance est conservée pendant 220 ms pour laisser arriver un mouvement retardé. Un quart de tour absent peut être retrouvé si un seul mouvement correspond exactement aux 54 stickers de l’état reçu. En cours de mélange, le guidage continue ; en cours de solve, les éventuels horodatages intermédiaires estimés sont signalés dans l’historique et la relecture. Le temps total utilise les horodatages réels des deux extrémités. Si le premier ou dernier horodatage manque, ou si la séquence est ambiguë, le solve n’est pas enregistré. Les demandes d’historique au cube ne sont pas encore implémentées.

Tests : `npm test` (72 tests), `npm run test:gan` (Chromium, GATT simulé). Vérification physique encore nécessaire.

## v0.3.0 — phase 3 : entraînement CFOP
La phase 2 a reçu le feu vert du testeur. Nouvelle page Entraînement avec 41 cas F2L K01–K41 (numérotation Tracube), 57 OLL, 21 PLL, 10 exercices 2-look OLL et 6 exercices 2-look PLL. Les diagrammes sont générés localement. Les algorithmes de référence sont vérifiés sur le modèle de cube ; certaines fiches proposent plusieurs possibilités. L'algorithme personnalisé doit réussir le même critère avant d'être ajouté.

1. Exporter une sauvegarde JSON, arrêter l'ancien serveur, décompresser dans un dossier distinct et lancer `scripts/start-windows.bat` ou `node scripts/serve.mjs`. Actualiser Chrome à l'adresse habituelle `http://localhost:5173` et vérifier la version 0.3.0. Les anciennes sauvegardes version 1 sont migrées sans supprimer les solves.
2. Entraînement → choisir une famille → cliquer sur un diagramme. Dans le panneau de droite, sélectionner un algorithme, choisir un statut, éventuellement ajouter un algorithme personnel. Le mode connecté réutilise la connexion GAN active ou ouvre le sélecteur Bluetooth. Renseigner la MAC dans Cube si nécessaire.
3. Tenir le cube **jaune dessus, vert devant** pour les notations d'entraînement. Le recentrage gyroscopique reste effectué dans la référence historique **blanc dessus, vert devant**, puis retourner le cube pour s'entraîner. Commencer depuis un cube résolu et suivre les mouvements de mise en position en surbrillance. Pour F2L, le slot avant-droit contient la paire orange/vert (coin blanc/orange/vert). Les autres paires et la croix sont préservées.
4. À « Prêt », exécuter librement l'algorithme de son choix : le chrono démarre au premier mouvement physique. F2L valide la paire et les autres éléments F2L ; OLL valide la face jaune et les deux premières couches ; PLL vérifie aussi la permutation des pièces et exige l'AUF final. Les objectifs intermédiaires 2-look sont distincts. Attendre « Terminé » après l'état de confirmation. Les données d'essai ne sont pas ajoutées à l'historique des solves complets.
5. Nouvel essai : répéter le cas (le chemin inverse est disponible lorsque l'essai vérifié permet un retour exact), ou utiliser les cas cochés dans la famille avec le tirage aléatoire ou pondéré. En cas de changement de cas depuis un cube non résolu, résoudre le cube avant le nouveau guidage. Modes Guidé, Mémoire, Chrono ; AUF initial aléatoire pour OLL/PLL. En mémoire/chrono l'algorithme est masqué pendant l'exécution, mais réaffichable. Sans GAN, le mode Virtuel valide l'état via les touches U/R/F/D/L/B (Maj inverse, Alt double) ou boutons ; le mode Manuel mesure le temps sans vérifier le cube.
6. Les statistiques par cas incluent PB, ao5, ao12, nombre d'essais, réussite et dix derniers essais. Les tentatives contiennent les mouvements, temps de réaction et d'exécution, source et vérification. La sauvegarde JSON inclut la progression, les algorithmes personnels et les essais ; le CSV des solves reste inchangé. Les essais manuels sont distingués des essais vérifiés mais les moyennes combinent les sources pour l'instant.

Tests : `npm test` ; `npm run test:gan` ; `npm run test:training` (Python Playwright + Chromium). Le test d'entraînement simule dix essais PLL complets, un OLL virtuel et un F2L manuel, et recharge le snapshot via une substitution IndexedDB en mémoire. La validation sur le GAN physique et la conservation des données après fermeture réelle du navigateur restent nécessaires. La récupération multi-paquets via la mémoire interne du GAN, le solveur d'état arbitraire, les angles/slots F2L aléatoires, les variantes miroir, et les graphiques de progression avancés restent à faire. La phase 4 n'a pas démarré.

### v0.3.1 — Correctifs de mise en position et disposition CFOP
En mode connecté, choisis l'orientation de départ du mélange : **blanc dessus, vert devant** (par défaut, comme le Chrono) ou **jaune dessus, vert devant**. La face à tourner est indiquée par son centre coloré et le sens est donné en regardant cette face directement. L'indication « Reçu » permet de voir ce que le GAN a transmis. Les deux sens sont admis pour un demi-tour. Le choix du référentiel ne change pas l'état cible ni les mouvements physiques enregistrés. Pour exécuter les algorithmes affichés à droite, tiens toujours le cube jaune dessus et vert devant ; après un mélange blanc dessus, retourne le cube entier sans tourner une couche. Pour recentrer le gyroscope, conserve le référentiel blanc dessus, vert devant. Aucun recalibrage automatique de l'orientation physique n'est réalisé. La sélection du référentiel dure le temps de la page, et revient à blanc dessus après rechargement.

La page Entraînement utilise la largeur réellement disponible après la navigation, sans la colonne vide réservée aux repères du Chrono. Les boutons du cube et du chrono d'entraînement sont centrés. Les algorithmes et statistiques restent à droite sur ordinateur et passent en dessous sur petit écran.

Tests : `npm test` (84 tests) ; `npm run test:training` (instructions réellement affichées, 10 PLL simulés, correction d'une erreur, 4 tailles de fenêtre, navigation réduite, relecture du stockage simulé) ; `npm run test:gan` et `npm run test:compact` (non-régression). Les tests Chromium utilisent les modules compilés et des substituts GATT/IndexedDB ; aucune validation matérielle nouvelle n'est revendiquée.

### v0.3.2 — Catalogue 1 LOOK et interface épurée
Les anciens onglets OLL et PLL sont désormais intitulés **1 LOOK OLL** (57 cas) et **1 LOOK PLL** (21 cas). Les deux catégories 2 LOOK restent disponibles ; aucun doublon ni changement des identifiants, algorithmes et statistiques existants.

Les 41 cas F2L ont chacun une vignette 3D statique générée à partir de leur état exact : jaune dessus, vert devant, paire cible blanc–orange–vert mise en évidence, autres stickers atténués, slot avant-droit en pointillés. Des bandes en bordure montrent les stickers de la paire cachés sur la couche supérieure arrière/gauche. Les vues OLL/PLL restent en 2D pour la reconnaissance.

L'écran d'exercice privilégie la mise en position, le cube, le chrono et les algorithmes. Les réglages d'enchaînement/AUF sont dans **Options**, les algorithmes personnels dans **Ajouter mon algorithme**, et les derniers essais dans **Derniers essais** (sections repliables sans animation). Les statistiques principales et le statut de progression restent visibles. La disposition est plus compacte sur ordinateur ; les longs mélanges, les sections ouvertes et les petits écrans peuvent nécessiter un défilement.

Tests : `npm test` (86 tests) ; `npm run test:training` (135 vignettes, libellés, sections repliables, 10 PLL GAN simulés, OLL virtuel et F2L manuel, 4 dimensions, stockage simulé) ; `npm run test:gan` et `npm run test:compact`. Le protocole Bluetooth, les objectifs de validation et le stockage ne sont pas modifiés. Le rendu et le fonctionnement du GAN physique restent à confirmer par le testeur avant la fin de la phase 3.

### v0.3.3 — Récupération multi-mouvements GAN Gen4
Quand un compteur manque, Tracube attend brièvement le paquet direct, puis demande l'historique interne au GAN (commande D1 via FFF5, chiffrée avec la MAC locale). Les réponses D1 sont remises dans l'ordre et les doublons ignorés. Jusqu'à 32 mouvements par fenêtre de requête, sans traverser 255/0 ; au plus quatre requêtes par discontinuité, et repli après 1,5 s si nécessaire. Si FFF5 n'est pas disponible, la récupération par état complet reste active. Les horodatages absents ne sont pas inventés : les mouvements intérieurs récupérés sont marqués comme estimés dans la relecture, et une tentative sans horodatage réel de début ou de fin n'est pas enregistrée. Les états complets restent l'autorité finale. Le journal indique les requêtes, les réponses et les mouvements récupérés. Aucune modification du catalogue ni des sauvegardes. Tests : `npm test`, `npm run test:gan`, `npm run test:history`, `npm run test:training`. La prise en charge effective des commandes D1 par le firmware du GAN i4 doit être vérifiée physiquement.

### v0.3.4 — Entraînement proche du Chrono
- Deux vues isométriques opposées par cas F2L, paire cible en couleur et bordée de blanc.
- Grand cube et chrono centrés ; mise en position masquée durant l'exécution.
- Fenêtres Algorithmes et Repères déplaçables et repliables indépendamment, positions sauvegardées localement. Réinitialisation dans Réglages → Apparence → Réinitialiser la position des panneaux. Sur petit écran, retour au flux normal.
- Repères : PB, ao5, ao12, essais, réussite, TPS et mouvements de la tentative (pas de télémétrie en mode manuel).
- `npm test` : 91 tests réussis. `python tests/training_browser_test.py` : dix PLL GAN simulés, vignettes, quatre tailles de fenêtre, déplacement/repli et recentrage, réinitialisation, stockage simulé. Le matériel physique reste à valider.

### v0.3.5 — Interface unifiée et rapport CFOP
- Clique sur l’icône Bluetooth (en haut à droite). Si l’adresse MAC est déjà enregistrée, le sélecteur s’ouvre directement ; sinon renseigne-la dans Cube. Dès que le premier état complet est décodé, Chrono et Entraînement basculent automatiquement vers le cube physique. Le logo est grisé hors connexion et coloré lorsque la liaison GATT est active. Une déconnexion revient au mode manuel ; une désynchronisation temporaire garde le mode physique et le mécanisme de récupération.
- L’exercice affiche uniquement la vignette du cas, sans description de son objectif ; le mélange et l’indication de face restent présents pendant la préparation. Les algorithmes sont agrandis. Les deux panneaux restent indépendants et déplaçables. À 100 % de zoom, la page d’exercice est dimensionnée pour la hauteur de fenêtre sur ordinateur ; les longues listes et les options peuvent défiler à l’intérieur des panneaux. Les écrans très petits et le zoom agrandi gardent un défilement naturel.
- Historique → Détail : liste des mouvements repliée par défaut, relecture et rapport CFOP. Choisis la couleur de la croix (blanche par défaut). Le rapport indique les durées, mouvements enregistrés et TPS de la croix, du F2L (total et 4 paires par ordre estimé d’insertion), de l’OLL et de la PLL. Une barre montre le poids de chaque étape. Les paires déjà réalisées peuvent avoir une durée nulle ; les temps sont hors pénalité +2. Les étapes sont déduites des états, pas de l’intention du solveur. Les frontières peuvent être approximatives pour des méthodes atypiques ou des mouvements récupérés. Les solves manuels, DNF ou dont la relecture diverge ne donnent pas de rapport CFOP.
- Tests : `npm test` ; `npm run test:gan` ; `npm run test:training` ; `npm run test:history` (Python Playwright + Chromium). La validation sur le GAN physique et le navigateur Windows reste à effectuer.

### v0.3.6 — Mise en position depuis un cube mélangé

- Historique : cliquer sur Détail ouvre le rapport CFOP et la relecture directement sous le solve ; recliquer le referme. Un seul détail ouvert à la fois.
- Batterie : à côté du Bluetooth, pourcentage du GAN reçu par commande de lecture ; — en l'absence de réponse, indicateur d'alerte à 15 % ou moins. Masqué hors connexion. Actualisation automatique à la connexion puis toutes les minutes. À vérifier sur le GAN physique.
- PB : animation, confettis et son. Dans Réglages, section apparence, « Son de record personnel », importer un effet audio dont on dispose légitimement (1 Mio, 15 s maximum), écouter ou rétablir le son par défaut. Aucun son du jeu FNAF n'est redistribué. Le fichier personnel reste local au navigateur ; il n'est pas compris dans l'export JSON. Le navigateur doit autoriser la lecture audio ; confettis désactivés si l'utilisateur préfère les animations réduites.
- Chrono et entraînement connecté : conserver le cube immobile pendant le calcul du trajet, puis suivre les coups affichés. Le cube peut être déjà mélangé : le calculateur local à deux phases prépare directement l'état cible, et le chrono ne démarre qu'une fois cet état atteint. Le premier calcul initialise les tables dans un Web Worker, les suivants réutilisent ces tables. Si l'état change, une réponse périmée est ignorée. En cas d'échec du calcul ou de synchronisation, réessayer ou revenir à l'état résolu. Le mélange original est sauvegardé, pas les coups de préparation calculés. Le trajet n'est pas garanti optimal, et le calcul ne remplace pas un générateur de mélanges WCA.
- 102 tests Node, compilation TypeScript et scénarios Chromium en mémoire réussis (dont Worker réel, état initial non résolu, commande batterie simulée, détail inline et PB). Le matériel, l'écoute audio sur le PC et le lancement via le serveur local restent à confirmer. L'entrée React/Vite n'a pas été vérifiée.

Test supplémentaire : `python tests/route_browser_test.py` (Playwright et Chromium requis).

### v0.3.7 — Même scène centrale pour le Chrono et l'entraînement
- La catégorie, le nom du cas et sa vignette sont regroupés sous la navigation. Plus d'indication de couleur de face, d'angle ou de dernier coup reçu dans le mélange : le prochain coup (y compris une correction) reste surligné.
- Les options et la sélection Guidé / Mémoire / Chrono, avec une courte explication, sont placées en bas à droite. L'orientation de préparation (blanc ou jaune dessus), l'enchaînement et l'AUF restent accessibles dans Options. Mémoire et Chrono conservent leurs règles actuelles de masquage et de chronométrage.
- Le mélange possède un espace commun de deux lignes sur ordinateur. Le cube et le chrono utilisent le même gabarit dans les deux pages ; les fenêtres déplaçables n'en modifient pas les dimensions. Le mélange disparaît en mode connecté après préparation, sans décaler le cube. Le mode manuel conserve le mélange visible. Les listes longues défilent localement et les petits écrans gardent un flux vertical.
- Tests : `npm test` (102 tests), `npm run test:training-layout` (mesures réelles des deux pages dans Chromium, cinq tailles de fenêtre × deux modes), `npm run test:training` (dix PLL GAN simulés, correction de coup et fenêtres). Le lancement Windows, la validation physique et l'entrée React/Vite restent à confirmer.

## v0.3.8
- Training advances automatically 850 ms after a successful attempt. Select repetition/random/weighted in Options as before.
- The target icon in the header switches automatic focus on/off. When ready (connected/virtual) or timing (manual), navigation is hidden without shifting the cube or stats. Focus restores navigation on completion/interruption. The six sidebar icons retain their positions when folded or expanded.
- The normal Chrono completion plays two notes; PB plays the personalized imported sound or a built-in victory chime plus confetti. Use **Réglages → Son de record personnel → Tester la célébration** to check both audio and visuals. Reduced-motion mode shows static confetti. Audio requires a prior browser gesture, and actual playback depends on device/browser volume. Original FNAF audio is not included.
- F2L cases are numbered 1–41 using the primary front-right sequences from the SpeedCubeDB-derived MIT source, with validated Tracube alternatives and original single-perspective SVG diagrams. Previous attempts retain their internal case IDs. The source page was not directly reachable; see THIRD_PARTY_NOTICES.md.
- `npm test` and `npm run test:focus-feedback` exercise the logic and Chromium feedback/focus integration. Hardware validation is still required.

## v0.3.9 — récupération du chronométrage d’entraînement, focus et slots F2L

- Le journal du testeur montre des mouvements récupérés sans timestamp et des conflits GATT. Les tentatives d’entraînement vérifiées par l’état complet ne sont plus annulées pour un seul horodatage de début ou de fin absent. Les intervalles internes connus proviennent du cube ; les extrémités manquantes sont approximées par les heures locales de réception, sans prétendre corriger la latence Bluetooth. Un temps non mesurable est stocké sans durée plutôt que comme un faux 0.00. Les résultats incertains sont marqués `timeEstimated`, visibles dans les derniers essais et exclus du PB, des ao5/ao12 et du calcul pondéré des durées. Ils comptent dans le taux de réussite. En cas d’état divergent non récupérable, la tentative reste interrompue. Le Chrono des solves complets conserve sa règle stricte sur les horodatages du premier et du dernier mouvement.
- Une file unique sérialise les écritures GATT (historique et batterie), préfère l’écriture avec réponse lorsqu’elle est annoncée, espace les écritures de 45 ms et réessaie un conflit GATT transitoire au maximum deux fois. Les commandes obsolètes ne sont pas envoyées après déconnexion. Ce correctif n’empêche pas toutes les pertes radio ou firmware.
- Le focus utilise une vignette radiale au premier plan, sans interception des clics, et masque les options d’entraînement sans changer la géométrie centrale. Désactiver le focus via l’en-tête pour retrouver les options pendant un essai.
- F2L : 41 configurations standard par slot, soit 164 exercices (258 cas CFOP au total). Les 41 identifiants historiques avant droit sont inchangés. Les trois autres slots sont obtenus par rotation mathématique des cas SpeedCubeDB déjà intégrés ; algorithmes directs et variantes avec regrip, vérifiés sur le modèle. Illustrations orientées vers le slot concerné, avec les couleurs de la paire réelle. Chaque slot a ses propres statistiques. Il ne s’agit pas d’un import exhaustif des variantes communautaires SpeedCubeDB.

Tests : `npm test` ; `npm run test:training-estimate` ; `npm run test:gatt-queue` ; `npm run test:training` ; `npm run test:focus-feedback`. Les tests Chromium utilisent des mocks GATT et IndexedDB.

## v0.4.0 — Phase 4, PWA candidate and free TPS

- The Chrono and training panels show rolling GAN TPS over the previous two seconds, even during preparation or between attempts. Counts are received quarter turns per second, not a new solve or a saved statistic. `≈` means recovered turns were included; delivery latency can affect the live rate. Disconnection or a lost state resets the rate.
- The autonomous build includes an installable manifest, icons, and a versioned offline service worker. It caches the local app, including the route solver worker. The optional React/Vite build remains experimental and is not the PWA target.
- Windows: start `scripts/start-windows.bat`, keep the same existing `http://localhost:5173` origin, then use Chrome/Edge's install-app menu. Wait for the first load to complete and reopen before trying offline. On an update, close all Tracube tabs/app windows and reopen while the server is available; the service worker does not force a reload during a solve.
- Android: use Chrome. The app must be served from a trusted secure origin (HTTPS, or localhost on the phone). Merely opening the PC's LAN IP over plain HTTP does not enable Web Bluetooth or installation. See `docs/MOBILE.md` for a local USB test and a trusted HTTPS option. No backend/account or cloud sync is introduced. Device databases remain separate; export/import JSON to transfer data. Do not clear browser data to update.
- Android BLE/installation and offline reopening on real devices are not yet verified. The sandbox blocks localhost navigation in Chromium; offline worker behavior has been tested with mocked cache APIs, not a real installed PWA.

### 0.4.1 — Chrono et focus
- Navigation par six icônes dans l’en-tête. Le mode focus masque la navigation, la session, les temps récents, les options, les algorithmes et les commandes de vue ; les TPS et le chrono restent visibles. En manuel, toucher le chrono ou utiliser Espace pour arrêter. Les commandes nécessaires au cube virtuel restent accessibles.
- Après une résolution connectée ou virtuelle exploitable, une barre résume Croix/F2L/OLL/PLL (croix blanche ; estimation signalée). Le rapport complet dans l’historique permet toujours de changer la couleur de croix.
- L’icône de réinitialisation près du Bluetooth est réservée au cube connecté. Résoudre physiquement le cube, confirmer et le laisser immobile jusqu’à l’état confirmé. La commande Gen4 réinitialise son état interne ; ce n’est ni une résolution automatique ni un temps enregistré.
- Le paquet reste une PWA autonome. La validation sur téléphone et GAN physique reste à faire.

### v0.4.2 — Fenêtres, guidage et relecture CFOP

- Sur ordinateur, les fenêtres Repères et 5 derniers temps se déplacent par leur poignée et se redimensionnent avec le coin inférieur droit (ou les flèches du clavier sur la poignée de taille). Les boutons − et + replient et rouvrent leur contenu sans perdre la taille mémorisée. Les réglages permettent de réinitialiser taille et position. Sur mobile, disposition responsive inchangée.
- Guidage : premier coup agrandi et animé, indication de mauvaise face ou de mauvais sens. Un demi-tour accepte les deux sens. Après deux coups non conformes consécutifs, le guidage est suspendu : 1,5 s sans mouvement puis calcul d'un trajet vérifié vers le même état cible. Le délai recommence à chaque mouvement, pas à chaque état reçu. La correction d'une erreur isolée reste immédiate. En mode connecté, le chrono ne démarre qu'une fois l'état cible atteint. Ce mécanisme est une heuristique, pas un détecteur d'intentions ; si l'échauffement atteint exactement la cible pendant le guidage, l'état devient prêt.
- Historique : quatre durées au-dessus de la barre CFOP ; repères cliquables de fin de croix, des quatre paires, F2L, OLL, PLL dans la relecture. Le choix de couleur de la croix est partagé avec le rapport. Les temps sont cumulés depuis le départ dans la relecture, tandis que le rapport présente les durées des phases. Les limites estimées sont signalées.
- Les dimensions des fenêtres sont enregistrées localement, sans modification du format des sauvegardes. Installation et validation matérielle Android toujours à confirmer.

### v0.4.3 — Apparence, animations et retour de réussite

- L'attente de 1,5 s après des mouvements non conformes est silencieuse : pas de texte d'échauffement dans le mélange ni sous le chrono. Le trajet reste recalculé vers la cible originale. Les erreurs isolées gardent leurs indicateurs. Le nouveau coup actif et les suivants bénéficient d'une transition courte, sans redémarrage lors d'une notification identique.
- Les fenêtres Repères et 5 derniers temps redimensionnent aussi leur typographie et leur espacement, selon la largeur et la hauteur. Leur repli/déploiement dure 190 ms sans déplacer le cube. Les fenêtres d'entraînement utilisent la même animation. Réglages → Apparence permet de la désactiver. Les anciens réglages qui imposaient l'arrêt des animations sont migrés une fois ; les préférences explicites de la nouvelle version sont conservées.
- Les 12 palettes existantes ont des accents plus saturés, et la couleur personnalisée est toujours disponible. Le fond Aurore animée et l'import local de PNG/JPEG/WebP/GIF (2 Mio maximum) ne nécessitent aucune connexion. Opacité de l'image/aurore et du fond des fenêtres : 0–100 %, par pas de 1 %. La couleur des fenêtres est indépendante du thème et réinitialisable. L'opacité concerne leur fond, pas les textes. Les fonds animés sont arrêtés ou masqués sous la préférence système de réduction des animations. Pas de vidéo ni de téléchargement de fond distant.
- Le rendu 3D réduit les joints de 4 à 2 px et les marges des faces. Le modèle animé utilise le même espacement ; 80 ms par quart de tour, 115 ms par demi-tour. Aucun changement de l'état mathématique ou du protocole GAN.
- Le Chrono joue un carillon court et affiche un badge « Cube résolu » pendant 1,6 s à la fin d'un solve ordinaire. Le PB conserve son effet distinct, son personnalisé et les confettis. Les deux retours peuvent être testés dans les réglages. Le son requiert une interaction utilisateur préalable et dépend des paramètres audio du navigateur. Les retours visuels respectent la réduction des animations.
- Tests : `npm test` (114), `npm run test:appearance`, `npm run test:compact`, `npm run test:guide-replay`, `npm run test:focus-feedback`, `npm run test:render`, `npm run test:training`. La cadence rAF n'est pas une garantie de FPS sur le matériel réel. Installation Android et GAN physique toujours à valider.

### v0.4.4 — Redimensionnement et transitions
Les repères et cinq derniers temps ont des chiffres plus petits. Glisse le bord droit ou inférieur pour ajuster uniquement la taille de la fenêtre ; glisse le coin inférieur droit pour conserver son ratio et modifier proportionnellement le contenu. Au clavier : flèches sur les poignées, Maj+flèche sur le coin pour la mise à l'échelle. Les dimensions précédentes sont conservées et les anciennes échelles repartent de 100 %.

Réglages → Animations de l’interface : **Activées** force les transitions de l'interface, **Automatiques** respecte la préférence de réduction de mouvement du système, **Désactivées** les rend instantanées. Le focus s'ouvre par fondu et la fin d'un solve fait revenir les fenêtres par fondu et les petites commandes par glissement. Les rotations du cube restent indépendantes.

Si la PWA affiche encore une ancienne version, ferme toutes les fenêtres et tous les onglets Tracube après avoir chargé la nouvelle version, puis rouvre l'application pour laisser le service worker installer/activer sa mise à jour. Ne supprime pas les données du site : cela effacerait les sauvegardes locales.

### v0.4.5 — Fenêtres adaptatives et mélange

Les poignées latérales et inférieures modifient une seule dimension ; la poignée du coin conserve le ratio. Le contenu se réorganise automatiquement en colonnes et ajuste sa taille en fonction de la largeur ET de la hauteur disponibles. Les libellés des repères sont plus contrastés, en semi-gras. Les fenêtres très petites peuvent défiler verticalement pour préserver la lisibilité. Les dimensions précédemment sauvegardées sont conservées ; la réinitialisation reste disponible dans Réglages. Le mélange conserve ses animations et son défilement vertical si nécessaire, sans barre horizontale visible.

### v0.4.6 — Algorithm player and GitHub Pages

- Training cards have an independent **Appris** checkbox; green cards are learned. The random-training pool is a separate **Sélection** checkbox. Existing `mastered` preferences are reused without a schema migration.
- Click any visible algorithm while not executing a timed attempt to open an isolated, closable 3D player. The player starts from the reference case (yellow up, green front), not the live GAN or a randomized AUF, and supports autoplay, pause, stepping, seeking, speed and drag rotation. Opening it does not create an attempt or send Bluetooth commands. It closes when a physical attempt starts or a new exercise begins.
- `.github/workflows/pages.yml` builds and tests on every branch push except `dist`. Only the repository's default branch publishes, avoiding deployment of unfinished feature branches. `scripts/publish-dist.sh` commits the compiled static files at the root of `dist`, preserving branch history. The workflow also deploys the same artifact using GitHub Pages Actions. Set **Settings → Pages → Build and deployment → Source → GitHub Actions**. The built-in `GITHUB_TOKEN` cannot trigger a branch-source Pages build, so this workflow needs no personal access token. The `dist` branch is generated output, not a development branch. If branch protection or environment approval blocks publishing, an administrator must configure the relevant permission. The workflow is included but has not been run on a hosted GitHub repository.
- GitHub Pages and localhost use separate storage origins. Export/import a backup if moving existing data between them.

### v0.4.7 — Entraînement, sessions et presets

- **★** : algorithme de référence vérifié, lorsqu'il existe plusieurs solutions ; ce n'est pas un classement statistique des professionnels.
- Coche les cas souhaités puis « Entraîner un cas de la sélection ». La sélection peut comprendre plusieurs familles et slots. En mode GAN, le résultat reste affiché jusqu'au prochain mouvement physique, qui déclenche la mise en position suivante. Sans cube connecté, le bouton du chrono ou Espace prépare un autre essai manuel ; la petite icône de mélange reste disponible.
- La fenêtre Algorithmes possibles est à gauche par défaut sur ordinateur et peut être déplacée ou redimensionnée. Les positions déjà personnalisées sont conservées ; les réinitialiser dans Réglages pour retrouver la nouvelle disposition.
- Réglages : six nouvelles familles typographiques système, presets d'apparence enregistrables et réutilisables, liste des sessions avec nombre de solves et suppression confirmée. Impossible de supprimer la dernière session. Les tentatives CFOP sont indépendantes des sessions de solves.
- Un premier preset secret peut être débloqué par le nom d'une session. Le déblocage est stocké dans la sauvegarde, indépendamment de la session ; une courte mélodie originale est jouée au déblocage et à l'application, avec bouton d'arrêt. Le nom déclencheur est documenté dans DECISIONS.md (spoiler).
- Les détails de l'historique se déplient en 280 ms si les animations d'interface sont activées. Le workflow Pages existant est conservé.
- `npm test` : 120 tests ; `npm run test:presets`, `npm run test:training`, `npm run test:training-estimate` et `npm run test:guide-replay` vérifient les principaux parcours dans Chromium avec données et GAN simulés.

### v0.4.8 — Presets, musique et succès
Crée une session `Rzizi`, `AD` ou `mogbang` pour activer le preset secret correspondant. Dans Réglages → Presets d’apparence, utilise **Choisir musique** (8 Mio maximum, audio compatible navigateur) puis **Appliquer** pour écouter le fichier. Modifie l’apparence et les sons dans Réglages, puis **Actualiser** sur le preset secret pour conserver les choix. Une prochaine session portant le même nom réactive ces réglages et la musique. Supprimer la session ne supprime pas le preset. **Couper la musique** arrête la piste. Aucun morceau tiers n’est fourni. Les sons PB/fin de solve sont importables séparément (1 Mio, 15 s maximum) et inclus dans les presets nommés et l’export JSON. Les succès sont calculés à partir des résolutions conservées, pénalités comprises, DNF exclus. Les réglages de taille des panneaux restent communs à tous les cas et locaux à l’appareil.

### v0.4.10 — Easter eggs et position du cas
- Aperçu du cas ancré en bas à gauche (12 px du bord sur ordinateur), sous la fenêtre d'algorithmes par défaut ; masqué en focus.
- Premier déblocage d'un preset secret : confettis et notification temporaire (4 s), sans effet sonore PB. La musique du preset reste jouée normalement.
- Suppression des presets secrets depuis les réglages, avec confirmation : retire le preset et son déblocage, sans supprimer les sessions ni leurs temps. L'apparence active n'est pas réinitialisée ; la prochaine création d'une session du même nom permet de retrouver le preset par défaut.
- mogbang : palette Violet, panneaux #241333. Migration des anciens réglages ambre/brun par défaut, sans écraser les couleurs personnalisées.
- Publication : `git add .`, `git commit -m "Update Khube to v0.4.10"`, `git push origin master` (si master est la branche principale). Source Pages : GitHub Actions. Les médias intégrés au build sont publiquement accessibles ; publier seulement les ressources pour lesquelles on dispose des autorisations nécessaires.

### v0.4.11 — Apparence et cube 3D
- Nouveau réglage par défaut : fond Papier, palette personnalisée rouge RGB (255, 0, 0), polices interface et chrono monospace. Le thème sombre est conservé. La correction de contraste adapte l'accent affiché ; la couleur enregistrée est exactement #ff0000. Les réglages existants sont conservés ; Réinitialiser l'apparence applique les nouveaux paramètres.
- Réglages → Flou du fond d’écran : 0–100 %, correspondant à un rayon de 0–24 px, enregistré dans les presets. Le flou ne touche pas les éléments de l'interface.
- Les libellés CFOP restent centrés sur leur segment ; ils sont décalés verticalement en cas de collision. Les étapes sans durée restent séparées, avec les mentions SKIP conservées.
- Cube 3D : stickers plus arrondis, ombrage subtil et plastique sombre, y compris pendant les mouvements. Inspiration visuelle : capture publique d'Acubemy (https://acubemy.com/feature_3.png), sans réutilisation de leur modèle ni de leurs ressources. Capture du pointeur stabilisée pour l'orientation à la souris.

### v0.4.12 — Cube et navigation
- Retour aux stickers à coins légèrement arrondis (4 px), joints 3,6 px et plastique #151716 ; capture du pointeur conservée.
- Centrage stable des onglets sur ordinateur : gouttières symétriques et grilles indépendantes de l'état du catalogue d'entraînement.


### Tracube 0.4.13

Chrono principal sans bouton Démarrer : espace sur ordinateur, appui tactile hors commandes sur smartphone, glisser pour orienter le cube sans déclencher le chrono. Inspection facultative de 15 s, pénalités +2 / DNF, et probabilités CFOP calculées par classe d’états. Les probabilités F2L sont conditionnelles au dernier slot (les autres étant résolus). Les anciens identifiants de stockage, URL GitHub et applicationId Android sont volontairement conservés pour ne pas rendre les données historiques inaccessibles. Le code Web et l’enveloppe Capacitor restent communs.
