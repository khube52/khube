# Khûbe Android 0.5.0-alpha01

Première livraison native (phases 5.0–5.1 partielles, premières briques 5.2–5.3). Projet Kotlin / Compose, sans WebView ni connexion réseau requise à l'exécution. Android 8 (API 26) et supérieur, SDK de compilation 35, JDK 17, Gradle 8.9. Le projet web v0.4.12 reste distinct.

## Compiler

Ouvrir ce dossier dans Android Studio avec JDK 17, SDK 35 et Gradle 8.9. Le wrapper binaire n'est pas fourni : installer Gradle 8.9 ou exécuter `gradle wrapper --gradle-version 8.9` avec une installation de Gradle 8.9. Puis :

```sh
gradle :core:test :app:assembleDebug
```

APK attendu : `app/build/outputs/apk/debug/app-debug.apk`. Il s'agit d'une version de développement, non signée pour une distribution officielle. Pour un dépôt intégrant déjà Khûbe Web, copier le projet dans `android/` et `.github/workflows/android.yml` à la racine du dépôt. Le workflow est réservé à la branche `android-native` ; il ne publie pas GitHub Pages.

## Fonctionnement prévu dans cette alpha

- Chrono tactile manuel, appui prolongé réglable, inspection avec seuils 15/17 s, vibrations, précision 2/3 décimales, étapes manuelles, saisie, +2/DNF.
- Mélanges provisoires à mouvements aléatoires (explicitement non WCA), aperçu du cube 2D optionnel, mode focus.
- Room : sessions, historiques, commentaires, pénalités, sélection et progression CFOP. DataStore : réglages, couleur RGB et thèmes. Navigation native, polices monospace.
- Statistiques de session, graphiques Canvas, notification/confettis pour un record strict. Catalogue exporté de Khûbe Web : 258 cas, 862 séquences validées mathématiquement. Entraînement manuel, aperçu 2D pas à pas, sélection de cas et choix d'algorithme.

## Vérification

Le moteur Kotlin pur compile avec kotlinc 1.9.0/JDK 21 dans l'environnement de travail. `bash scripts/test-core.sh` a exécuté 1 569 vérifications, notamment les seuils d'inspection, les inversions, les signatures exactes et toutes les alternatives CFOP. Le SDK Android et Gradle n'étaient pas disponibles localement et le téléchargement a échoué (DNS). L'analyse syntaxique des fichiers Android sans leurs dépendances ne remplace ni une compilation Android ni un test instrumenté. Le workflow doit confirmer la compilation et les tests Gradle. Aucune validation visuelle, sur émulateur ou téléphone, n'est revendiquée.

## À faire

Mélanges à état aléatoire, répétition explicite du mélange, sons/voix, alertes complètes, imports/exports/migration Web, moyennes historiques et comparaisons, entraînement virtuel et connecté, AUF/pondération/algorithmes personnalisés, Bluetooth GAN, replay/CFOP connecté, rendu 3D, presets complets/easter eggs/succès, accessibilité et validation sur téléphone. Voir `docs/SPECIFICATION.md` et `docs/ROADMAP.md`.
