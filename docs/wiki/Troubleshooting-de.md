> [English](Troubleshooting.md) · [简体中文](Troubleshooting-zh-CN.md) · [Français](Troubleshooting-fr.md) · [日本語](Troubleshooting-ja.md) · **Deutsch**

## Häufige Probleme

| Symptom | Was zu prüfen ist |
| --- | --- |
| **Cover-Ordner fehlt** | Aktiviere die **Medienerfassung** und dann **Cover lokal speichern**, um den Ordner zu ändern. |
| **Web Crypto ist nicht verfügbar** | Aktualisiere das Betriebssystem und Obsidian und versuche es erneut. Behalte die vorhandene Datei `data.json` und die Passphrase. |
| **Keine Schaltfläche zum Entsperren** | Siehst du noch **Verschlüsselte Synchronisierung aktivieren**, prüfe den Synchronisierungsumfang für den Plugin-Ordner. Lade das Plugin nach Empfang der Datei neu, ohne eine zweite Passphrase anzulegen. |
| **Falsche Passphrase oder beschädigte Daten** | Prüfe auch Leerzeichen am Anfang und Ende der Passphrase. Behalte die aktuelle Datei und vergleiche die Version von `data.json` vor der Wiederherstellung mit einem entsperrten Gerät. |
| **Keine Schaltflächen auf Beispielseiten** | Installiere und aktiviere **Dataview**, schalte **Enable JavaScript Queries** ein, wechsle in die **Leseansicht** und belasse das vollständige Verzeichnis `Capture Sample/scripts` intakt. |
| **Meldung zum Aktivieren eines Moduls erscheint** | Aktiviere das jeweilige Modul unter **Einstellungen → Media Capture → Funktionen** und öffne die Seite erneut. |
| **Eingabefeld für Zugangsdaten fehlt** | Aktiviere zuerst die zugehörige Funktion oder wähle die entsprechende Tagesnotiz-Quelle aus. |
| **Eingetragener Token schlägt dennoch fehl** | Prüfe den exakten Token-Typ (z. B. `API Read Access Token` bei TMDB) und die Kontoberechtigungen; das Speichern eines Feldes testet keine Verbindung. |
| **Episodeninfos nicht verfügbar** | Prüfe, ob ein Episodenlink (Apple Podcasts mit `i`-Parameter) oder eine vollständige Video-URL eingefügt wurde, versuche es erneut oder gib den Titel manuell ein. |
| **Eintrag ohne Cover gespeichert** | Der Eintrag ist dennoch gültig; führe später die Cover-Reparatur unter **Wartung** aus. |
| **Gespeicherte Notiz nicht auffindbar** | Prüfe die Zielvorschau im Erfassungsformular und die Einstiegshilfe; Podcast- und Videoprotokolle werden getrennt gespeichert (`Podcasts.md` bzw. `Videos.md`). |
| **Aufgabenprotokoll fehlt** | Konfiguriere das Kern-Plugin **Tagesnotizen**, aktiviere **Aufgabenprotokoll**, prüfe die Zielüberschrift und hake eine neue normale Markdown-Aufgabe ab. |
| **Text aus Tagesnotiz-Quellen erscheint nicht** | Aktiviere die gewünschten Quellen, trage die Zugangsdaten ein und füge die kompatible **Templater**-Vorlage in eine neue leere Notiz ein. |
| **Alte Notizen wurden nicht geändert** | Vorlagen gelten nur für neue Notizen; nutze die **Wartung**-Vorschau, um bestehende Medieneinträge zu aktualisieren. |
| **JSON- oder Sync-Konfliktfehler** | Prüfe den in der Fehlermeldung genannten Dateipfad, behebe beschädigtes JSON oder Sync-Konflikte, lade Obsidian neu und versuche es erneut. |

## Gut zu wissen

> [!WARNING]
> - **Lern-Sync** aktualisiert ausschließlich den **heutigen Tag** in der Zeitzone der Seite — verwende ihn nicht zum Nachtragen vergangener Tage.
> - **Douban** · Bei abgelaufener Sitzung unter Media Capture → Dienste erneut per QR-Code anmelden.
> - **Verwaltete Sync-Bereiche:** Halte eigene Notizen außerhalb verwalteter Sync-Blöcke.

> [!TIP]
> Prüfe vor dem Anwenden von Vorlagen-Aktualisierungen auf bestehende Dateien sorgfältig die Vorschau und ausgewählten Dateien. Der Aktualisierungsvorgang legt automatisch Sicherungen an. Fehlermeldungen externer Dienste können in der Originalsprache des Anbieters erscheinen.

## Problem melden

Wenn du ein Issue auf [GitHub](https://github.com/Ch1llNoodle/obsidian-media-capture/issues) erstellst, gib bitte Folgendes an:

- Deine **Obsidian-Version** und **Media Capture-Version**
- Plattform (**Desktop** oder **Mobil**)
- Ausgeführte Schritte und die exakte sichtbare Fehlermeldung

> [!CAUTION]
> Entferne vor dem Teilen von Protokollen oder Screenshots unbedingt alle API-Schlüssel, Tokens, Anmelde-Cookies und privaten Notizinhalte.

---

[← Beispiel-Vault](Sample-vault-de.md) · [Zurück zur Startseite](Home-de.md)
