# État de la nouvelle phase 5

| Phase | État | Critère de sortie restant |
|---|---|---|
| 5.0 | Projet natif et moteur JVM créés | Build APK CI, dépendances transitives et licences, tests Android |
| 5.1 | Moteur chrono/inspection/multiphase testé, UI écrite | Validation tactile, génération random-state, réglages Cubic Timer restants |
| 5.2 | Room/DataStore, filtres, historique, moyennes historiques, graphiques et sauvegarde Android codés | Validation stockage/flux Android, import Web, import CSV |
| 5.3 | Catalogue intégral et moteur de notation portés/testés, interface manuelle écrite | Tests UI, modes virtuel, AUF, algorithmes personnels, progression avancée |
| 5.4 | À faire | BLE Gen4, pertes de paquets, inspection et exercices connectés |
| 5.5 | Palettes et fonds unis, contraste, indicateur de contact et confettis codés | 3D, fonds/opacité/flou, presets, audio et succès |
| 5.6 | À faire | Emulateur, GAN physique, performance, APK signé |

## Choix d'architecture

- `core`: modèle de stickers/rotations, notation, objectifs de cas, chronomètre monotone et statistiques indépendants d'Android. Les signatures de référence proviennent du moteur web. Aucun code GPL importé.
- `app`: Compose/Material 3, ViewModel/StateFlow, Room et DataStore. Dépendances directes épinglées ; verrouillage des transitives et audit après résolution Gradle. Aucun accès Internet ni Bluetooth déclaré pour cette première version.
- `cfop.tsv`: export exact des identifiants, familles, slots, mises en position, variantes et signatures. Les données de référence conservent leurs notices MIT. Les médias privés des presets web ne sont pas inclus.
- Pas de prétention à la parité complète Cubic Timer. Référence fonctionnelle : https://github.com/hato-ya/CubicTimer/blob/master/app/src/main/res/xml/prefs.xml . Appui/inspection/précision/saisie/multiphase/affichage/statistiques de session sont dans le premier incrément ; sons, croix/X-cross, stackmat, timers externes, swipe, alertes et réglages avancés restent à faire.
- La branche `android-native` ne remplace pas `master`. Le workflow Pages existant est conservé.

Alpha02 : 10 436 vérifications JVM réussies. La validation tactile de l’alpha01 a été confirmée par l’utilisateur. Les nouvelles interfaces, sauvegardes et réglages doivent encore être validés sur téléphone.

### Alpha03
- Révision des écrans Chrono/Historique/Stats, catégories 2×2–7×7 et OH/BLD, migration Room non destructive 1→2, fond local et transitions. Portage connecté CFOP et BLE, mélanges uniformes et rendu 3D restent à faire.
- Tests manuels à faire : appui dans chacune des zones libres et contrôle de non-déclenchement sur boutons ; inspection focus ; +2/DNF/suppression ; migration depuis alpha02 ; changement d'événement ; GIF/WebP en avant-plan/arrière-plan ; graphiques avec DNF et longs historiques ; portrait/paysage. Aucune validation Android physique n'est revendiquée.

## Incrément alpha04
- Polissage natif de l'interface, transitions, retour tactile, polices et contraste. Aperçus exacts du mélange pour les huit catégories.
- Catalogue CFOP en perspective et statut Appris ; les 164 diagrammes F2L sont comparés au générateur web. L'aperçu animé d'algorithme reste 2D. Bluetooth et moteur 3D interactif restent des étapes distinctes.
- Validation locale : 13 128 contrôles JVM ; compilation Compose et essais matériels à confirmer.
