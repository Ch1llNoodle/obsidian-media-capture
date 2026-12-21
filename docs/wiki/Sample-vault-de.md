> [English](Sample-vault.md) · [简体中文](Sample-vault-zh-CN.md) · [Français](Sample-vault-fr.md) · [日本語](Sample-vault-ja.md) · **Deutsch**

Der Beispiel-Vault bietet einsatzbereite interaktive Seiten und Vorlagen, mit denen du jedes Modul ohne eigenen Code ausprobieren kannst.

## Einrichtung

1. Öffne das [Quell-Repository](https://github.com/Ch1llNoodle/obsidian-media-capture), wähle **Code → Download ZIP**, entpacke das Archiv und öffne den Ordner `sample`.
2. Kopiere den gesamten Ordner `Capture Sample` in das Stammverzeichnis deines Obsidian-Vaults. Behalte den Ordnernamen sowie `scripts/demo.js` und `scripts/strings.json` unverändert bei.
3. Öffne `Capture Sample/Start.md` und wähle **Deutsch** (`Capture Sample/de/Starten.md`), **English**, **简体中文**, **Français** oder **日本語** (`Capture Sample/ja/はじめに.md`). Jede Sprache enthält Anleitungen, interaktive Bedienelemente, Statusmeldungen und Tagesnotiz-Vorlagen.
4. Aktiviere die auf den gewünschten Beispielseiten genannten Module und trage nur deren erforderliche Zugangsdaten ein.

## Suche in den Einstellungen ausprobieren

1. Suche in den Obsidian-Einstellungen nach **Häufige Voreinstellungen**. Öffne den Treffer und sieh dir die Optionen an, ohne auf **Voreinstellung anwenden** zu klicken.
2. Suche nach **Cover-Ordner**. Das Feld ist gesperrt, wenn **Cover lokal speichern** deaktiviert ist.
3. Suche nach **TMDB**. Ist die **Serienverfolgung** deaktiviert, führt der Treffer zu ihrem Schalter.

## Optionaler Test mit zwei Geräten

Trage keine Schlüssel oder Passphrasen in Beispielnotizen ein. Konfiguriere [die Synchronisierung](Service-connections-de.md) in Media Capture → **Dienste**.

Ist Douban oder WeRead eingerichtet, wähle auf dem zweiten Gerät **Anmeldung prüfen** für Douban oder **Key prüfen** für WeRead. Die Onlineprüfung importiert keine Sammlungen oder Markierungen. Bei Erfolg ist kein neuer QR-Scan nötig.

## Plugin-Abhängigkeiten

| Funktion | Erforderliche Plugins & Einstellungen |
| --- | --- |
| **Medien erfassen** | Nur Media Capture |
| **Aufgabenprotokoll** | Media Capture + Kern-Plugin **Tagesnotizen** |
| **Interaktive Tracker** (Lesen, Serien, Orte, Lernen, Training, Douban) | Media Capture + **Dataview** mit aktiviertem **Enable JavaScript Queries** (in der **Leseansicht** öffnen) |
| **Tagesnotiz-Quellenvorlagen** | Media Capture + **Templater** |

## Zuerst ein Offline-Beispiel testen

- **Lesen:** Öffne das Lese-Beispiel, gib Buchtitel und Datum ein, lade den Fortschritt, trage Seitenzahlen ein und speichere. Lade dasselbe Buch erneut, um den Eintrag zu prüfen.
- **Training:** Gib eine Video-Kennung ein, wähle Muskelgruppen auf der Körperkarte aus, speichere und lade neu.

> [!TIP]
> Weder **Lesen** noch **Training** benötigen einen externen Dienstschlüssel.

### Weitere Beispielseiten

- **Serien:** Serien suchen, Staffel auswählen und Episoden abhaken.
- **Orte:** Orte suchen und Besuchslinks schreiben.
- **Lernen:** Heutige Wortzahlen speichern.
- **Markierungen und Gedanken aus WeRead** · Die Notizen landen in `Capture Sample/reading/`, die Seitenzahlen in `data/reading.json`. Die Synchronisierung erfasst alle unterstützten Bücher mit Anmerkungen im Konto, unabhängig vom eingegebenen Titel.
- **Douban** · Buch-, Serien-, Film-, Musik-, Spiel- und Theater-Sammlungen lassen sich synchronisieren. Per Link lassen sich Bücher, Filme, Serien, Alben, Spiele, Theaterstücke und Artikel einzeln hinzufügen.
- **Tagesnotiz-Quellen:** Führt durch das Einfügen der Templater-Vorlage in eine leere datierte Notiz.

## Ordnerstruktur & Daten

```text
Capture Sample/
├── Start.md           # Sprachauswahl und englischer Einstiegspunkt
├── zh-CN/开始使用.md  # Leitfaden auf Vereinfachtem Chinesisch
├── fr/Demarrer.md     # Französischer Leitfaden
├── ja/はじめに.md     # Japanischer Leitfaden
├── de/Starten.md      # Deutscher Leitfaden
├── data/              # JSON-Dateien der Tracker
├── reading/           # Markierungen und Gedanken aus WeRead
├── daily/             # Erzeugte Tagesnotizen
├── places/            # Ortsnotizen
├── image/             # Heruntergeladene Cover
└── scripts/           # Erforderliche demo.js & strings.json
```

- Medien erfassen und das Aufgabenprotokoll nutzen weiterhin deine bestehenden Plugin- und **Tagesnotizen**-Einstellungen.
- Beispieldaten verwenden die Zeitzone `Asia/Shanghai`.

## Sprache & Datenschutz

- **Sprachübergreifende Kontinuität:** Beim Wechseln der Beispielsprache werden Bedienelemente, Hilfetexte und Vorlagentexte aktualisiert, während stabile Kennungen für Bücher, Videos und Muskelgruppen erhalten bleiben — gespeicherte Auswahlen lassen sich sprachübergreifend nahtlos laden.
- **Keine automatische Übersetzung:** Von Diensten gelieferte Titel oder Wetterangaben sowie deine eigenen Namen und Aufzeichnungen werden niemals automatisch übersetzt.
- **Nur explizite Aktionen:** Das Öffnen einer Beispielseite liest lediglich lokale Dateien — es importiert keine Einstellungen, legt keine Daten an und kontaktiert keine externen Dienste, bevor du ausdrücklich auf Speichern/Suchen/Synchronisieren klickst oder eine Quellenvorlage einfügst.

---

[← Dienst-Zugangsdaten](Service-connections-de.md) · [Fehlerbehebung →](Troubleshooting-de.md)
