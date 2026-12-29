### Capture-Beispiele

> [!tip] [[Capture Sample/de/Arbeitsbereich|Arbeitsbereich öffnen]]
> Wähle **Beispieltag** und **Rückblick**. Die Woche umfasst 19 gelesene Seiten. Schließe die Aufgabe vom Vortag ab. Öffne unter Werke die Verknüpfung von Signal zu Orbit. Suche unter Wissen nach `optics` und öffne die Notiz in geteilter Ansicht.

[[README|Languages]]

Im Beispiel-Vault sind Plugins, Module und Pfade eingerichtet. Die Installationsschritte gelten für die Übernahme in einen anderen Vault.

#### Erster Medieneintrag

1. Klicke auf das Capture-Symbol in der Seitenleiste oder führe den Befehl Media Capture: Capture media aus.
2. Füge einen Podcast-Folgenlink oder einen vollständigen YouTube-/Bilibili-Videolink ein und rufe die Informationen ab.
3. Prüfe das unten angezeigte Ziel und wähle Speichern und öffnen. Für die Medienaufnahme werden weder API-Schlüssel noch Dataview benötigt.

#### Suche in den Einstellungen ausprobieren

1. Suche in den Obsidian-Einstellungen nach **Häufige Voreinstellungen**. Öffne den Treffer und sieh dir die Optionen an, ohne auf **Voreinstellung anwenden** zu klicken.
2. Suche nach **Cover-Ordner**. Das Feld ist gesperrt, wenn **Cover lokal speichern** deaktiviert ist.
3. Suche nach **TMDB**. Ist die **Serienverfolgung** deaktiviert, führt der Treffer zu ihrem Schalter.

#### Optionaler Test mit zwei Geräten

1. Öffne auf dem Gerät mit den vollständigsten Zugangsdaten **Dienste → Verschlüsselte Synchronisierung aktivieren**. Wähle und bestätige eine eigene Passphrase mit mindestens 12 Zeichen.
2. Synchronisiere `.obsidian/plugins/media-capture/data.json`. Wähle nach dem Empfang auf den anderen Geräten **Dienste → Zugangsdaten entsperren** und gib dieselbe Passphrase ein.
3. Ist Douban oder WeRead eingerichtet, wähle auf dem zweiten Gerät **Anmeldung prüfen** für Douban oder **Key prüfen** für WeRead. Die Onlineprüfung importiert keine Sammlungen oder Markierungen. Bei Erfolg ist kein neuer QR-Scan nötig.

> [!tip]
> Siehst du noch **Verschlüsselte Synchronisierung aktivieren**, prüfe den Synchronisierungsumfang für den Plugin-Ordner. Lade das Plugin nach Empfang der Datei neu, ohne eine zweite Passphrase anzulegen.

#### Beispiele

Interaktive Beispiele erfordern Dataview. Installiere es unter Einstellungen → Community-Plugins → Durchsuchen, aktiviere es und schalte anschließend in seinen Einstellungen JavaScript-Abfragen ein. Öffne Beispielseiten in der Leseansicht. Jede Seite nennt das benötigte Capture-Modul. Trage nur Zugangsdaten für Funktionen ein, die du aktivierst. Daily-Quellen-Vorlagen nutzen stattdessen Templater.

| Beispiel | Vorbereitung & Ablauf | Ausgabe |
| --- | --- | --- |
| [[Capture Sample/de/Lesen\|Lesen]] | Aktiviere Leseverfolgung (keine Zugangsdaten nötig). Gib Buchtitel und Datum ein, lade den Fortschritt, trage Start- und aktuelle Seite ein und speichere. Derselbe Titel kennzeichnet dasselbe Buch; nach einer Änderung erneut laden. | data/reading.json und die Beispiel-Tagesnotiz für das gewählte Datum. |
| [[Capture Sample/de/Serien\|Serien]] | Aktiviere Serienverfolgung und trage das TMDB API Read Access Token unter Dienste ein. Suche eine Serie, wähle eine Staffel, hake Folgen ab, aktualisiere, markiere als abgeschlossen oder löse die Verknüpfung. | data/series.json. Beim erneuten Öffnen werden verknüpfte Staffeln und Fortschritte wieder geladen. |
| [[Capture Sample/de/Kurse\|Kurse]] | Aktiviere Serienverfolgung. Füge eine Bilibili-Mehrteiler-/Sammlungs-URL oder YouTube-Playlist-URL ein (YouTube-API-Schlüssel optional ab 100 Einträgen), um Folgen abzurufen, abzuhaken oder als abgeschlossen zu markieren. | data/courses.json und die heutige Beispiel-Tagesnotiz. |
| [[Capture Sample/de/Orte\|Orte]] | Aktiviere Ortsverfolgung und trage einen Amap Web Service Key ein. Suche oder verwende gespeicherte Orte wieder, sortiere bzw. entferne heutige Besuche und sieh dir bei aktiviertem Maps die Tageskarte an. | Ortsnotizen unter places, eine places-Eigenschaft in der heutigen Beispiel-Tagesnotiz sowie Places.base für Maps. |
| [[Capture Sample/de/Lernen\|Lernen]] | Aktiviere Lernsynchronisierung und trage ein Maimemo-Token ein. Schließe die Synchronisierung in Maimemo ab und drücke dann die Schaltfläche. Unten werden zuletzt synchronisierte Tage angezeigt. | Heutige Beispiel-Tagesnotiz: Eigenschaften new_words, review_words und studied. |
| [[Capture Sample/de/Training\|Training]] | Aktiviere Trainingsverfolgung (keine Zugangsdaten nötig). Erfasse das tägliche Gewicht in kg für das Verlaufsdiagramm oder wähle Muskelgruppen für ein Trainingsvideo aus und speichere. | Eigenschaft weight in Tagesnotizen und data/exercise.json mit enthaltener Körperkarte (männlich/weiblich, vorne/hinten). |
| [[Capture Sample/de/Douban\|Douban]] | Douban-Synchronisierung aktivieren. Unter Media Capture → Dienste **Per QR-Code anmelden** wählen und mit der Douban-App scannen. Per Link lassen sich Bücher, Filme, Serien, Alben, Spiele, Theaterstücke und Artikel einzeln hinzufügen. | Der markierte Bereich unten. Cover liegen unter image. Eigene Notizen außerhalb der Markierungen bleiben erhalten. |
| [[Capture Sample/de/Musik\|Musik]] | Musikwiedergabe aktivieren. Unter Media Capture → Dienste **Per QR-Code anmelden** mit NetEase Cloud Music wählen. Titellink oder `163cn.tv`-Kurzlink einfügen. | Cover unter image; Audiostream wird bei Bedarf geladen. |

- [[Capture Sample/de/Aufgaben|Aufgabenprotokoll]]
- [[Capture Sample/de/Daily-Quellen|Daily-Quellen]]

Tracker-Daten werden unter Capture Sample/data, Beispiel-Tagesnotizen unter Capture Sample/daily, Orte unter Capture Sample/places und Cover unter Capture Sample/image gespeichert. Medienaufnahme und Aufgabenprotokoll behalten deine bestehenden Plugin- und Tagesnotiz-Einstellungen bei. Beispieldaten nutzen Asia/Shanghai. Titel und Wetterdaten externer Dienste bleiben in ihrer Originalsprache.

Die Serienverfolgung legt außerdem die heutige Beispiel-Tagesnotiz unter Capture Sample/daily als datiertes Ziel an; öffne die Seite Serien erneut, um die interaktive Folgenliste zu prüfen.
