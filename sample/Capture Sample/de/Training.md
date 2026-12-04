### Training

[[Capture Sample/Start|Sprache wählen]]

#### Vorbereitung

Aktiviere Trainingsverfolgung. Keine Zugangsdaten nötig. Erfasse oben das tägliche Gewicht in kg für das Verlaufsdiagramm oder gib einen Videolink oder festen Namen ein, lade gespeicherte Auswahlen, wähle Muskelgruppen aus und speichere.

Ausgabe: Frontmatter-Eigenschaft `weight` in `daily/YYYY-MM-DD.md` und `data/exercise.json`. Muskelkennungen sind sprachübergreifend einheitlich; die enthaltene Körperkarte unterstützt männliche/weibliche sowie Vorder-/Rückansichten und teilt Auswahlen mit den Kontrollkästchen.

Die oben genannten Pfade gelten relativ zu Capture Sample.

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "exercise", lang: "de" });
```

[[Capture Sample/de/Starten|Zurück zur Übersicht]]
