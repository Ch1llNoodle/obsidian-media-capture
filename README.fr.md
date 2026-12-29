### Media Capture

> [English](README.md) · [简体中文](README.zh-CN.md) · **Français** · [日本語](README.ja.md) · [Deutsch](README.de.md)  
> [Guide utilisateur (Wiki)](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-fr) · [Coffre exemple](sample/README.md) · [Versions publiées](https://github.com/Ch1llNoodle/obsidian-media-capture/releases)

Media Capture est un plugin Obsidian permettant d’enregistrer en Markdown local les podcasts (**Xiaoyuzhou**, **Apple Podcasts**, **Douban**) et vidéos (**YouTube**, **Bilibili**), avec des modules facultatifs pour la synchronisation Douban, les surlignages WeRead, la lecture, les séries, les cours, le journal des tâches terminées, les lieux, les études, le sport et les sources quotidiennes.

La capture de base fonctionne sans compte, sans clé API, ni Dataview ou Templater. Les modules facultatifs restent désactivés jusqu’à leur activation.

#### Fonctionnalités

##### Intégrées (sans pages complémentaires)

- **Capture de podcasts et vidéos :** récupère titres, informations d’émission/chaîne et couvertures locales vérifiées depuis Xiaoyuzhou, Apple Podcasts, Douban, YouTube et Bilibili. Prend en charge un journal partagé (`Podcasts.md` / `Videos.md`), des notes individuelles ou un fichier par émission/chaîne, des règles d’écriture et modèles Markdown personnalisés, les associations d’œuvres, les liens quotidiens facultatifs, la déduplication d’un même épisode de podcast entre plateformes, la réparation des couvertures manquantes et **Appliquer le modèle aux notes existantes** (avec aperçu et sauvegarde `.media-capture-backup`). La lecture dans Obsidian nécessite un lecteur compatible configuré séparément.
- **Journal des tâches :** enregistre les tâches Markdown cochées avec leur lien source et leur horodatage dans la note du jour selon les réglages des **Notes quotidiennes** principales. Décocher conserve l’entrée ; terminer à nouveau actualise l’heure. Activez **Ignorer les tâches de la note du jour** pour éviter d’y ajouter un identifiant de bloc ou une entrée. Dans les requêtes Tasks et Dataview, le texte affiché doit correspondre à une seule tâche ouverte. En cas de doublon, cochez la tâche dans la note source.

##### Modules facultatifs

Activez ou désactivez chaque module dans **Paramètres → Media Capture → Fonctions**. Désactiver un module conserve ses réglages et ses données existantes.

| Module | Fonctions | Plateformes et services | Identifiants |
| --- | --- | --- | --- |
| **Synchronisation Douban** | Synchronise par lot les listes `En cours`, `Terminé` et `À voir/lire` ; recherche ou importe des éléments unitaires par lien avec couverture locale | Livres, films, séries, musique, jeux, théâtre, notes Douban | Cookie Douban (QR code dans **Services**) |
| **Lecture musicale** | Résout les liens de titres NetEase Cloud Music (y compris les liens courts `163cn.tv`), met en cache la pochette locale et récupère à la demande le flux audio autorisé par votre compte | NetEase Cloud Music | Cookie NetEase (QR code dans **Services**) |
| **Suivi de lecture** | Enregistre les plages de pages lues par jour ; récupère carnets, auteurs, surlignages et notes WeRead triés par chapitre | Pages locales, WeRead en option | Aucun pour les pages ; clé API WeRead (QR code) |
| **Séries et cours** | Suivi cumulatif des épisodes TV (cocher un épisode complète les précédents de la saison) ; récupération des cours multi-parties et playlists | TMDB (séries), Bilibili multi-parties/collections, playlists YouTube | Jeton TMDB ; clé YouTube facultative ; Bilibili sans clé |
| **Sources quotidiennes** | Remplit lieu, météo, phase lunaire, salutation et poésie dans les nouvelles notes du jour avec valeur de repli en cas d’échec ; ne modifie pas les notes passées | `wttr.in` (lune), API météo/lieu, DeepSeek, poésie | Lune sans clé ; clés par source |
| **Suivi des lieux** | Recherche de POI et normalisation des coordonnées | Amap Web Service | Clé Amap Web Service |
| **Synchronisation d’études** | Synchronise l’étude quotidienne de vocabulaire | Maimemo | Jeton API Maimemo |
| **Suivi sportif** | Enregistre les séances par identifiant vidéo et groupes musculaires | Page sport et schémas corporels | Aucun |

Activez la lecture ou la synchronisation Douban pour afficher **Informations sur les livres**, avec nettoyage facultatif des suffixes d’édition (conserve sous-titres et numéros de tome) et ajout facultatif des auteurs/traducteurs (WeRead fournit les auteurs ; les scripts du coffre peuvent consulter les fiches Douban pour compléter les auteurs et traducteurs manquants).

##### Pages complémentaires et coffre exemple

[sample.zip](https://github.com/Ch1llNoodle/obsidian-media-capture/releases) · [Bureau](sample/Capture%20Sample/fr/Bureau.md) · [Guide](sample/README.md)

Ouvrez le dossier `sample` extrait comme coffre dans Obsidian 1.13.1 ou supérieur. Gardez le dossier caché `.obsidian`. Autorisez les extensions uniquement si vous faites confiance aux extensions et aux scripts fournis. Choisissez **Jour exemple** et le bilan de lecture. Le total de la semaine est de 19 pages. Le journal et les tâches fonctionnent hors ligne.

Media Capture, Dataview avec requêtes JavaScript, Templater, Maps et les notes quotidiennes sont configurés. Les services en ligne nécessitent vos identifiants.

Renseignez les [identifiants](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Service-connections-fr) dans **Services** (clés API et jetons saisis manuellement ; Douban, NetEase Cloud Music et WeRead en option prennent en charge la connexion par QR code dans **Services**). Voir [Modules](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Modules-fr) pour les accès et APIs.

#### Installation

Media Capture nécessite **Obsidian 1.13.0** ou une version ultérieure.

- **Plugins communautaires (recommandé) :** ouvrez **Paramètres → Plugins communautaires → Parcourir**, recherchez **Media Capture**, sélectionnez **Installer**, puis **Activer**.
- **Manuelle :** téléchargez `main.js`, `manifest.json` et `styles.css` depuis les [versions publiées](https://github.com/Ch1llNoodle/obsidian-media-capture/releases), placez-les dans `<Coffre>/.obsidian/plugins/media-capture/`, puis activez le plugin dans **Paramètres → Plugins communautaires**.

> [!IMPORTANT]
> Lors d’une mise à jour manuelle, remplacez uniquement ces trois fichiers et rechargez le plugin. Conservez `data.json` et `records.json`.

#### Première utilisation

1. Sélectionnez l’icône de capture dans le ruban ou la commande **Media Capture: Capturer un média**.
2. Collez le lien d’un épisode ou l’adresse complète d’une vidéo, puis récupérez ses informations.
3. Vérifiez le titre, l’état, la date et l’aperçu de destination, puis choisissez **Enregistrer et ouvrir**.

> [!TIP]
> La capture de base ne nécessite **aucun identifiant de service**. Utilisez un lien d’épisode Apple Podcasts (avec le paramètre `i`) et développez d’abord les liens courts Bilibili. Si la récupération échoue, saisissez un titre ; une couverture manquante n’empêche pas l’enregistrement.

Configurez les [modes d’enregistrement](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Save-layouts-fr) dans **Destinations**. L’icône d’aide près du titre ouvre le guide intégré. Recherchez **Dossier des couvertures**, **Synchronisation des identifiants** ou **Préréglages courants** dans les paramètres d’Obsidian ; si le suivi des séries est désactivé, la recherche **TMDB** mène à son interrupteur.

#### Synchronisation des identifiants

Par défaut, les nouveaux identifiants restent sur cet appareil. Utilisez la même version du plugin sur tous les appareils :

1. Sur l’appareil où les identifiants sont les plus complets, ouvrez **Services → Activer la synchronisation chiffrée**. Créez et confirmez une phrase secrète unique de 12 caractères minimum.
2. Synchronisez `.obsidian/plugins/media-capture/data.json`. Une fois le fichier reçu, choisissez **Services → Déverrouiller les identifiants** sur les autres appareils et saisissez la même phrase.

Après la synchronisation, les identifiants locaux séparés sont effacés. Sauvegardez ceux propres à cet appareil avant le déverrouillage. La synchronisation inclut les services désactivés, les modifications et les suppressions. En cas de perte des paramètres chiffrés, restaurez `data.json` depuis un appareil synchronisé. Les identifiants en clair sont refusés.

Les identifiants sont chiffrés avec AES-256-GCM. Le stockage local des secrets conserve la clé de déverrouillage et la phrase secrète reste hors des fichiers synchronisés. Conservez la phrase séparément.

#### Données et réseau

- **Fichiers locaux et périmètre du coffre :** le plugin lit et écrit uniquement dans le coffre Obsidian actif et n’accède à aucun fichier externe. `data.json` contient les paramètres ; `records.json` conserve les métadonnées capturées et l’index des sorties ; les clés API et jetons restent par défaut dans le stockage local des secrets d’Obsidian (ou chiffrés en AES-256-GCM dans `data.json` si la synchronisation chiffrée est activée). Synchronisez les deux fichiers entre appareils et retirez les identifiants avant de partager une configuration. Les données exemples restent dans `Capture Sample`.
- **Analyse du coffre et modifications en lot :** sans entrée d’index, la capture individuelle consulte le cache des métadonnées Markdown du coffre. Les liens quotidiens utilisent le dossier configuré. Lorsque l’option **Journalisation des tâches** est activée, le plugin lit les notes Markdown via le cache d’Obsidian pour suivre les tâches cochées. **Appliquer le modèle aux notes existantes** parcourt les notes correspondantes avant de les réécrire ; il affiche d’abord un aperçu et crée une sauvegarde `.media-capture-backup`, mais une sauvegarde complète du coffre reste recommandée avant toute mise à jour en lot.
- **Comptes et requêtes réseau :** la capture de base est gratuite et ne requiert ni compte ni clé API. La capture et la réparation des couvertures contactent les plateformes, catalogues publics et services d’images. Les recherches, synchronisations, lectures musicales et sources facultatives utilisent vos propres comptes ou clés API et ne contactent que leurs fournisseurs respectifs. DeepSeek reçoit la consigne du modèle ; les requêtes Douban et NetEase Cloud Music utilisent un cookie de connexion ; la synchronisation facultative des surlignages WeRead utilise sa clé API. **Le plugin ne comporte aucune télémétrie.** Le [Guide utilisateur](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-fr) détaille les services et le dépannage.
- **Langues et plateformes :** l’interface suit la langue d’Obsidian (chinois simplifié, anglais, français, japonais et allemand — `zh`, `en`, `fr`, `ja`, `de`) et peut être activée sur ordinateur et mobile. Les tests sous Windows avec Chromium, WebKit et une interface Obsidian simulée couvrent les formulaires de capture et de code QR de 320 à 1280 pixels de large et le déverrouillage entre moteurs. La connexion, la synchronisation des fichiers et la lecture restent à vérifier sur appareils Android, iOS et macOS.

#### Développement

```sh
npm ci
npm run check
```

Les fichiers compilés sont dans `release/media-capture/`. Pour déployer localement, copiez `.deploy.example.json` vers `.deploy.local.json`, renseignez le chemin absolu du coffre dans `vaultPath`, puis exécutez `npm run deploy`. Le déploiement conserve paramètres et enregistrements. Séparez le dépôt source du dossier du plugin installé.

#### Licence

[GNU General Public License v3.0 (`GPL-3.0-only`)](LICENSE). Les sources et la licence MIT des schémas exemples sont dans [assets](sample/Capture%20Sample/assets/SOURCE.md).
