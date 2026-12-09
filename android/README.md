# Khûbe Android 0.5.0-alpha02

Deuxième alpha native : corrections d’ergonomie et phase 5.2, historique et statistiques avancées. Projet Kotlin / Compose, sans WebView ni connexion réseau requise à l'exécution. Android 8 (API 26) et supérieur, SDK de compilation 35, JDK 17, Gradle 8.9. Le projet web v0.4.12 reste distinct.

## Compiler

Ouvrir ce dossier dans Android Studio avec JDK 17, SDK 35 et Gradle 8.9. Le wrapper binaire n'est pas fourni : installer Gradle 8.9 ou exécuter `gradle wrapper --gradle-version 8.9` avec une installation de Gradle 8.9. Puis :

```sh
gradle :core:test :app:assembleDebug
```

APK attendu : `app/build/outputs/apk/debug/app-debug.apk`. Il s'agit d'une version de développement, non signée pour une distribution officielle. Pour un dépôt intégrant déjà Khûbe Web, copier le projet dans `android/` et `.github/workflows/android.yml` à la racine du dépôt. Le workflow est réservé à la branche `android-native` ; il ne publie pas GitHub Pages.

## Fonctionnement prévu dans cette alpha

- Chrono tactile manuel, appui prolongé réglable, inspection avec seuils 15/17 s, vibrations, précision 2/3 décimales, étapes manuelles, saisie, +2/DNF.
- Mélanges provisoires à mouvements aléatoires (explicitement non WCA), aperçu du cube 2D optionnel, mode focus.
- Room : sessions, historiques, commentaires, pénalités, sélection et progression CFOP. DataStore : réglages, couleur RGB et thèmes. Navigation native, police sans empattement et chiffres tabulaires.
- Statistiques de session, graphiques Canvas, notification/confettis pour un record strict. Catalogue exporté de Khûbe Web : 258 cas, 862 séquences validées mathématiquement. Entraînement manuel, aperçu 2D pas à pas, sélection de cas et choix d'algorithme.

## Vérification

Le moteur Kotlin pur compile avec kotlinc 1.9.0/JDK 21 dans l'environnement de travail. `bash scripts/test-core.sh` a exécuté 10 436 vérifications, notamment les seuils d'inspection, les inversions, les signatures exactes et toutes les alternatives CFOP. Le SDK Android et Gradle n'étaient pas disponibles localement et le téléchargement a échoué (DNS). L'analyse syntaxique des fichiers Android sans leurs dépendances ne remplace ni une compilation Android ni un test instrumenté. Le workflow doit confirmer la compilation et les tests Gradle. Aucune validation visuelle, sur émulateur ou téléphone, n'est revendiquée.

## À faire

Mélanges à état aléatoire, répétition explicite du mélange, sons/voix, alertes complètes, migration Web, sauvegarde des réglages et import CSV, entraînement virtuel et connecté, AUF/pondération/algorithmes personnalisés, Bluetooth GAN, replay/CFOP connecté, rendu 3D, presets complets/easter eggs/succès, accessibilité et validation sur téléphone. Voir `docs/SPECIFICATION.md` et `docs/ROADMAP.md`.

## Nouveautés alpha02

- Chrono centré dans une zone symétrique, hauteur réservée pour navigation et titres ; messages superposés sans déplacement du contenu. Statistiques et cartes alignées, Roboto/sans-serif avec chiffres tabulaires. Le maintien et l’armement conservent leurs couleurs d’état.
- Huit palettes d’accent nommées (Ardoise, Océan, Sauge, Émeraude, Lavande, Ambre, Rose, Graphite), accent personnalisé hexadécimal. Huit fonds unis indépendants (Papier, Graphite, Ardoise, Océan, Sauge, Sable, Lavande, Rose poudré), chacun décliné en clair/sombre. Les couleurs choisies persistent dans DataStore ; l’accent affiché est adapté pour maintenir un contraste d’au moins 4,5:1 avec le fond et la surface. Le rouge par défaut de l’alpha01 est remplacé par Ardoise lors de la migration.
- Indicateur de contact facultatif (activé par défaut) dans la zone tactile du chrono principal et de l’entraînement : contour et repère dès le toucher, vert à l’armement, retiré au relâchement ou à l’annulation du geste. Aucun changement de la machine d’état de chronométrage.
- Phase 5.2 : recherche, filtres, moyennes glissantes et historiques jusqu’à ao1000, courbes interactives, statistiques du jour et comparaison des sessions. Sauvegarde JSON Android et export CSV via le sélecteur de fichiers système. Import JSON Android transactionnel en fusion, sans écrasement des identifiants existants. Ne restaure pas encore les sauvegardes Web ni les préférences.
- Mise à jour APK : les signatures debug des runners peuvent différer. Ne pas désinstaller une version contenant des données sans sauvegarde. La version alpha01 ne dispose pas encore du nouvel export JSON ; préserver cette installation si une mise à jour est refusée.
- Tests JVM : 10 436 vérifications, notamment les moyennes, les 176 combinaisons fond/accent et le catalogue. Le rendu Android, la persistance réelle et le contact tactile doivent être testés sur téléphone. Voir GitHub Actions pour la compilation réelle.

