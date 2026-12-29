### Exemples Capture

> [!tip] [[Capture Sample/fr/Bureau|Ouvrir le bureau]]
> Choisissez **Jour exemple**, puis **Bilan**. La semaine compte 19 pages de lecture. Terminez la tâche de la veille dans le journal. Dans Œuvres, suivez le lien de Signal vers Orbit. Recherchez `optics` et ouvrez la fiche en parallèle.

[[README|Languages]]

Le coffre contient les extensions, modules et chemins préconfigurés. Les étapes d’installation concernent les copies dans un autre coffre.

#### Premier média

1. Cliquez sur l’icône de capture latérale ou utilisez la commande Media Capture.
2. Collez un lien d’épisode ou de vidéo YouTube/Bilibili complète et récupérez les informations.
3. Vérifiez la destination sous le formulaire et choisissez Enregistrer et ouvrir. Aucune clé API ni Dataview nécessaire pour la capture.

#### Tester la recherche dans les paramètres

1. Dans les paramètres d’Obsidian, recherchez **Préréglages courants**. Ouvrez le résultat pour consulter les options sans cliquer sur **Appliquer le préréglage**.
2. Recherchez **Dossier des couvertures**. Le champ est grisé si **Enregistrer les couvertures localement** est désactivé.
3. Recherchez **TMDB**. Si **Suivi des séries** est désactivé, le résultat mène à son interrupteur.

#### Vérification facultative sur deux appareils

1. Sur l’appareil où les identifiants sont les plus complets, ouvrez **Services → Activer la synchronisation chiffrée**. Créez et confirmez une phrase secrète unique de 12 caractères minimum.
2. Synchronisez `.obsidian/plugins/media-capture/data.json`. Une fois le fichier reçu, choisissez **Services → Déverrouiller les identifiants** sur les autres appareils et saisissez la même phrase.
3. Sur le second appareil, choisissez **Vérifier la session** pour Douban ou **Vérifier la clé** pour WeRead si ce service est configuré. Cette requête en ligne vérifie l’accès sans importer de collections ni de passages. En cas de succès, aucun nouveau scan n’est nécessaire.

> [!tip]
> Si **Activer la synchronisation chiffrée** apparaît encore, vérifiez que votre outil synchronise le dossier des paramètres du plugin. Rechargez le plugin après réception du fichier. Évitez de créer une seconde phrase secrète.

#### Exemples

Les exemples interactifs nécessitent Dataview. Installez-le dans Paramètres → Plugins communautaires → Parcourir, activez-le puis autorisez les requêtes JavaScript dans ses réglages. Ouvrez les exemples en mode Lecture. Chaque page indique le module Capture requis. Ne renseignez que les identifiants des fonctions activées. Les modèles quotidiens utilisent Templater.

| Exemple | Préparation | Action |
| --- | --- | --- |
| [[Capture Sample/fr/Lecture\|Lecture]] | Activez Suivi de lecture. Aucun identifiant nécessaire. Saisissez le livre et la date, chargez la progression, indiquez les pages et enregistrez. Un même titre désigne un même livre ; rechargez après un changement. | data/reading.json et la note quotidienne exemple de la date choisie. |
| [[Capture Sample/fr/Series\|Series]] | Activez Suivi des séries et renseignez le jeton TMDB API Read Access Token dans les connexions. Recherchez une série, choisissez une saison, cochez les épisodes, actualisez, marquez comme terminé ou dissociez. | data/series.json. Rouvrir la page recharge les saisons et la progression. |
| [[Capture Sample/fr/Cours\|Cours]] | Activez Suivi des séries. Collez un lien multi-épisodes Bilibili ou une playlist YouTube (clé YouTube facultative au-delà de 100 vidéos) pour charger les épisodes, suivre ou marquer comme terminé. | data/courses.json et la note quotidienne exemple du jour. |
| [[Capture Sample/fr/Lieux\|Lieux]] | Activez Suivi des lieux et renseignez une clé Amap Web Service. Recherchez ou réutilisez un lieu, réordonnez ou retirez les visites du jour avec carte filtrée si Maps est actif. | Notes dans places, propriété places du jour et Places.base pour Maps. |
| [[Capture Sample/fr/Etudes\|Etudes]] | Activez Synchronisation des études et renseignez un jeton Maimemo. Terminez la synchronisation dans Maimemo puis utilisez le bouton. L’historique récent s’affiche dessous. | Propriétés new_words, review_words et studied de la note quotidienne exemple du jour. |
| [[Capture Sample/fr/Sport\|Sport]] | Activez Suivi sportif. Aucun identifiant nécessaire. Saisissez le poids quotidien en kg pour la courbe ou sélectionnez les groupes musculaires d’une vidéo puis enregistrez. | Propriété weight dans les notes quotidiennes et data/exercise.json avec schéma corporel. |
| [[Capture Sample/fr/Douban\|Douban]] | Activez Douban. Dans Media Capture → Services, sélectionnez **Connexion par QR code** avec l’application Douban. Collez un lien pour ajouter un livre, un film, une série, un album, un jeu, une pièce ou un article. | Zone délimitée ci-dessous. Couvertures dans image. Le texte personnel hors des marqueurs est conservé. |
| [[Capture Sample/fr/Musique\|Musique]] | Activez Lecture musicale. Dans Media Capture → Services, sélectionnez **Connexion par QR code** avec NetEase Cloud Music. Collez un lien de titre ou `163cn.tv`. | Pochette dans image ; flux audio chargé à la demande. |

- [[Capture Sample/fr/Tasks|Journal des tâches]]
- [[Capture Sample/fr/Daily-sources|Sources quotidiennes]]

Les données de suivi sont dans Capture Sample/data, les notes quotidiennes dans Capture Sample/daily, les lieux dans Capture Sample/places et les couvertures dans Capture Sample/image. Médias et tâches suivent vos paramètres existants. Les dates utilisent Asia/Shanghai. Les titres et la météo fournis par les services restent dans leur langue d’origine.

Le suivi des séries crée aussi la note quotidienne exemple du jour dans Capture Sample/daily comme cible datée ; rouvrez la page Series pour vérifier la liste interactive des épisodes.
