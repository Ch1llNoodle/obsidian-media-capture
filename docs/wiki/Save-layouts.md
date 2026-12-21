> **English** · [简体中文](Save-layouts-zh-CN.md) · [Français](Save-layouts-fr.md) · [日本語](Save-layouts-ja.md) · [Deutsch](Save-layouts-de.md)

Open **Settings → Media Capture → Save destinations**, choose a preset, and select **Apply preset**.

> [!NOTE]
> Applying a preset disables custom rules and retains their settings and files. Enable those rules again to resume custom output.

## Built-in presets

| Preset | Default destination | Output |
| --- | --- | --- |
| **Concentrated log** | `Podcasts.md` / `Videos.md` | One entry per item in a shared list |
| **One note per item** | `Media/{{show}}/{{title}}.md` | An individual note for each episode or video |
| **Log and individual note** | Both destinations above | A shared log entry plus an individual note |
| **Append by show or channel** | `Media/{{show}}.md` | Episodes grouped inside one file per show or channel |

Changing the preset in the capture form affects only this save. The preview estimates the path for a new record. A repeat capture can reuse a moved note. A filename collision can add the media ID to the new name.

## Customizing write rules

Choose **Edit** next to a rule to expand its folder, path, heading and template settings in place. Choose **Collapse** to hide them.

- **Folder:** Leave blank to target the vault root.
- **Template file:** Leave blank to use the rule’s built-in template. File templates are rendered as plain Markdown — scripts inside them are not executed.
- **Missing show name:** Defaults to `Unsorted`.
- **Relative paths:** All paths are relative to your vault root.

## Important constraints

- **Append headings:** When appending to an existing file, that file must already contain the configured heading unless the heading field is left blank (which appends to the end of the file).
- **Path changes:** Updating a rule’s path affects future captures only; existing records stay where they are.
- **No duplicate targets:** Two enabled rules cannot write to the same file during a single capture operation.

## Daily note integration

Daily integration is optional and links completed media items to an existing dated Daily note. It does not build a full tracker or diary layout — for ready-made interactive trackers, see [Sample vault](Sample-vault.md).

---

[← First record](Getting-started.md) · [Feature modules →](Modules.md)
