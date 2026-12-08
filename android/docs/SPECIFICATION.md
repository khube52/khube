# PROJET KHÛBE — PHASE 5 : APPLICATION ANDROID NATIVE

## Rôle

Agis comme un ingénieur logiciel senior spécialisé en développement Android natif, architecture logicielle, UX/UI mobile, Bluetooth Low Energy, rendu 3D et speedcubing.

Tu dois concevoir, développer, tester et compiler une application Android complète nommée **Khûbe**.

Ne te limite pas à proposer du code théorique ou des maquettes. Produis des fichiers sources fonctionnels, des tests et, lorsque l'environnement de compilation le permet, un APK installable.

## 1. Contexte et objectif

La phase 5 initialement prévue est abandonnée.

Le projet consiste désormais à développer une application Android native indépendante de la version web de Khûbe.

L'application doit combiner :

- Le minimalisme et l'ergonomie mobile de Cubic Timer.
- Les fonctionnalités de chronométrage d'un timer de speedcubing complet.
- La connexion aux smart cubes de Khûbe.
- Le système avancé d'entraînement CFOP de Khûbe.
- Une personnalisation poussée de l'interface.

Cubic Timer constitue la référence principale en matière d'ergonomie, d'organisation des écrans et de comportement du chronomètre.

La partie entraînement constitue la principale valeur ajoutée de Khûbe.

## 2. Architecture technique

Privilégier les technologies suivantes :

- Kotlin.
- Jetpack Compose et Material 3 personnalisé.
- Android SDK natif.
- Gradle avec versions de dépendances verrouillées.
- Architecture MVVM et séparation des responsabilités.
- Room pour les résolutions, sessions et entraînements.
- DataStore pour les préférences.
- Coroutines et StateFlow.
- API Bluetooth Low Energy natives d'Android.
- Horloge monotone pour les mesures de temps.

Créer un projet Android distinct de la version web.

Ne pas utiliser une simple WebView pour encapsuler le site existant.

Réutiliser les données, concepts, algorithmes et tests de Khûbe v0.4.12 lorsque cela est pertinent. Porter les moteurs TypeScript vers Kotlin en conservant leur comportement.

Préserver la version web existante et son déploiement GitHub Pages.

L'application doit fonctionner hors ligne, sans compte obligatoire, sans publicité, sans serveur distant et sans collecte de données personnelles.

Conserver une licence MIT et vérifier la compatibilité des dépendances. Ne pas intégrer directement du code GPL sans décision explicite concernant la licence.

## 3. Philosophie de l'interface

Créer une interface mobile élégante, minimaliste, rapide et cohérente.

S'inspirer fortement de Cubic Timer dans son ergonomie, sans copier ses ressources graphiques ni son identité.

Principes :

- Chronomètre très lisible et parfaitement centré.
- Mélange affiché dans la partie supérieure.
- Statistiques secondaires discrètes.
- Navigation facilement accessible au pouce.
- Aucun décalage du chronomètre lors d'un changement d'état.
- Animations fluides et non intrusives.
- Aucun défilement nécessaire sur l'écran principal.
- Respect des zones système Android.
- Adaptation aux smartphones et tablettes.
- Prise en charge du mode portrait et paysage.

Utiliser une navigation principale comprenant :

1. Chronomètre.
2. Historique.
3. Statistiques.
4. Entraînement.
5. Réglages.

Les réglages avancés ne doivent pas encombrer l'écran principal.

## 4. Chronomètre

Développer un chronomètre utilisable indépendamment de tout périphérique Bluetooth.

Fonctionnalités :

- Appui prolongé configurable.
- Indicateur rouge pendant la préparation.
- Indicateur vert lorsque le chrono est armé.
- Démarrage au relâchement.
- Arrêt au toucher.
- Saisie manuelle des temps.
- Annulation d'une tentative.
- Pénalités +2 et DNF.
- Génération et renouvellement des mélanges.
- Possibilité de répéter un mélange.
- Affichage facultatif du cube mélangé.
- Affichage des centièmes ou millièmes.
- Masquage facultatif du temps pendant la résolution.
- Maintien facultatif de l'écran allumé.
- Retour visuel, sonore et haptique configurable.
- Chronométrage manuel en plusieurs étapes.
- Mode focus.

