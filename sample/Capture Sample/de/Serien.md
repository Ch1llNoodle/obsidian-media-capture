### Serien

[[Capture Sample/de/Arbeitsbereich|Arbeitsbereich]] [[Capture Sample/de/Starten|Anleitung]]

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "series", lang: "de" });
```

> [!info]- Anleitung
> Aktiviere Serienverfolgung und trage das TMDB API Read Access Token unter Dienstverbindungen ein. Suche eine Serie, wähle eine Staffel und hake dann Folgen ab. Das Abhaken einer Folge markiert auch frühere ungesehene Folgen; das Entfernen betrifft nur diese Folge.
>
> Ausgabe: data/series.json und die heutige Beispiel-Tagesnotiz unter daily. Beim erneuten Öffnen der Seite werden verknüpfte Staffeln und Fortschritte aus der JSON-Datei geladen. Die Tagesnotiz dient als datiertes Ziel; die interaktive Folgenliste wird hier angezeigt.
>
> Die oben genannten Pfade gelten relativ zu Capture Sample.
