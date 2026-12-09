# Khûbe Android — reconstruction native

Branche autonome créée depuis master (Khûbe Web). Aucun fichier ni moteur Twisty Timer n'est nécessaire. L'ancien prototype reste sur android/twisty-foundation.

## Première fondation
- Android natif Java 17, API 26 minimum, AGP 8.7.3 / Gradle 8.9 / SDK 35. Aucun WebView ni bibliothèque runtime tierce.
- Package distinct com.khube.nativeapp : installation côte à côte avec le prototype.
- Chrono monotone, maintien/relâchement, arrêt tactile, pénalités, historique, sessions, SQLite, statistiques et PB.
- Rendu 2D et isométrique dessiné par le moteur de cube natif.
- Catalogue généré depuis les données et le moteur CFOP de Khûbe Web, avec les quatre slots F2L, OLL, PLL et 2-look. Alternatives validées par le moteur Web ; setup et état comparés au moteur Android au chargement.
- Entraînement manuel par cas, sélection, mémoire, guidé, priorisation simple, tentatives distinctes, statistiques par cas. Les probabilités OLL/PLL sont théoriques.
- Thèmes papier/forêt et polices indépendantes ; indicateur tactile.

## Construction
Depuis la racine du dépôt : compiler TypeScript avec tsc 5.8.3, exécuter node apps/android-native/generate-catalogue.mjs, puis gradle -p apps/android-native assembleDebug avec JDK 17 et SDK 35. Le workflow Native Android effectue ces étapes et les tests Java.

## Limites de cette fondation
Mélanges 3×3 par mouvements aléatoires, pas encore random-state WCA. Inspection, autres puzzles, import/export et migration des données du prototype, fond d'écran image/GIF, animation de cube, algorithmes personnalisés, Bluetooth/TPS et reconstruction connectée restent à porter. Les cartes et essais manuels ne vérifient pas physiquement l'état du cube. La méthode de révision est une heuristique, pas un vrai calendrier de répétition espacée. Les tests instrumentés Android et les essais sur appareils physiques restent nécessaires. Le PB affiché est global 3×3, toutes sessions, alors que Best affiche le record de la session.
Les notices des données de Khûbe sont embarquées dans l'APK ; consulter THIRD_PARTY_NOTICES.md à la racine.
