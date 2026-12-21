### Kurse

[[Capture Sample/de/Arbeitsbereich|Arbeitsbereich]] [[Capture Sample/de/Starten|Anleitung]]

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "courses", lang: "de" });
```

> [!info]- Anleitung
> Aktiviere Serienverfolgung. Bilibili-Mehrteiler und -Sammlungen erfordern keine Zugangsdaten; YouTube-Playlists funktionieren standardmäßig ohne API-Schlüssel, oder du kannst unter Dienstverbindungen optional einen YouTube Data API v3-Schlüssel für Playlists mit mehr als 100 Einträgen hinterlegen.
>
> Ausgabe: `data/courses.json` und die heutige Beispiel-Tagesnotiz unter `daily`. Das Abhaken einer Folge markiert auch frühere ungesehene Folgen; das Entfernen betrifft nur diese Folge. Nutze Folgen aktualisieren für neue Videos oder Verknüpfung lösen, um einen Kurs aus der aktiven Liste zu entfernen.
>
> Die oben genannten Pfade gelten relativ zu Capture Sample.