Implémenter des mélanges 3×3 à état aléatoire avec une méthode vérifiée et une licence compatible.

Ne pas présenter un simple mélange à mouvements aléatoires comme un mélange officiel WCA.

Générer le prochain mélange en arrière-plan de l'application, sans bloquer l'interface.

## 5. Inspection

Implémenter une inspection optionnelle de 15 secondes.

Prévoir :

- Activation et désactivation.
- Durée configurable pour les entraînements libres.
- Compte à rebours.
- Alertes à 8 et 12 secondes.
- Alertes vocales, sonores ou vibratoires.
- Pénalité +2 à partir de 15 secondes en mode WCA.
- DNF à partir de 17 secondes.
- Annulation.
- Fonctionnement en mode manuel et connecté.

Distinguer précisément le temps d'inspection du temps de résolution.

Tester les seuils à la milliseconde près.

## 6. Parité fonctionnelle avec Cubic Timer

Auditer les options de la version de référence de Cubic Timer et établir un tableau de correspondance des fonctionnalités.

Reproduire notamment :

- Les réglages d'inspection.
- Les comportements de démarrage et d'annulation.
- La précision et la fréquence d'actualisation du chrono.
- La saisie manuelle.
- Le chronométrage multiphase.
- Les réglages de mélange.
- Les indications facultatives de croix et X-cross.
- Les statistiques de session.
- Les dernières résolutions.
- Les actions rapides.
- Les réglages de taille du texte et du mélange.
- Les alertes de records et de limites de temps.
- Les options de navigation par glissement.
- Les réglages des graphiques et moyennes.

Traiter séparément la compatibilité avec les chronomètres Bluetooth externes et les Stackmat USB. Ne pas les confondre avec les cubes connectés.

Ne jamais déclarer une option compatible tant qu'elle n'a pas été implémentée et testée.

Le 3×3 est prioritaire. Prévoir une architecture extensible aux autres puzzles et disciplines.

## 7. Sessions et historique

Permettre de :

- Créer, renommer, sélectionner et supprimer des sessions.
- Consulter les résolutions par session.
- Modifier les pénalités.
- Ajouter des commentaires.
- Trier et filtrer les résultats.
- Consulter le détail d'une résolution.
- Retrouver son mélange.
- Supprimer une résolution avec confirmation.
- Exporter et importer les données en JSON et CSV.

Prévoir la migration des sauvegardes JSON de Khûbe Web.

Préserver les identifiants historiques des cas CFOP, les préférences et les temps importés.

Garantir la persistance des données après fermeture, redémarrage ou mise à jour de l'application.

## 8. Statistiques

Calculer et afficher :

- Meilleur temps.
- Moyenne et médiane.
- Nombre de résolutions.
- Écart-type.
- Mo3.
- Ao5, Ao12, Ao50, Ao100 et Ao1000.
- Meilleures moyennes historiques.
- Statistiques journalières et par session.
- Temps moyen par étape CFOP lorsque les données sont disponibles.
- Nombre de mouvements et TPS.

Créer des graphiques interactifs :

- Évolution des temps.
- Évolution des moyennes.
- Répartition des temps.
- Comparaison des sessions.
- Progression des étapes CFOP.
- Progression des algorithmes appris.

Appliquer correctement les pénalités, les DNF et les règles de moyennes tronquées.

## 9. Connexion Bluetooth

La connexion doit être facultative.

Priorité matérielle : **GAN i4 Maglev UV, protocole Gen4**.

Porter le protocole BLE déjà développé dans Khûbe :

- Recherche et connexion aux périphériques.
- Décodage des mouvements.
- Décodage des états complets.
- Lecture du gyroscope.
- Niveau de batterie.
- Horodatage provenant du cube.
- Gestion du compteur circulaire de mouvements.
- Récupération des mouvements manquants.
- Détection des désynchronisations.
- Reconnexion contrôlée.
- Mise à jour du modèle virtuel.

Utiliser les permissions Android appropriées à chaque version du système.

