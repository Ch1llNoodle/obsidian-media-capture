> [English](Save-layouts.md) · [简体中文](Save-layouts-zh-CN.md) · [Français](Save-layouts-fr.md) · [日本語](Save-layouts-ja.md) · **Deutsch**

Öffne **Einstellungen → Media Capture → Speicherziele**, wähle eine Voreinstellung aus und klicke auf **Voreinstellung anwenden**.

> [!NOTE]
> Vorlagen deaktivieren eigene Regeln und behalten ihre Einstellungen und Dateien. Aktiviere die Regeln bei Bedarf erneut.

## Eingebaute Vorlagen

| Vorlage | Standardziel | Ergebnis |
| --- | --- | --- |
| **Sammelprotokoll** | `Podcasts.md` / `Videos.md` | Ein Eintrag pro Medium in einer gemeinsamen Liste |
| **Eine Notiz pro Eintrag** | `Media/{{show}}/{{title}}.md` | Eine eigene Notiz für jede Episode oder jedes Video |
| **Protokoll und Einzelnotiz** | Beide obigen Ziele | Ein Eintrag im Sammelprotokoll plus eine Einzelnotiz |
| **Nach Sendung oder Kanal anhängen** | `Media/{{show}}.md` | Episoden gebündelt in einer Datei pro Sendung oder Kanal |

Die Auswahl im Formular gilt nur für diese Erfassung. Die Vorschau zeigt den geplanten Pfad. Verschobene Notizen können erneut verwendet werden. Bei Namenskonflikten kann die Medien-ID ergänzt werden.

## Schreibregeln anpassen

Mit **Bearbeiten** neben der Regel öffnest du Ordner-, Pfad-, Überschriften- und Vorlageneinstellungen. Mit **Einklappen** blendest du sie aus.

- **Ordner:** Leer lassen, um das Vault-Stammverzeichnis zu verwenden.
- **Vorlagendatei:** Leer lassen, um die eingebaute Vorlage der Regel zu verwenden. Dateivorlagen werden als reines Markdown gerendert — darin enthaltene Skripte werden nicht ausgeführt.
- **Fehlender Sendungsname:** Standardmäßig `Unsorted`.
- **Relative Pfade:** Alle Pfade sind relativ zum Stammverzeichnis deines Vaults.

## Wichtige Einschränkungen

- **Überschriften beim Anhängen:** Beim Anhängen an eine vorhandene Datei muss diese die konfigurierte Überschrift bereits enthalten, sofern das Überschriftenfeld nicht leer bleibt (dann wird am Dateiende angehängt).
- **Pfadänderungen:** Änderungen am Pfad einer Regel gelten nur für künftige Erfassungen; bestehende Einträge bleiben an ihrem Ort.
- **Keine doppelten Ziele:** Zwei aktivierte Regeln dürfen während eines einzelnen Erfassungsvorgangs nicht in dieselbe Datei schreiben.

## Tagesnotiz-Integration

Die Tagesnotiz-Integration ist optional und verknüpft abgeschlossene Medieneinträge mit einer vorhandenen datierten Tagesnotiz. Sie erstellt kein vollständiges Tracker- oder Tagebuch-Layout — fertige interaktive Tracker findest du im [Beispiel-Vault](Sample-vault-de.md).

---

[← Erster Eintrag](Getting-started-de.md) · [Funktionsmodule →](Modules-de.md)
