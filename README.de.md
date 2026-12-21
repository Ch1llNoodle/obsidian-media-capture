### Media Capture

> [English](README.md) · [简体中文](README.zh-CN.md) · [Français](README.fr.md) · [日本語](README.ja.md) · **Deutsch**  
> [Benutzerhandbuch (Wiki)](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-de) · [Beispiel-Vault](sample/README.md) · [Releases](https://github.com/Ch1llNoodle/obsidian-media-capture/releases)

Erfassen Sie Podcasts (**Douban**, **Xiaoyuzhou**, **Apple Podcasts**) und Videos (**YouTube**, **Bilibili**) als Markdown-Notizen in Obsidian, mit optionalem Tracking für Lesen, Serien, Kurse, Orte, Lernen, erledigte Aufgaben und tägliche Notizen. Wählen Sie zwischen einem gemeinsamen Protokoll, einzelnen Notizen oder einer Datei pro Show/Kanal; standardmäßig landen Podcasts in `Podcasts.md` und Videos in `Videos.md`.

#### Installation

Media Capture 1.0.0 erfordert **Obsidian 1.13.0** oder neuer.

- **Community-Plugins (empfohlen):** Öffnen Sie **Einstellungen → Community-Plugins → Durchsuchen**, suchen Sie nach **Media Capture**, wählen Sie **Installieren** und anschließend **Aktivieren**.
- **Manuell:** Laden Sie `main.js`, `manifest.json` und `styles.css` von den [Releases](https://github.com/Ch1llNoodle/obsidian-media-capture/releases) herunter, legen Sie die Dateien in `<Vault>/.obsidian/plugins/media-capture/` ab und aktivieren Sie das Plugin unter **Einstellungen → Community-Plugins**.

> [!IMPORTANT]
> Ersetzen Sie bei einem manuellen Update nur diese drei Dateien und laden Sie das Plugin neu. Behalten Sie `data.json` und `records.json`.

#### Erste Schritte

1. Wählen Sie das Capture-Symbol in der linken Seitenleiste oder führen Sie **Media Capture: Medien erfassen** aus.
2. Fügen Sie einen Podcast-Episodenlink oder einen vollständigen Videolink ein und rufen Sie die Metadaten ab.
3. Prüfen Sie Titel, Status, Datum und Zielvorschau und wählen Sie **Speichern und öffnen**.

> [!TIP]
> Die grundlegende Medienerfassung benötigt **keine Zugangsdaten**. Verwenden Sie für Apple Podcasts einen Episodenlink (mit dem Parameter `i`) und lösen Sie Bilibili-Kurzlinks vorher auf. Falls der Abruf fehlschlägt, können Sie den Titel manuell eingeben; ein fehlendes Cover verhindert das Speichern nicht.

Konfigurieren Sie [Speicherlayouts](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Save-layouts-de) unter **Speicherziele**. Das Hilfesymbol neben dem Einstellungstitel öffnet jederzeit die integrierte Anleitung.

Suche in den Obsidian-Einstellungen nach **Cover-Ordner**, **Zugangsdaten synchronisieren** oder **Häufige Voreinstellungen**, um die passende Seite zu öffnen. Bei deaktivierter Serienverfolgung führt die Suche nach TMDB zuerst zum Schalter der Funktion.

#### Funktionen und Beispiel-Vault

| Bereich | Überblick |
| --- | --- |
| **Medieneinträge** | Benutzerdefinierte Schreibregeln und Markdown-Vorlagen, lokale Cover, Werkverknüpfungen und optionale Links zu Täglichen Notizen. Die Wiedergabe im Vault erfordert einen separat konfigurierten kompatiblen Player. |
| **Aufgabenprotokoll** | Schreibt erledigte Markdown-Aufgaben samt Quelllink anhand der Kern-Einstellungen für **Tägliche Notizen** in die heutige Notiz. Durch Abwählen bleibt der Eintrag erhalten; erneutes Erledigen aktualisiert den Zeitstempel. |
| **Tracking & Synchronisierung** | Optionale Module für Serien, Lesen, Orte, Lernen, Training, Douban-Sammlungen und Daily-Quellen. Einstiegspunkte und Abhängigkeiten finden Sie unter [Funktionsmodule](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Modules-de). |

Aktiviere Lesen oder die Douban-Synchronisierung für **Buchinformationen**. Die optionale Bereinigung erhält Untertitel und Bandnummern. WeRead liefert Autoren. Skripte können Douban-Details abrufen, um fehlende Autoren und Übersetzer zu ergänzen.

Um interaktive Tracker ohne eigenen Code auszuprobieren, kopieren Sie den gesamten Ordner [Capture Sample](sample/README.md) in das Stammverzeichnis Ihres Vaults und öffnen Sie `Start.md`, um eine Sprache zu wählen (enthält u. a. `de/Starten.md` für Deutsch und `ja/はじめに.md` für Japanisch):

- Interaktive Tracker erfordern **Dataview** mit aktiviertem **Enable JavaScript Queries**.
- Vorlagen für Daily-Quellen erfordern **Templater**; das Aufgabenprotokoll nutzt das Kern-Plugin **Tägliche Notizen**.
- Das Trainingsbeispiel enthält Körperkarten — kopieren Sie alle Skripte und Assets zusammen mit dem Ordner.

Richte die [Zugangsdaten](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Service-connections-de) für aktivierte Funktionen unter **Dienste** ein (API-Schlüssel und Tokens werden manuell eingetragen; Douban und das optionale WeRead unterstützen QR-Anmeldung direkt unter **Dienste**).

#### Zugangsdaten auf mehreren Geräten

Die verschlüsselte Synchronisierung ist ab 0.25.0 verfügbar. Verwende auf allen Geräten dieselbe Plugin-Version. Neue Zugangsdaten bleiben standardmäßig auf diesem Gerät.

1. Öffne auf dem Gerät mit den vollständigsten Zugangsdaten **Dienste → Verschlüsselte Synchronisierung aktivieren**. Wähle und bestätige eine eigene Passphrase mit mindestens 12 Zeichen.
2. Synchronisiere `.obsidian/plugins/media-capture/data.json`. Wähle nach dem Empfang auf den anderen Geräten **Dienste → Zugangsdaten entsperren** und gib dieselbe Passphrase ein.

Nach der Synchronisierung werden separate lokale Zugangsdaten gelöscht. Sichere vor dem Entsperren die nur auf diesem Gerät vorhandenen Zugangsdaten. Auch deaktivierte Dienste werden synchronisiert. Fehlen verschlüsselte Einstellungen, stelle `data.json` von einem synchronisierten Gerät wieder her. Zugangsdaten im Klartext werden abgelehnt.

Das Plugin verschlüsselt Zugangsdaten mit AES-256-GCM. Der Schlüssel bleibt im lokalen Schlüsselspeicher. Die Passphrase wird nicht in synchronisierte Dateien geschrieben. Änderungen und Löschungen werden übernommen. Bewahre die Passphrase separat auf.

#### Daten und Netzwerk

- **Lokale Dateien und Vault-Grenzen:** Das Plugin liest und schreibt ausschließlich innerhalb des aktuellen Obsidian-Vaults und greift nicht auf Dateien außerhalb des Vaults zu. `data.json` speichert Einstellungen; `records.json` speichert erfasste Metadaten und Ausgabeindizes; API-Keys und Tokens bleiben standardmäßig im lokalen Obsidian-Schlüsselspeicher (oder AES-256-GCM-verschlüsselt in `data.json`, wenn verschlüsselte Synchronisierung aktiviert ist). Behalten Sie beide Dateien bei der Gerätesynchronisierung und entfernen Sie Zugangsdaten, bevor Sie Konfigurationen teilen. Beispiel-Trackingdaten bleiben in `Capture Sample`.
- **Vault-Scan und Sammeländerungen:** Bei fehlendem Indexeintrag prüft die Einzelerfassung den Markdown-Metadaten-Cache des Vaults. Tagesnotizen werden nur im konfigurierten Ordner gesucht. Wenn das optionale **Aufgabenprotokoll** aktiviert ist, liest das Plugin Markdown-Notizen über den Obsidian-Cache, um abgehakte Aufgaben zu erkennen. **Vorlage auf vorhandene Einträge anwenden** durchsucht passende Notizen vor dem Überschreiben, zeigt zuerst eine Vorschau und legt eine `.media-capture-backup`-Kopie an; erstellen Sie vor Sammelaktualisierungen dennoch ein Vault-Backup.
- **Konten und Netzwerkanfragen:** Die Basiserfassung ist kostenlos und erfordert weder Konto noch API-Key. Erfassung und Cover-Reparatur kontaktieren Medienplattformen, öffentliche Verzeichnisse und Bilddienste. Optionale Such-, Synchronisierungs- und Daily-Quellen nutzen Ihre eigenen Drittanbieterkonten oder API-Keys und kontaktieren nur den jeweiligen Anbieter. DeepSeek erhält den Prompt der Vorlage; Anfragen für Douban-Sammlungen nutzen ein Login-Cookie; die optionale WeRead-Markierungssynchronisierung nutzt einen API-Key. **Das Plugin enthält keine Telemetrie.** Anbieterdetails und Fehlerbehebung finden Sie im [Benutzerhandbuch](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-de).
- **Sprachen und Plattformen:** Die Oberfläche folgt der Sprache von Obsidian und unterstützt 5 Sprachen (Vereinfachtes Chinesisch, Englisch, Französisch, Japanisch und Deutsch — `zh`, `en`, `fr`, `ja`, `de`). Das Plugin lässt sich auf Desktop und Mobilgeräten aktivieren. Tests mit Chromium und WebKit unter Windows und einer simulierten Obsidian-Umgebung decken die Erfassung und QR-Anmeldung bei Breiten von 320 bis 1280 Pixeln sowie das Entsperren zwischen den Browsern ab. Anmeldung, Dateisynchronisierung und Wiedergabe müssen auf Android, iOS und macOS noch auf echten Geräten geprüft werden.

#### Entwicklung

```sh
npm ci
npm run check
```

Die Build-Ausgabe wird nach `release/media-capture/` geschrieben. Für lokales Deployment kopieren Sie `.deploy.example.json` nach `.deploy.local.json`, tragen den absoluten Pfad Ihres Vaults unter `vaultPath` ein und führen `npm run deploy` aus. Das Deployment aktualisiert die Laufzeitdateien und behält Einstellungen sowie Datensätze bei. Trennen Sie das Quell-Repository vom installierten Plugin-Verzeichnis.

#### Lizenz

[GNU General Public License v3.0 (`GPL-3.0-only`)](LICENSE). Quelle und MIT-Lizenz der Beispiel-Körperkarten sind unter [assets](sample/Capture%20Sample/assets/SOURCE.md) dokumentiert.