Ne pas demander de permissions inutiles. Ne jamais intégrer l'adresse MAC personnelle dans les sources ou les journaux publics.

En mode connecté :

1. Générer le mélange.
2. Guider l'utilisateur vers l'état attendu.
3. Vérifier la concordance du cube physique.
4. Armer le chronomètre.
5. Gérer l'inspection si elle est activée.
6. Démarrer au premier mouvement de résolution.
7. Arrêter lorsque le cube est résolu.
8. Confirmer l'état final avant d'enregistrer un résultat valide.

Une perte de données ne doit jamais provoquer l'enregistrement d'un faux record.

Préserver le résumé CFOP, les TPS et le replay des mouvements.

## 10. Visualisation du cube

La visualisation ne doit pas être obligatoire.

Proposer dans les réglages :

- Cube masqué.
- Représentation 2D.
- Représentation 3D.

Masquer le cube par défaut sur l'écran principal afin de privilégier l'ergonomie de Cubic Timer.

Le modèle 3D doit reprendre l'apparence de Khûbe v0.4.12 :

- Stickers légèrement arrondis.
- Joints légèrement espacés.
- Plastique sombre.
- Rotations fluides.
- Orientation tactile.
- Synchronisation avec le gyroscope du cube connecté.
- Recentrage.

Séparer le moteur mathématique du moteur de rendu.

La désactivation du rendu 3D ne doit jamais désactiver le Bluetooth ni affecter le chronométrage.

## 11. Entraînement CFOP — priorité majeure

Reprendre intégralement les fonctionnalités d'entraînement de Khûbe Web.

### Catalogue

Inclure :

- Les 41 cas F2L pour chacun des quatre slots.
- Les 57 cas OLL.
- Les 21 cas PLL.
- Le 2-look OLL.
- Le 2-look PLL.

Cela représente 258 configurations dans le catalogue existant, variantes de slots et étapes 2-look comprises.

Ne pas recréer arbitrairement un catalogue simplifié.

### Présentation des cas

Chaque cas doit posséder :

- Son nom.
- Sa représentation visuelle exacte.
- Sa famille.
- Son mélange de mise en position.
- Un algorithme de référence.
- Des algorithmes alternatifs.
- Une indication de l'algorithme recommandé.
- Un lecteur 3D animé.
- Un statut d'apprentissage.
- Ses statistiques propres.

Ne qualifier un algorithme de populaire que si cette affirmation repose sur une source vérifiable.

Permettre l'ajout d'algorithmes personnalisés avec vérification mathématique.

### Modes d'entraînement

Proposer :

- Mode guidé.
- Mode mémoire.
- Mode chronométré.
- Répétition du même cas.
- Tirage aléatoire parmi les cas sélectionnés.
- Tirage pondéré par les difficultés observées.
- AUF aléatoire pour les cas compatibles.

Permettre l'entraînement avec :

- Un cube physique non connecté.
- Un cube Bluetooth.
- Un cube virtuel manipulable.

### Entraînement connecté

Reconnaître précisément l'état cible de chaque cas.

Guider la mise en position depuis un état arbitraire.

Démarrer automatiquement au premier mouvement pertinent et terminer lorsque l'objectif du cas est atteint.

Une OLL ne nécessite pas que la PLL soit résolue.

Une F2L ne nécessite pas que l'ensemble du cube soit résolu.

Conserver le dernier résultat visible après un essai. Préparer automatiquement l'essai suivant au prochain mouvement approprié, sans imposer un bouton « Nouvel essai ».

### Apprentissage

Prévoir des filtres :

- Tous les cas.
- Non appris.
- En cours d'apprentissage.
- Appris.
- Sélection personnelle.

Afficher la progression par famille ainsi que le meilleur temps, les moyennes, le taux de réussite et le temps de réaction.

Distinguer les essais manuels des essais vérifiés par le cube.

## 12. Personnalisation

Reprendre les possibilités de personnalisation de Khûbe et les adapter aux contraintes mobiles :

