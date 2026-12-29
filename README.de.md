### Media Capture

> [English](README.md) · [简体中文](README.zh-CN.md) · [Français](README.fr.md) · [日本語](README.ja.md) · **Deutsch**  
> [Benutzerhandbuch (Wiki)](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-de) · [Beispiel-Vault](sample/README.md) · [Releases](https://github.com/Ch1llNoodle/obsidian-media-capture/releases)

Media Capture ist ein Obsidian-Plugin zum Speichern von Podcasts (**Xiaoyuzhou**, **Apple Podcasts**, **Douban**) und Videos (**YouTube**, **Bilibili**) als lokale Markdown-Notizen, mit optionalen Modulen für Douban-Synchronisierung, WeRead-Markierungen, Lesen, Serien, Kurse, Aufgabenprotokoll, Orte, Lernen, Training und Daily-Quellen.

Die grundlegende Erfassung von Podcasts und Videos funktioniert ohne Konto, API-Key, Dataview oder Templater. Optionale Module bleiben deaktiviert, bis sie eingeschaltet werden.

#### Funktionen

##### Integriert (ohne Begleitseiten)

- **Podcast- und Videoerfassung:** Ruft Titel, Show-/Kanal-Metadaten und geprüfte lokale Cover von Xiaoyuzhou, Apple Podcasts, Douban, YouTube und Bilibili ab. Unterstützt ein gemeinsames Protokoll (`Podcasts.md` / `Videos.md`), einzelne Notizen oder eine Datei pro Show/Kanal, benutzerdefinierte Schreibregeln und Markdown-Vorlagen, Werkverknüpfungen, optionale Daily-Links, plattformübergreifende Episoden-Duplikaterkennung, Cover-Reparatur sowie **Vorlage auf vorhandene Einträge anwenden** (mit Vorschau und `.media-capture-backup`-Sicherung). Die Wiedergabe im Vault erfordert einen separat konfigurierten kompatiblen Player.
- **Aufgabenprotokoll:** Schreibt abgehakte Markdown-Aufgaben mit Quelllink und Zeitstempel gemäß den Kern-Einstellungen für **Tägliche Notizen** in die heutige Notiz. Durch Abwählen bleibt der Eintrag erhalten; erneutes Erledigen aktualisiert den Zeitstempel. Mit **Aufgaben in der heutigen Tagesnotiz überspringen** entfallen dort Block-ID und Protokolleintrag. In Tasks- und Dataview-Abfragen muss der angezeigte Text genau einer offenen Aufgabe entsprechen. Bei gleichem Text die Aufgabe in der Originalnotiz abhaken.

##### Optionale Module

Aktivieren oder deaktivieren Sie einzelne Module unter **Einstellungen → Media Capture → Funktionen**. Beim Deaktivieren bleiben Einstellungen und vorhandene Daten erhalten.

| Modul | Funktion | Plattformen & Dienste | Zugangsdaten |
| --- | --- | --- | --- |
| **Douban-Synchronisierung** | Sammel-Sync für `Aktiv`, `Abgeschlossen` und `Merkliste`; Einzelimport per Suche oder Link mit lokalem Cover | Bücher, Filme, Serien, Musik, Spiele, Theater, Douban-Notizen | Douban-Cookie (QR-Anmeldung unter **Dienste**) |
| **Musikwiedergabe** | Löst NetEase Cloud Music Titellinks auf (inkl. `163cn.tv`-Kurzlinks), speichert Albumcover lokal und ruft bei Bedarf abspielbare Audiostreams gemäß Kontoberechtigung ab | NetEase Cloud Music | NetEase-Cookie (QR-Anmeldung unter **Dienste**) |
| **Leseverfolgung** | Speichert tägliche Seitenbereiche unabhängig; ruft WeRead-Notizbücher, Autoren und kapitelweise sortierte Markierungen & Gedanken ab | Lokale Leseseiten, optional WeRead | Keine für Seitenprotokolle; optional WeRead-API-Key (QR-Anmeldung) |
| **Serien & Kurse** | Kumulatives Abhaken von TV-Episoden (füllt frühere Episoden der Staffel mit auf); Abruf mehrteiliger Videokurse und Playlists | TMDB (Serien), Bilibili Multi-P/Sammlungen, YouTube-Playlists | TMDB Read Access Token; YouTube-API-Key optional; Bilibili ohne Key |
| **Daily-Quellen** | Füllt Ort, Wetter, Mondphase, Begrüßung und Gedicht in neuen Täglichen Notizen mit Fallback bei Fehlern; ändert keine alten Notizen | `wttr.in` (Mond), Wetter-/Orts-APIs, DeepSeek, Gedichte | Mondphase ohne Key; übrige Quellen mit eigenem Key |
| **Ortsverfolgung** | POI-Suche und Koordinaten-Normalisierung | Amap Web Service | Amap Web Service Key |
| **Lernsynchronisierung** | Synchronisiert den heutigen Vokabel-Lernstand | Maimemo | Maimemo Open API Token |
| **Trainingsverfolgung** | Protokolliert Workouts nach Video-ID und Muskelgruppen | Lokale Trainingsseite & Körperkarten | Keine |

Wenn Lesen oder Douban-Synchronisierung aktiviert ist, bietet **Buchinformationen** eine optionale Bereinigung von Editions-Suffixen (erhält Untertitel und Bandnummern) sowie optionale Autoren-/Übersetzerangaben (WeRead liefert Autoren; Skripte können Douban-Details abrufen, um fehlende Autoren und Übersetzer zu ergänzen).

##### Begleitseiten und Beispiel-Vault

[sample.zip](https://github.com/Ch1llNoodle/obsidian-media-capture/releases) · [Arbeitsbereich](sample/Capture%20Sample/de/Arbeitsbereich.md) · [Anleitung](sample/README.md)

Öffne den entpackten Ordner `sample` in Obsidian ab 1.13.1 als Vault. Behalte den versteckten Ordner `.obsidian`. Erlaube Community-Erweiterungen nur, wenn du den enthaltenen Plugins und Skripten vertraust. Unter **Beispieltag → Rückblick** ergibt die Woche 19 gelesene Seiten. Tagebuch und Aufgaben funktionieren offline.

Media Capture, Dataview mit JavaScript-Abfragen, Templater, Maps und tägliche Notizen sind eingerichtet. Für Onlinedienste brauchst du eigene Zugangsdaten.

Richten Sie [Zugangsdaten](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Service-connections-de) unter **Dienste** ein (API-Keys und Tokens werden manuell eingetragen; Douban, NetEase Cloud Music und optional WeRead unterstützen QR-Anmeldung direkt unter **Dienste**). Einstiegspunkte und Skript-APIs stehen unter [Funktionsmodule](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Modules-de).

#### Installation

Media Capture erfordert **Obsidian 1.13.0** oder neuer.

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

Konfigurieren Sie [Speicherlayouts](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Save-layouts-de) unter **Speicherziele**. Das Hilfesymbol neben dem Einstellungstitel öffnet jederzeit die integrierte Anleitung. Suchen Sie in den Obsidian-Einstellungen nach **Cover-Ordner**, **Zugangsdaten synchronisieren** oder **Häufige Voreinstellungen**; bei deaktivierter Serienverfolgung führt die Suche nach **TMDB** zuerst zum Schalter der Funktion.

#### Zugangsdaten auf mehreren Geräten

Neue Zugangsdaten bleiben standardmäßig auf diesem Gerät. Verwenden Sie auf allen Geräten dieselbe Plugin-Version:

1. Öffnen Sie auf dem Gerät mit den vollständigsten Zugangsdaten **Dienste → Verschlüsselte Synchronisierung aktivieren**. Wählen und bestätigen Sie eine eigene Passphrase mit mindestens 12 Zeichen.
2. Synchronisieren Sie `.obsidian/plugins/media-capture/data.json`. Wählen Sie nach dem Empfang auf den anderen Geräten **Dienste → Zugangsdaten entsperren** und geben Sie dieselbe Passphrase ein.

Nach der Synchronisierung werden separate lokale Zugangsdaten gelöscht. Sichern Sie vor dem Entsperren die nur auf diesem Gerät vorhandenen Zugangsdaten. Auch deaktivierte Dienste sowie Änderungen und Löschungen werden synchronisiert. Fehlen verschlüsselte Einstellungen, stellen Sie `data.json` von einem synchronisierten Gerät wieder her. Zugangsdaten im Klartext werden abgelehnt.

Zugangsdaten werden mit AES-256-GCM verschlüsselt. Der Schlüssel bleibt im lokalen Schlüsselspeicher, und die Passphrase wird nicht in synchronisierte Dateien geschrieben. Bewahren Sie die Passphrase separat auf.

#### Daten und Netzwerk

- **Lokale Dateien und Vault-Grenzen:** Das Plugin liest und schreibt ausschließlich innerhalb des aktuellen Obsidian-Vaults und greift nicht auf Dateien außerhalb des Vaults zu. `data.json` speichert Einstellungen; `records.json` speichert erfasste Metadaten und Ausgabeindizes; API-Keys und Tokens bleiben standardmäßig im lokalen Obsidian-Schlüsselspeicher (oder AES-256-GCM-verschlüsselt in `data.json`, wenn verschlüsselte Synchronisierung aktiviert ist). Behalten Sie beide Dateien bei der Gerätesynchronisierung und entfernen Sie Zugangsdaten, bevor Sie Konfigurationen teilen. Beispiel-Trackingdaten bleiben in `Capture Sample`.
- **Vault-Scan und Sammeländerungen:** Bei fehlendem Indexeintrag prüft die Einzelerfassung den Markdown-Metadaten-Cache des Vaults. Tagesnotizen werden nur im konfigurierten Ordner gesucht. Wenn das optionale **Aufgabenprotokoll** aktiviert ist, liest das Plugin Markdown-Notizen über den Obsidian-Cache, um abgehakte Aufgaben zu erkennen. **Vorlage auf vorhandene Einträge anwenden** durchsucht passende Notizen vor dem Überschreiben, zeigt zuerst eine Vorschau und legt eine `.media-capture-backup`-Kopie an; erstellen Sie vor Sammelaktualisierungen dennoch ein Vault-Backup.
- **Konten und Netzwerkanfragen:** Die Basiserfassung ist kostenlos und erfordert weder Konto noch API-Key. Erfassung und Cover-Reparatur kontaktieren Medienplattformen, öffentliche Verzeichnisse und Bilddienste. Optionale Such-, Synchronisierungs-, Musikwiedergabe- und Daily-Quellen nutzen Ihre eigenen Drittanbieterkonten oder API-Keys und kontaktieren nur den jeweiligen Anbieter. DeepSeek erhält den Prompt der Vorlage; Anfragen für Douban und NetEase Cloud Music nutzen ein Login-Cookie; die optionale WeRead-Markierungssynchronisierung nutzt einen API-Key. **Das Plugin enthält keine Telemetrie.** Anbieterdetails und Fehlerbehebung finden Sie im [Benutzerhandbuch](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home-de).
- **Sprachen und Plattformen:** Die Oberfläche folgt der Sprache von Obsidian (Vereinfachtes Chinesisch, Englisch, Französisch, Japanisch und Deutsch — `zh`, `en`, `fr`, `ja`, `de`) und lässt sich auf Desktop und Mobilgeräten aktivieren. Tests mit Chromium und WebKit unter Windows und einer simulierten Obsidian-Umgebung decken die Erfassung und QR-Anmeldung bei Breiten von 320 bis 1280 Pixeln sowie das Entsperren zwischen den Browsern ab. Anmeldung, Dateisynchronisierung und Wiedergabe müssen auf Android, iOS und macOS noch auf echten Geräten geprüft werden.

#### Entwicklung

```sh
npm ci
npm run check
```

Die Build-Ausgabe wird nach `release/media-capture/` geschrieben. Für lokales Deployment kopieren Sie `.deploy.example.json` nach `.deploy.local.json`, tragen den absoluten Pfad Ihres Vaults unter `vaultPath` ein und führen `npm run deploy` aus. Das Deployment aktualisiert die Laufzeitdateien und behält Einstellungen sowie Datensätze bei. Trennen Sie das Quell-Repository vom installierten Plugin-Verzeichnis.

#### Lizenz

[GNU General Public License v3.0 (`GPL-3.0-only`)](LICENSE). Quelle und MIT-Lizenz der Beispiel-Körperkarten sind unter [assets](sample/Capture%20Sample/assets/SOURCE.md) dokumentiert.
