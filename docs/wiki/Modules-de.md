> [English](Modules.md) · [简体中文](Modules-zh-CN.md) · [Français](Modules-fr.md) · [日本語](Modules-ja.md) · **Deutsch**

Aktiviere unter **Einstellungen → Media Capture → Funktionen** nur die Module, die du wirklich brauchst. Die In-App-Hilfe erklärt Vorbereitung, Ablauf und erwartete Ergebnisse jeder Funktion, während die Einstellungen auf Schalter und Konfiguration fokussiert bleiben.

Aktiviere Lesen oder die Douban-Synchronisierung für **Buchinformationen**. Die optionale Bereinigung erhält Untertitel und Bandnummern. WeRead liefert Autoren. Skripte können Douban-Details abrufen, um fehlende Autoren und Übersetzer zu ergänzen.

> [!NOTE]
> Das Deaktivieren eines Moduls behält dessen Einstellungen und vorhandene Einträge bei, blockiert jedoch neue Aufzeichnungen.

## Modulübersicht

| Modul | Einstiegspunkt | Voraussetzungen |
| --- | --- | --- |
| **Medien erfassen** | Seitenleistensymbol oder Befehl **Medien erfassen** | Freigabelink (kein Dienstschlüssel) |
| **Aufgabenprotokoll** | Eine normale Markdown-Aufgabe abhaken | Kern-Plugin **Tagesnotizen** + konfigurierte Protokoll-Überschrift |
| **Serien-Tracking** | Begleitseite für Serien oder Kurse | TMDB API Read Access Token (TV-Serien); optional YouTube API Key (Playlists; Bilibili ohne Schlüssel) |
| **Lese-Tracking** | Begleitseite fürs Lesen | Buchtitel und Seitenbereich (kein Schlüssel nötig); optional WeRead API-Key (`wereadApiKey`, per QR-Code abrufbar) für Buchmarkierungen |
| **Orte-Tracking** | Begleitseite für Orte | Amap Web Service Key |
| **Lern-Sync** | Schaltfläche auf der Lern-Begleitseite | Maimemo Open API Token |
| **Trainings-Tracking** | Begleitseite fürs Training | Video-ID und Muskelgruppen-Auswahl (kein Dienstschlüssel) |
| **Douban-Sync** | Buch-, Serien-, Film-, Musik-, Spiel- und Theater-Sammlungen lassen sich synchronisieren. Per Link lassen sich Bücher, Filme, Serien, Alben, Spiele, Theaterstücke und Artikel einzeln hinzufügen. | `doubanCookie` |
| **Tagesnotiz-Quellen** | Neue Notiz aus einer kompatiblen Vorlage | Aktivierte Quellen + jeweils erforderliche Zugangsdaten |

## Begleitseiten

Media Capture stellt die Aufzeichnungsoperationen bereit; dein Vault liefert die interaktiven Seiten und das visuelle Layout.

> [!IMPORTANT]
> Das Einschalten eines Moduls oder Eingeben eines Tokens erstellt **nicht** automatisch ein Bücherregal, eine Karte oder eine Tagesnotiz-Vorlage. Kopiere die fertigen Beispiele aus dem [Beispiel-Vault](Sample-vault-de.md), um jedes Modul ohne eigene Skripte auszuprobieren.

### Modulspezifisches Verhalten

- **Serien-Tracking:** Das Abhaken einer Episode markiert den Fortschritt kumulativ bis einschließlich dieser Episode; das Abwählen betrifft nur diese einzelne Episode.
- **Lese-Tracking:** Speichert den Seitenbereich jedes Tages unabhängig.
- **Lern-Sync:** Zielt immer auf den aktuellen Tag gemäß der Zeitzone der Seite (`Asia/Shanghai` im Beispiel-Vault).

## Tagesnotiz-Quellen

Standort, Wetter, Mondphase, Gruß und Gedicht lassen sich unabhängig aktivieren und stehen standardmäßig alle auf **Aus**:

- **Kein Schlüssel für Mondphase nötig:** Verwendet `wttr.in` ohne Zugangsdaten.
- **Sicherer Rückfall:** Eine deaktivierte oder fehlgeschlagene Quelle liefert leeren Inhalt zurück, sodass deine Vorlage auf ihren Standardwert zurückfallen kann.
- **Nicht destruktiv:** Das Aktivieren einer Quelle überschreibt niemals bestehende Tagesnotizen.

### Douban API

Die Suche liefert eine Liste von Treffern mit `{ title, url }`. Bei gesperrter Suche einen direkten Link einfügen. Mit `imageFolder` wird das geprüfte Cover im Vault gespeichert. Ein Eintrag enthält `id`, `kind`, `title`, `url`, `cover` und `date`.

```js
const { services } = plugin.records;
const results = await services.searchDouban(keyword);
const item = await services.fetchDoubanItem(url, { imageFolder });
```

### WeRead API

Erfordert **Lese-Tracking** und einen optionalen WeRead API-Key (`wrk-...`, per **QR scannen** unter **Dienste** abrufbar oder manuell eingetragen). Liefert normalisierte Bücher (`bookId`, `title`, `author`, `cover`, `noteCount`, `reviewCount`, `sort`, `bookType`) sowie sortierte Markierungen (`id`, `text`, `thought`, `chapterTitle`, `range`, `date`).

```js
const { services } = plugin.records;
const books = await services.fetchWereadNotebooks();
const { highlights } = await services.fetchWereadHighlights(books[0].bookId);
```

---

[← Speicher-Layouts](Save-layouts-de.md) · [Dienst-Zugangsdaten →](Service-connections-de.md)