- Thème clair, sombre ou système.
- Palettes prédéfinies.
- Couleur d'accent personnalisée en RGB ou hexadécimal.
- Couleurs des fenêtres.
- Opacité des fenêtres.
- Fonds prédéfinis.
- Images de fond personnelles.
- Opacité du fond.
- Flou du fond de 0 à 100 %.
- Polices indépendantes pour l'interface et le chrono.
- Taille du chrono, du mélange et du cube.
- Activation individuelle des éléments affichés.
- Sons personnalisés.
- Animations configurables.

Preset initial de Khûbe :

- Fond Papier.
- Accent RGB (255, 0, 0).
- Interface monospace.
- Chronomètre monospace.

Permettre d'enregistrer, nommer, actualiser, appliquer, exporter et supprimer des presets complets.

## 13. Célébrations, easter eggs et succès

Lorsqu'un record personnel valide est battu :

- Afficher une animation de confettis.
- Afficher une notification temporaire.
- Jouer un son facultatif.
- Faire disparaître automatiquement l'animation.

Ne pas déclencher de faux record lors de la première tentative, après un DNF ou avec un temps non fiable.

Conserver le système de presets secrets déclenchés par les noms de session, notamment Rzizi, AD et mogbang.

Permettre leur suppression et leur redécouverte.

La découverte doit déclencher les confettis, mais pas le son de PB. La musique du preset reste indépendante.

Utiliser des ressources personnelles importées localement ou autorisées à la redistribution.

Conserver une section Succès avec des objectifs de progression facultatifs, sans obligation quotidienne ni mécanisme de pression.

## 14. Performance et fiabilité

Objectifs :

- Interface fluide, cible de 60 images par seconde sur un appareil compatible.
- Aucun traitement lourd sur le thread principal.
- Chronométrage indépendant de la fréquence de rendu.
- Faible consommation de batterie.
- Rendu 3D suspendu lorsqu'il est masqué.
- Gestion correcte du cycle de vie Android.
- Aucune perte de données lors d'une rotation d'écran.
- Récupération contrôlée après une interruption.
- Respect des réglages d'accessibilité.

## 15. Méthode de développement

Diviser la nouvelle phase 5 en étapes successives :

- 5.0 : audit, architecture et initialisation du projet.
- 5.1 : chronomètre natif, inspection et mélanges.
- 5.2 : sessions, historique et statistiques.
- 5.3 : portage du moteur CFOP et entraînement complet.
- 5.4 : Bluetooth GAN et entraînement connecté.
- 5.5 : visualisation 3D, personnalisation et célébrations.
- 5.6 : stabilisation, tests matériels et APK final.

À chaque étape :

1. Produire des modifications réelles des sources.
2. Compiler le projet lorsque les outils sont disponibles.
3. Exécuter les tests pertinents.
4. Vérifier l'interface.
5. Documenter les décisions et limites.
6. Fournir une version exploitable.
7. Préserver les fonctionnalités déjà validées.

Ne pas inventer de résultats de tests.

Distinguer les tests unitaires, les simulations, les tests sur émulateur et les tests physiques.

## 16. Livraison et GitHub

Créer un espace Android indépendant dans le dépôt existant, ou une branche dédiée durant le développement initial.

Ne pas perturber le workflow GitHub Pages.

Ajouter un workflow GitHub Actions spécifique à Android permettant :

- La compilation.
- Les tests unitaires.
- Les contrôles de qualité.
- La génération de l'APK debug.
- Le téléchargement de l'APK comme artifact.
- La publication ultérieure de versions signées.

Ne jamais publier de clé privée de signature.

Fournir le code source, l'APK lorsqu'il a effectivement été compilé, les instructions d'installation et les résultats des tests.

## Instruction finale

Commencer par auditer la version Khûbe v0.4.12 et les fonctionnalités de Cubic Timer.

Définir l'architecture native et le plan de portage des moteurs existants.

Développer une application réellement fonctionnelle, pas seulement une interface de démonstration.

Privilégier la qualité, la fiabilité et l'ergonomie mobile plutôt que l'accumulation de fonctionnalités superficielles.

En cas de difficulté technique, diagnostiquer le problème, proposer une solution et documenter les limites sans prétendre avoir réalisé une opération non vérifiée.