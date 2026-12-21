### Lernen

[[Capture Sample/de/Arbeitsbereich|Arbeitsbereich]] [[Capture Sample/de/Starten|Anleitung]]

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "study", lang: "de" });
```

> [!info]- Anleitung
> Aktiviere Lernsynchronisierung und trage ein Maimemo-Token ein. Schließe die Synchronisierung in Maimemo ab und drücke dann die Schaltfläche. Dieses Beispiel synchronisiert den heutigen Tag in Asia/Shanghai, keine vergangenen Daten.
>
> Ausgabe: Heutige Beispiel-Tagesnotiz mit den Eigenschaften new_words, review_words und studied.
>
> Die oben genannten Pfade gelten relativ zu Capture Sample.
>
> Nach der Synchronisierung öffnet sich die heutige Tagesnotiz. Prüfe ihre Eigenschaften und öffne die Notiz erneut, um zu bestätigen, dass sie gespeichert bleiben. Die Zähler werden durch die aktuellen Gesamtwerte ersetzt, sodass mehrfaches Synchronisieren nichts doppelt addiert. Ein positiver Wert setzt studied auf true; ein Wert von null behält den bestehenden Wert bei. Schlägt die Synchronisierung fehl, bleiben vorhandene Eigenschaften unverändert; eine neu erstellte leere Beispiel-Tagesnotiz kann bestehen bleiben.