## v0.5.0-alpha03 — Navigation et chronométrage mobile
- Écran Chrono : appui sur toute zone non interactive, relâchement pour démarrer, contact pour arrêter. Les commandes et menus conservent leurs gestes propres. Point de contact activable et suivi du doigt ; CFOP conserve son geste central.
- Mélange remonté, zone centrale réservée ; actions OK/+2/DNF et suppression avec confirmation seulement après enregistrement de la tentative, menu pour renouveler ou saisir un temps.
- 8 catégories : 2×2 à 7×7, 3×3 OH et 3×3 BLD ; séparation des résultats par événement, migration Room 1→2 sans suppression, ancien historique affecté à 3×3. Mélanges d'entraînement à mouvements aléatoires (non WCA), aperçu 2D uniquement pour les variantes 3×3. Les catégories BLD et OH sont des catégories manuelles, sans chronométrage spécifique de mémorisation. Les autres puzzles ne sont pas encore pris en charge.
- Réglages en haut à droite ; quatre onglets avec icônes dessinées et fondu de 200 ms désactivable. Focus dès l'inspection, vignette optionnelle. Import d'image locale jusqu'à 20 Mo, animation GIF/WebP sur Android 9+ via ImageDecoder, première image sur Android 8 ; intensité limitée pour protéger le contraste.
- Historique : cartes, dates, numérotation, indication PB courant / historique, recalcul selon pénalités. Stats : graphique en premier, sélection simultanée temps/PB/moyennes, plages 50/150/500/tout, repère tactile, axes et valeurs sélectionnées. Données conservées dans les exports JSON/CSV.
- Tests Kotlin JVM : 12 041 vérifications réussies. Compilation Android, gestes, migration Room et animation d'image à vérifier sur appareil. APK debug : sauvegarder les données avant toute désinstallation en cas de signature différente.

## v0.5.0-alpha04 — Polissage de l'interface et diagrammes
- Couleur de contenu explicite pour le Scaffold transparent, la navigation et les cartes apprises ; barres système synchronisées avec le thème. Inspiration ergonomique Material de Twisty Timer (https://play.google.com/store/apps/details?id=com.aricneto.twistytimer), sans reprise de code ni ressources propriétaires.
- Transition horizontale directionnelle de 180 ms, désactivable. Anneau tactile translucide déclenché uniquement au contact initial, puis effacé en 260 ms, sans suivi du doigt. Les gestes de chronométrage restent identiques.
- Pénalités OK/+2/DNF et suppression rapprochées du temps, sans déplacer le centre du chronomètre. Les écrans courts réduisent les informations secondaires.
- Cinq familles de polices système indépendantes pour l'interface et le chrono (Moderne, Monospace, Serif, Manuscrite, Système). Aucun fichier de police embarqué.
- Aperçu 2D calculé du mélange, 2×2 à 7×7 et variantes 3×3. Activé à la première ouverture de cette version ; ensuite la préférence est persistante. Le dialogue « Voir » permet de consulter les mélanges longs et leur aperçu. Les mélanges demeurent non WCA.
- Diagrammes F2L : portage natif du générateur web v0.4.12, y compris les stickers cibles masqués projetés en bordure. OLL, PLL et 2-look : vues en perspective générées à partir des états existants, avec indices arrière et gauche. Il s'agit de diagrammes statiques en perspective, pas d'un moteur 3D interactif.
- Catalogue : coche Appris et couleur verte lisible dans les deux thèmes ; filtres Tous / À apprendre / Appris ; entraînement aléatoire sur le filtre courant. La sélection historique reste en stockage et sauvegarde pour éviter une migration destructive, mais elle n'est plus utilisée par l'interface.
- Moteur Kotlin : 13 128 vérifications réussies, dont conservation des couleurs, inversion des mélanges, mouvements larges, égalité avec le modèle 3×3 et empreinte de référence des 164 diagrammes F2L. 258 cas / 862 algorithmes conservés. Compilation Android et validation visuelle/tactile restent à confirmer par CI et téléphone.
