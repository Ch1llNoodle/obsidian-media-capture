### Lesen

[[Capture Sample/Start|Sprache wählen]]

#### Vorbereitung

Aktiviere Leseverfolgung. Für die tägliche Seitenerfassung sind keine Zugangsdaten nötig. Gib einen Buchtitel und ein Datum ein, lade den Fortschritt, trage Start- und aktuelle Seite ein und speichere. Derselbe Titel kennzeichnet dasselbe Buch; lade nach einer Titeländerung erneut. Für WeRead-Markierungen optional den WeRead API-Key unter Dienste einrichten (QR-Anmeldung unterstützt).

Ausgabe: data/reading.json, die Beispiel-Tagesnotiz für das gewählte Datum und reading/<Buch>.md für WeRead-Markierungen.

Die oben genannten Pfade gelten relativ zu Capture Sample.

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "reading", lang: "de" });
```

[[Capture Sample/de/Starten|Zurück zur Übersicht]]
