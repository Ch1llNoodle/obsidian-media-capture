### Douban

[[Capture Sample/Start|Sprache wählen]]

#### Vorbereitung

Aktiviere Douban-Synchronisierung. Installiere das Douban-Plugin und melde dich dort an. Dieses Beispiel synchronisiert gelesene, aktuelle und gemerkte Büchersammlungen. Bei vielen Büchern kann die Synchronisierung etwas dauern.

Ausgabe: Der markierte Bereich unten. Cover werden unter image gespeichert. Eigene Notizen außerhalb der Markierungen bleiben erhalten.

Die oben genannten Pfade gelten relativ zu Capture Sample.

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "douban", lang: "de", path: dv.current().file.path });
```

<!-- douban:start -->

<!-- douban:end -->

### Notizen

[[Capture Sample/de/Starten|Zurück zur Übersicht]]
