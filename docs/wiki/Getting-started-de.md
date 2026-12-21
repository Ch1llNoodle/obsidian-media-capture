> [English](Getting-started.md) · [简体中文](Getting-started-zh-CN.md) · [Français](Getting-started-fr.md) · [日本語](Getting-started-ja.md) · **Deutsch**

Media Capture 0.26.0 erfordert **Obsidian 1.13.0** oder neuer.

## Installation

### Option 1: BRAT (empfohlen)

1. Installiere und aktiviere **BRAT** über Obsidians Browser für **Community-Plugins**.
2. Füge das Repository `Ch1llNoodle/obsidian-media-capture` hinzu und wähle ein verfügbares Release.
3. Aktiviere **Media Capture** unter **Einstellungen → Community-Plugins**.

### Option 2: Manuelle Installation

1. Lade `main.js`, `manifest.json` und `styles.css` von der [Releases-Seite](https://github.com/Ch1llNoodle/obsidian-media-capture/releases) herunter.
2. Lege alle drei Dateien in `<Vault>/.obsidian/plugins/media-capture/` ab.
3. Lade Obsidian neu und aktiviere **Media Capture** unter **Einstellungen → Community-Plugins**.

> [!IMPORTANT]
> Ersetze bei manuellen Updates nur `main.js`, `manifest.json` und `styles.css`. Behalte `data.json` und `records.json`, damit deine Einstellungen und erfassten Einträge erhalten bleiben.

## Ersten Eintrag speichern

1. Kopiere einen Episoden-Freigabelink von **Xiaoyuzhou**, **Apple Podcasts** oder **Douban Podcasts** oder einen vollständigen **YouTube**- / **Bilibili**-Videolink.
2. Klicke auf das Erfassen-Symbol in der linken Obsidian-Seitenleiste oder öffne die Befehlspalette und führe **Media Capture: Medien erfassen** aus.
3. Füge den Link ein und wähle **Medieninformationen abrufen**. Prüfe Titel, Status und Datum (schlägt der Abruf fehl, gib den Titel manuell ein).
4. Prüfe die Zielvorschau unter dem Formular. Behalte beim ersten Durchlauf das Standard-Protokoll-Layout bei und wähle **Speichern und öffnen**.
5. Das Zielprotokoll oder die Notiz wird automatisch geöffnet. Ein fehlendes Cover blockiert das Speichern nicht; im Datei-Explorer von Obsidian kannst du den Speicherort prüfen.

> [!NOTE]
> - **Apple Podcasts:** Links müssen auf eine einzelne Episode verweisen (mit dem Abfrageparameter `i`).
> - **Bilibili:** Öffne Kurzlinks zuerst im Browser und kopiere die vollständige aufgelöste URL.

## Nächste Schritte

- **Ausgabe anpassen:** Siehe [Speicher-Layouts](Save-layouts-de.md), um vom Sammelprotokoll zu Einzelnotizen oder Dateien pro Sendung zu wechseln.
- **Erledigte Aufgaben protokollieren:** Richte zuerst Obsidians Kern-Plugin **Tagesnotizen** ein, aktiviere **Aufgabenprotokoll**, hake eine normale Markdown-Aufgabe ab und öffne die heutige Tagesnotiz.
- Suche in den Obsidian-Einstellungen nach **Cover-Ordner**, **Zugangsdaten synchronisieren** oder **Häufige Voreinstellungen**, um die passende Seite zu öffnen. Bei deaktivierter Serienverfolgung führt die Suche nach TMDB zuerst zum Schalter der Funktion.
- **In-App-Hilfe:** Das Hilfe-Symbol neben dem Titel und der Befehl **Einstiegshilfe öffnen** stehen jederzeit bereit.

> [!NOTE]
> Mobile Erfassung und externe Wiedergabe müssen noch auf deinem jeweiligen Gerät getestet werden.

---

[← Startseite](Home-de.md) · [Speicher-Layouts →](Save-layouts-de.md)
