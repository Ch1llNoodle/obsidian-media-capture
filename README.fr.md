### Media Capture

> [English](README.md) · [简体中文](README.zh-CN.md) · **Français** · [日本語](README.ja.md) · [Deutsch](README.de.md)  
> [Guide utilisateur (Wiki)](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-fr) · [Coffre exemple](sample/README.md) · [Versions publiées](https://github.com/Ch1llNoodle/obsidian-media-capture/releases)

Capturez en Markdown dans Obsidian les podcasts (**Douban**, **Xiaoyuzhou**, **Apple Podcasts**) et vidéos (**YouTube**, **Bilibili**), avec suivi facultatif de la lecture, des séries, des cours, des lieux, des études, des tâches terminées et des notes quotidiennes. Choisissez une liste commune, des notes individuelles ou un fichier par émission/chaîne ; par défaut, les podcasts vont dans `Podcasts.md` et les vidéos dans `Videos.md`.

#### Installation

Media Capture 1.0.0 nécessite **Obsidian 1.13.0** ou une version ultérieure.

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

Configurez les [modes d’enregistrement](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Save-layouts-fr) dans **Destinations**. L’icône d’aide près du titre ouvre le guide intégré.

Recherchez **Dossier des couvertures**, **Synchronisation des identifiants** ou **Préréglages courants** dans les paramètres d’Obsidian pour ouvrir la page correspondante. Si le suivi des séries est désactivé, la recherche TMDB mène à son interrupteur.

#### Fonctions et exemples

| Domaine | Aperçu |
| --- | --- |
| **Médias** | Règles d’écriture et modèles Markdown personnalisés, couvertures locales, associations d’œuvres et liens quotidiens facultatifs. La lecture dans Obsidian nécessite un lecteur compatible configuré séparément. |
| **Journal des tâches** | Enregistre les tâches Markdown terminées et leur lien source dans la note du jour selon les réglages des **Notes quotidiennes** principales. Décocher conserve le journal ; terminer à nouveau actualise l’heure. |
| **Suivi et synchronisation** | Modules facultatifs pour séries, lecture, lieux, études, sport, collections Douban et sources quotidiennes. Voir [Modules](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Modules-fr) pour les accès et dépendances. |

Activez la lecture ou la synchronisation Douban pour afficher **Informations sur les livres**. Le nettoyage facultatif conserve les sous-titres et les numéros de tome. WeRead fournit les auteurs. Les scripts du coffre peuvent consulter les fiches Douban pour compléter les auteurs et traducteurs manquants.

Pour essayer les suivis interactifs sans coder, copiez tout le dossier [Capture Sample](sample/README.md) à la racine du coffre et ouvrez `Start.md` pour choisir une langue (incluant `ja/はじめに.md` en japonais et `de/Starten.md` en allemand) :

- Les suivis interactifs nécessitent **Dataview** avec **Enable JavaScript Queries** activé.
- Les modèles quotidiens utilisent **Templater** et le journal des tâches les **Notes quotidiennes** principales.
- L’exemple Sport inclut les schémas corporels ; conservez tous les scripts et fichiers du dossier.

Renseignez les [identifiants](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Service-connections-fr) des fonctions activées dans **Services** (les clés API et jetons se saisissent manuellement ; Douban et WeRead en option prennent en charge la connexion par QR code dans **Services**).

#### Synchronisation des identifiants

La synchronisation chiffrée est disponible depuis la version 0.25.0. Utilisez la même version du plugin sur tous les appareils. Par défaut, les nouveaux identifiants restent sur cet appareil.

1. Sur l’appareil où les identifiants sont les plus complets, ouvrez **Services → Activer la synchronisation chiffrée**. Créez et confirmez une phrase secrète unique de 12 caractères minimum.
2. Synchronisez `.obsidian/plugins/media-capture/data.json`. Une fois le fichier reçu, choisissez **Services → Déverrouiller les identifiants** sur les autres appareils et saisissez la même phrase.

Après la synchronisation, les identifiants locaux sont effacés. Sauvegardez ceux propres à cet appareil avant le déverrouillage. La synchronisation inclut les services désactivés. En cas de perte des paramètres chiffrés, restaurez `data.json` depuis un appareil synchronisé. Les identifiants en clair sont refusés.

Le plugin chiffre les identifiants avec AES-256-GCM. Le stockage local des secrets conserve la clé de déverrouillage. La phrase secrète reste hors des fichiers synchronisés. Les modifications et suppressions sont répercutées. Conservez la phrase séparément.

#### Données et réseau

- **Fichiers locaux et périmètre du coffre :** le plugin lit et écrit uniquement dans le coffre Obsidian actif et n’accède à aucun fichier externe. `data.json` contient les paramètres ; `records.json` conserve les métadonnées capturées et l’index des sorties ; les clés API et jetons restent par défaut dans le stockage local des secrets d’Obsidian (ou chiffrés en AES-256-GCM dans `data.json` si la synchronisation chiffrée est activée). Synchronisez les deux fichiers entre appareils et retirez les identifiants avant de partager une configuration. Les données exemples restent dans `Capture Sample`.
- **Analyse du coffre et modifications en lot :** Sans entrée d’index, la capture individuelle consulte le cache des métadonnées Markdown du coffre. Les liens quotidiens utilisent le dossier configuré. Lorsque l’option **Journalisation des tâches** est activée, le plugin lit les notes Markdown via le cache d’Obsidian pour suivre les tâches cochées. **Appliquer le modèle aux notes existantes** parcourt les notes correspondantes avant de les réécrire ; il affiche d’abord un aperçu et crée une sauvegarde `.media-capture-backup`, mais une sauvegarde complète du coffre reste recommandée avant toute mise à jour en lot.
- **Comptes et requêtes réseau :** la capture de base est gratuite et ne requiert ni compte ni clé API. La capture et la réparation des couvertures contactent les plateformes, catalogues publics et services d’images. Les recherches, synchronisations et sources facultatives utilisent vos propres comptes ou clés API et ne contactent que leurs fournisseurs respectifs. DeepSeek reçoit la consigne du modèle ; les requêtes Douban utilisent un cookie de connexion ; la synchronisation facultative des surlignages WeRead utilise sa clé API. **Le plugin ne comporte aucune télémétrie.** Le [Guide utilisateur](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-fr) détaille les services et le dépannage.
- **Langues et plateformes :** l’interface suit la langue d’Obsidian (chinois simplifié, anglais, français, japonais et allemand — `zh`, `en`, `fr`, `ja`, `de`). Le plugin peut être activé sur ordinateur et mobile. Les tests sous Windows avec Chromium, WebKit et une interface Obsidian simulée couvrent les formulaires de capture et de code QR de 320 à 1280 pixels de large et le déverrouillage entre moteurs. La connexion, la synchronisation des fichiers et la lecture restent à vérifier sur appareils Android, iOS et macOS.

#### Développement

```sh
npm ci
npm run check
```

Les fichiers compilés sont dans `release/media-capture/`. Pour déployer localement, copiez `.deploy.example.json` vers `.deploy.local.json`, renseignez le chemin absolu du coffre dans `vaultPath`, puis exécutez `npm run deploy`. Le déploiement conserve paramètres et enregistrements. Séparez le dépôt source du dossier du plugin installé.

#### Licence

[GNU General Public License v3.0 (`GPL-3.0-only`)](LICENSE). Les sources et la licence MIT des schémas exemples sont dans [assets](sample/Capture%20Sample/assets/SOURCE.md).
