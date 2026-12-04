### Kurse

[[Capture Sample/Start|Sprache wählen]]

#### Vorbereitung

Aktiviere Serienverfolgung. Bilibili-Mehrteiler und -Sammlungen erfordern keine Zugangsdaten; YouTube-Playlists funktionieren standardmäßig ohne API-Schlüssel, oder du kannst unter Dienstverbindungen optional einen YouTube Data API v3-Schlüssel für Playlists mit mehr als 100 Einträgen hinterlegen.

Ausgabe: `data/courses.json` und die heutige Beispiel-Tagesnotiz unter `daily`. Das Abhaken einer Folge markiert auch frühere ungesehene Folgen; das Entfernen betrifft nur diese Folge. Nutze Folgen aktualisieren für neue Videos oder Verknüpfung lösen, um einen Kurs aus der aktiven Liste zu entfernen.

Die oben genannten Pfade gelten relativ zu Capture Sample.

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "courses", lang: "de" });
```

[[Capture Sample/de/Starten|Zurück zur Übersicht]]
