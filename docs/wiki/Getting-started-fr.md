> [English](Getting-started.md) · [简体中文](Getting-started-zh-CN.md) · **Français** · [日本語](Getting-started-ja.md) · [Deutsch](Getting-started-de.md)

Media Capture 0.26.0 nécessite **Obsidian 1.13.0** ou une version ultérieure.

## Installation

### Option 1 : BRAT (recommandé)

1. Installez et activez **BRAT** depuis les **Plugins communautaires** d’Obsidian.
2. Ajoutez le dépôt `Ch1llNoodle/obsidian-media-capture` et choisissez une version publiée.
3. Activez **Media Capture** dans **Paramètres → Plugins communautaires**.

### Option 2 : Installation manuelle

1. Téléchargez `main.js`, `manifest.json` et `styles.css` depuis les [versions publiées](https://github.com/Ch1llNoodle/obsidian-media-capture/releases).
2. Placez ces trois fichiers dans `<Coffre>/.obsidian/plugins/media-capture/`.
3. Rechargez Obsidian puis activez **Media Capture** dans **Paramètres → Plugins communautaires**.

> [!IMPORTANT]
> Lors d’une mise à jour manuelle, remplacez uniquement `main.js`, `manifest.json` et `styles.css`. Conservez `data.json` et `records.json` pour préserver vos paramètres et enregistrements.

## Premier enregistrement

1. Copiez un lien d’épisode **Xiaoyuzhou**, **Apple Podcasts** ou **Douban Podcasts**, ou un lien complet **YouTube** / **Bilibili**.
2. Cliquez sur l’icône de capture dans le ruban latéral, ou ouvrez la palette de commandes et lancez **Media Capture: Capturer un média**.
3. Collez le lien, récupérez les informations puis vérifiez titre, état et date (en cas d’échec, saisissez le titre manuellement).
4. Vérifiez la prévisualisation des destinations sous le formulaire. Pour commencer, conservez le journal par défaut et choisissez **Enregistrer et ouvrir**.
5. Le journal ou la note cible s’ouvre automatiquement. Une couverture manquante n’empêche pas l’enregistrement ; vérifiez l’emplacement dans l’explorateur de fichiers.

> [!NOTE]
> - **Apple Podcasts :** utilisez un lien d’épisode contenant le paramètre `i`.
> - **Bilibili :** ouvrez d’abord les liens courts dans un navigateur et copiez l’URL complète.

## Étapes suivantes

- **Personnaliser la sortie :** consultez [Modes d’enregistrement](Save-layouts-fr.md) pour passer en notes individuelles ou par émission.
- **Journaliser les tâches :** configurez d’abord les **Notes quotidiennes** principales, activez **Journal des tâches**, puis terminez une tâche Markdown ordinaire et ouvrez la note du jour.
- Recherchez **Dossier des couvertures**, **Synchronisation des identifiants** ou **Préréglages courants** dans les paramètres d’Obsidian pour ouvrir la page correspondante. Si le suivi des séries est désactivé, la recherche TMDB mène à son interrupteur.
- **Aide intégrée :** L’icône d’aide près du titre et la commande d’ouverture du guide restent toujours accessibles.

> [!NOTE]
> La capture mobile et la lecture externe restent à vérifier sur votre appareil.

---

[← Accueil](Home-fr.md) · [Modes d’enregistrement →](Save-layouts-fr.md)
