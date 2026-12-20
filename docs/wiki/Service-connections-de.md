> [English](Service-connections.md) · [简体中文](Service-connections-zh-CN.md) · [Français](Service-connections-fr.md) · [日本語](Service-connections-ja.md) · **Deutsch**

Öffne nach dem Aktivieren eines Moduls oder Auswählen einer Tagesnotiz-Quelle **Einstellungen → Media Capture → Dienste**. Es werden nur die Zugangsdaten angezeigt, die deine aktiven Funktionen tatsächlich benötigen (Amap wird gemeinsam für Ortssuche und Wetter genutzt).

> [!NOTE]
> Eingabefelder sind standardmäßig maskiert; über das Augensymbol lässt sich ein Wert vorübergehend einblenden. Ein ausgefülltes Feld zeigt nur einen gespeicherten Wert an — es prüft die Verbindung **nicht** automatisch.

## Zugangsdaten-Referenz

| Funktion | Anbieter | Einzutragender Wert |
| --- | --- | --- |
| **Serien-Metadaten** | TMDB | `API Read Access Token` (kein v3 API Key) |
| **Kurs- / Video-Playlists** | YouTube | Data API v3 Key (optional; leer lassen für Analyse ohne Schlüssel; Bilibili benötigt keinen Schlüssel) |
| **Buchmarkierungen** | WeRead | Optionaler API-Key (`wrk-...`, unter **Lese-Tracking**): unter Dienste **QR scannen** wählen, um den Key per WeChat-QR-Code abzurufen (nur der API-Key wird gespeichert, temporäre Login-Cookies werden verworfen), oder manuell einfügen. |
| **Lern-Sync** | Maimemo | Open API Token |
| **Ortssuche & Wetter** | Amap | Web Service Key |
| **Standort** | Tencent Maps | Location-service Key |
| **Gruß** | DeepSeek | API Key |
| **Gedicht** | Jinrishici | User Token |
| **Mondphase** | `wttr.in` | Nicht erforderlich |
| Douban | Douban | Douban-Synchronisierung aktivieren. Unter Media Capture → Dienste **Per QR-Code anmelden** wählen und den Code mit der Douban-App scannen (wird vor dem Speichern geprüft). |

### Funktionen ohne Dienstschlüssel

- **Medien erfassen**, **Trainings-Tracking**, **Aufgabenprotokoll** sowie die Seitenerfassung im **Lese-Tracking** benötigen hier keinen der genannten Schlüssel.

## Sicherheit & Speicherung

> [!WARNING]
> Erstelle Zugangsdaten im Entwickler-/API-Portal des jeweiligen Anbieters und füge sie **ausschließlich** in den Einstellungen von Media Capture ein. Speichere Schlüssel niemals in Beispielseiten, Markdown-Notizen oder öffentlichen Repositories.

- Das Deaktivieren einer Funktion blendet deren Eingabefelder aus, löscht jedoch keine gespeicherten Werte.
- Entferne Zugangsdaten aus `data.json`, bevor du deine Plugin-Konfiguration teilst.

## Netzwerkanfragen & Datenschutz

Anfragen werden nur gesendet, wenn du ausdrücklich eine Erfassung, Suche oder Synchronisierung startest oder eine Tagesnotiz-Quellenvorlage einfügst:

- **DeepSeek** erhält den in deiner Vorlage definierten Prompt.
- **Tencent IP-Standort**, **Amap-Wetter** und **`wttr.in`** erhalten die entsprechende Standortabfrage.
- Titel, Wetterbeschreibungen und Backend-Fehlermeldungen externer Anbieter bleiben in ihrer Originalsprache.

Schlägt eine Anfrage fehl, prüfe Zugangsdatentyp, Netzwerkzugang und Kontoberechtigungen beim Anbieter. Häufige Lösungen findest du unter [Fehlerbehebung](Troubleshooting-de.md).

---

[← Funktionsmodule](Modules-de.md) · [Beispiel-Vault →](Sample-vault-de.md)
