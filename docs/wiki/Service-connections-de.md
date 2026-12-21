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

### Zugangsdaten auf mehreren Geräten

Die verschlüsselte Synchronisierung ist ab 0.25.0 verfügbar. Verwende auf allen Geräten dieselbe Plugin-Version. Neue Zugangsdaten bleiben standardmäßig auf diesem Gerät.

1. Öffne auf dem Gerät mit den vollständigsten Zugangsdaten **Dienste → Verschlüsselte Synchronisierung aktivieren**. Wähle und bestätige eine eigene Passphrase mit mindestens 12 Zeichen.
2. Synchronisiere `.obsidian/plugins/media-capture/data.json`. Wähle nach dem Empfang auf den anderen Geräten **Dienste → Zugangsdaten entsperren** und gib dieselbe Passphrase ein.

Das Plugin verschlüsselt Zugangsdaten mit AES-256-GCM. Der Schlüssel bleibt im lokalen Schlüsselspeicher. Die Passphrase wird nicht in synchronisierte Dateien geschrieben. Änderungen und Löschungen werden übernommen. Bewahre die Passphrase separat auf. Kann das Gerät den Schlüssel nicht speichern, entsperre das Plugin nach dem Neustart erneut.

Nach der Synchronisierung werden separate lokale Zugangsdaten gelöscht. Sichere vor dem Entsperren die nur auf diesem Gerät vorhandenen Zugangsdaten. Auch deaktivierte Dienste werden synchronisiert. Fehlen verschlüsselte Einstellungen, stelle `data.json` von einem synchronisierten Gerät wieder her. Zugangsdaten im Klartext werden abgelehnt.

Ist Douban oder WeRead eingerichtet, wähle auf dem zweiten Gerät **Anmeldung prüfen** für Douban oder **Key prüfen** für WeRead. Die Onlineprüfung importiert keine Sammlungen oder Markierungen. Bei Erfolg ist kein neuer QR-Scan nötig.

## Netzwerkanfragen & Datenschutz

Erfassung, Suche, Synchronisierung, QR-Anmeldung, Überprüfung und Tagesvorlagen können Anbieter kontaktieren. Die optionale Reparatur beim Start lädt Cover nach. Bei fehlgeschlagenem Download kann ein externes Douban-Cover beim Lesen geladen werden.

- **DeepSeek** erhält den in deiner Vorlage definierten Prompt.
- **Tencent IP-Standort**, **Amap-Wetter** und **`wttr.in`** erhalten die entsprechende Standortabfrage.
- Titel, Wetterbeschreibungen und Backend-Fehlermeldungen externer Anbieter bleiben in ihrer Originalsprache.

Schlägt eine Anfrage fehl, prüfe Zugangsdatentyp, Netzwerkzugang und Kontoberechtigungen beim Anbieter. Häufige Lösungen findest du unter [Fehlerbehebung](Troubleshooting-de.md).

---

[← Funktionsmodule](Modules-de.md) · [Beispiel-Vault →](Sample-vault-de.md)
