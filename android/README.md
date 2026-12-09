# Khûbe Android — 0.1.0-alpha (fondation)

Cette branche prépare une application Android **native**, dérivée de Twisty Timer. Le projet Web reste inchangé. Le code Android modifié est distribué sous GPL-3.0, comme Twisty Timer. Aucun APK validé n'est fourni à ce stade.

## Reproduire le projet

Prérequis : Git, Python 3.8+, Android SDK (plateforme 33 et Build Tools 28.0.3 pour la base historique), JDK compatible avec Gradle 5.4.1 (JDK 8 recommandé). La base AGP 3.5.1 est ancienne et les dépendances JCenter/JitPack peuvent nécessiter une migration avant compilation.

Depuis la racine du dépôt Khûbe :
```sh
git switch android/twisty-foundation
python android/prepare.py --check-catalogue
python android/prepare.py
cd android/workspace
./gradlew assembleDebug
```
Sous Windows : `py -3` puis `gradlew.bat assembleDebug`. Ne pas ajouter le dossier workspace au Git : il contient la base upstream matérialisée. Pour un nouvel essai, utiliser `python android/prepare.py --output android/workspace-2` et conserver les anciens essais. Ouvrir le workspace dans Android Studio si nécessaire. L'APK de débogage, s'il compile, se trouvera sous app/build/outputs/apk/debug/.

Le script récupère exactement le commit Twisty Timer 2fcd6f7d2697a0810f37245ac033f1da12448382, modifie des points d'intégration déterminés (échec explicite si une ancre diffère), superpose le code natif et génère le catalogue local depuis Khûbe Web. Il ne modifie pas les fichiers Web. Le package com.khube.mobile est distinct de Twisty Timer. Les versions historiques du SDK, des bibliothèques et du plugin Gradle sont conservées provisoirement afin de limiter les changements simultanés.

## Contenu de la fondation

- Chrono, historique, statistiques, mélanges et entraîneurs OLL/PLL : moteurs historiques de Twisty Timer conservés.
- Quatrième onglet du ViewPager existant : Entraînement, avec navigation horizontale et libellés.
- Palette Khûbe Sauge sélectionnable (fond charbon, accent sauge, texte clair) et thèmes existants conservés.
- Bibliothèque locale : 41 F2L, 57 OLL, 21 PLL (séquences principales issues des tables Khûbe).
- Coche apprise persistante, indicateurs par famille, filtre non appris, notation sélectionnable.
- Accès aux entraîneurs natifs OLL/PLL depuis le nouvel onglet. Les coches de la bibliothèque sont distinctes de la sélection des cas du moteur Twisty Timer.

## Limites / critères avant livraison

**Compilation et validation sur appareil non réalisées** : le conteneur de développement ne dispose ni du SDK Android ni d'un accès réseau Git direct. La résolution des dépendances Gradle historiques est à vérifier. Les modifications de navigation et de thème sont à tester sur écran étroit, en paysage, en mode clair/sombre et avec changement de configuration. Vérifier également l'aller-retour entraîneur/chronomètre, le verrouillage de la navigation pendant un solve et la persistance des coches.

Cette version ne porte pas encore les représentations 3D CFOP, les alternatives vérifiées, les cas 2-look, l'entraînement F2L, le retour tactile ponctuel ou les nouveaux réglages du chrono. Aucun protocole Bluetooth ni TPS matériel n'est annoncé fonctionnel. Pour le BLE, étudier packages/devices et packages/core (physical, live-tps, solve-analysis) ; écrire des tests de mouvements/horodatage avant de valider le GAN i4 sur appareil. Préserver une séparation entre les données du chrono manuel et connecté.

## Licences

- Twisty Timer : https://github.com/aricneto/TwistyTimer — GPL-3.0 ; conserver LICENSE.txt et les attributions.
- Cubic Timer : https://github.com/hato-ya/CubicTimer — GPL-3.0 ; source de référence, non intégrée à ce stade.
- Khûbe Web : https://github.com/khube52/khube — MIT ; les données et algorithmes repris conservent leurs notices respectives, notamment les tables SpeedCubeDB / @moishy/algsets et andyjudson/cfop (voir THIRD_PARTY_NOTICES.md).

Les fichiers d'intégration Android de ce dossier sont fournis sous GPL-3.0. Le script recopie également les notices d'origine de Khûbe dans le workspace. Avant distribution publique, vérifier toutes les licences des bibliothèques et ressources upstream et fournir le code source correspondant à l'APK.
