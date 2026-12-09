# Khûbe Android — reconstruction native

Branche autonome créée depuis master (Khûbe Web). Aucun fichier ni moteur Twisty Timer n'est nécessaire. L'ancien prototype reste sur android/twisty-foundation.

## Version 0.3.0-rebuild

- Android natif Java 17, API 26 minimum, AGP 8.7.3 / Gradle 8.9 / SDK 35. Aucun WebView ni bibliothèque runtime tierce.
- Package distinct com.khube.nativeapp : installation côte à côte avec le prototype.
- Chrono monotone, maintien/relâchement, arrêt tactile, pénalités, historique, sessions, SQLite, statistiques et PB.
- Rendu 2D et isométrique dessiné par le moteur de cube natif ; navigation par pictogrammes fins.
- Catalogue généré depuis les données et le moteur CFOP de Khûbe Web, avec les quatre slots F2L, OLL, PLL et 2-look. Alternatives validées par le moteur Web ; setup et état comparés au moteur Android.
- Entraînement manuel et virtuel par cas, sélection, guidé/mémoire/chrono, répétition/aléatoire/pondéré, AUF, orientation du mélange, algorithme préféré et personnalisé validé, aperçu pas à pas et lecture, apprentissage et historique par cas. Les tentatives virtuelles sont vérifiées par le moteur ; les tentatives manuelles ne le sont pas. TPS virtuels comptés en mouvements de face (demi-tour = un mouvement).
- Palettes indépendantes, fonds et accents personnalisés, images/GIF, opacité, flou Android 12+, tailles, polices indépendantes, afficheur digital, animations, sons PB/fin, musique locale de preset et presets persistants.
- Migration SQLite v1 -> v2 additive : métadonnées des tentatives, sans effacer l'historique.

## Construction
Depuis la racine du dépôt : compiler TypeScript avec tsc 5.8.3, exécuter node apps/android-native/generate-catalogue.mjs, puis gradle -p apps/android-native assembleDebug avec JDK 17 et SDK 35. Le workflow Native Android effectue ces étapes et les tests Java (états, notation fixe, objectifs des algorithmes).

## Limites
Mélanges 3×3 par mouvements aléatoires, pas encore random-state WCA. Inspection, autres puzzles, import/export et migration des données du prototype, Bluetooth GAN/TPS matériels et reconstruction connectée restent à porter. Les animations du cube sont actuellement des transitions de stickers, non des rotations 3D de couches. Le déplacement libre/redimensionnement des panneaux, les presets secrets du Web et la réinitialisation de leurs positions ne sont pas encore portés. Les polices système Android sont des équivalents des familles Web ; le GIF animé requiert Android 9+ et le flou Android 12+. Les fonds sont atténués pour préserver le contraste. La révision pondérée est une heuristique, non un calendrier de répétition espacée. Les tests instrumentés Android et les essais sur appareils physiques restent nécessaires. Le PB affiché est global 3×3, toutes sessions, alors que Best affiche le record de la session.
Les notices des données de Khûbe sont embarquées dans l'APK ; consulter THIRD_PARTY_NOTICES.md à la racine.

La page Chrono ne défile plus : répartition adaptative des zones, version paysage, mode focus accessible dans l’en-tête. Le catalogue est groupé et ses schémas natifs reprennent exactement les formes produites par Khûbe Web. Les coches et la sélection sont indépendantes ; appui long pour entrer en mode sélection.
