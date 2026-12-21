### Orte

[[Capture Sample/de/Arbeitsbereich|Arbeitsbereich]] [[Capture Sample/de/Starten|Anleitung]]

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "places", lang: "de" });
```

> [!info]- Anleitung
> Aktiviere Ortsverfolgung und trage einen Amap Web Service Key ein. Suche ein Stichwort mit optionaler Stadt und wähle ein Ergebnis aus, um den heutigen Besuch zu erfassen.
>
> Ausgabe: Ortsnotizen unter places und eine places-Eigenschaft in der heutigen Beispiel-Tagesnotiz.
>
> Die oben genannten Pfade gelten relativ zu Capture Sample.
>
> Nach dem Speichern öffnet sich die heutige Tagesnotiz. Prüfe ihre `places`-Eigenschaft und folge dem Link zur Ortsnotiz. Wenn du denselben Ort erneut auswählst, wird die bestehende Notiz wiederverwendet und nur ein Besuchslink behalten. Über die Liste unten kannst du die heutigen Besuche neu ordnen, einen Besuch entfernen (die Ortsnotiz bleibt erhalten) oder gespeicherte Orte ohne erneute Suche wiederverwenden. Mit aktiviertem Maps-Plugin öffne `Capture Sample/Places.base`, um gespeicherte Orte auf einer Karte anzuzeigen.
