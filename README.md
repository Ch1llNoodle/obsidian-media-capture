### Media Capture

> **English** · [简体中文](README.zh-CN.md) · [Français](README.fr.md) · [日本語](README.ja.md) · [Deutsch](README.de.md)  
> [User Guide (Wiki)](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki) · [Sample Vault](sample/README.md) · [Releases](https://github.com/Ch1llNoodle/obsidian-media-capture/releases)

Capture podcasts (**Douban**, **Xiaoyuzhou**, **Apple Podcasts**) and videos (**YouTube**, **Bilibili**) as Markdown notes in Obsidian, with optional tracking for reading, series, courses, places, study, completed tasks, and Daily notes. Choose between a shared log, individual notes, or a file per show/channel; podcasts default to `Podcasts.md` and videos to `Videos.md`.

#### Installation

Media Capture 1.0.0 requires **Obsidian 1.13.0** or later.

- **Community plugins (recommended):** Open **Settings → Community plugins → Browse**, search for **Media Capture**, select **Install**, then **Enable**.
- **Manual:** Download `main.js`, `manifest.json`, and `styles.css` from [Releases](https://github.com/Ch1llNoodle/obsidian-media-capture/releases), place them in `<Vault>/.obsidian/plugins/media-capture/`, then enable the plugin in **Settings → Community plugins**.

> [!IMPORTANT]
> When updating manually, replace only those three files and reload the plugin. Keep `data.json` and `records.json`.

#### First use

1. Select the ribbon capture icon or run **Media Capture: Capture media**.
2. Paste a podcast episode or full video link and fetch its metadata.
3. Review the title, status, date, and destination preview, then select **Save and open**.

> [!TIP]
> Core media capture needs **no service credentials**. Use an episode link for Apple Podcasts (with the `i` parameter) and expand Bilibili short links first. Enter a title manually if fetching fails; a missing cover does not prevent saving.

Configure [saving layouts](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Save-layouts) under **Save destinations**. Select the help icon beside the settings title anytime to open the in-app guide.

Search Obsidian settings for **Cover folder**, **Credential sync** or **Common presets** to find the corresponding setting. If series tracking is off, searching for TMDB takes you to its feature toggle.

#### Features & sample vault

| Area | Overview |
| --- | --- |
| **Media records** | Custom write rules and Markdown templates, local covers, work associations, and optional Daily note links. In-vault playback requires a compatible player configured separately. |
| **Task logging** | Writes completed Markdown tasks and source links to today’s note using core **Daily notes** settings. Unchecking keeps the log; completing again updates its timestamp. |
| **Tracking & sync** | Optional modules for series, reading, places, study, exercise, Douban collections, and Daily sources. See [Feature modules](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Modules) for entry points and dependencies. |

Enable reading or Douban sync to show **Book information**. Edition cleanup and credits are optional. Cleanup keeps subtitles and individual volume numbers. WeRead provides authors. Vault scripts can request Douban details to fill missing authors and translators.

To try interactive trackers without writing code, copy the whole [Capture Sample](sample/README.md) folder to your vault root and open `Start.md` to choose a language (includes `ja/はじめに.md` and `de/Starten.md` alongside English, Simplified Chinese, and French):

- Interactive trackers require **Dataview** with **Enable JavaScript Queries** enabled.
- Daily source templates require **Templater**; task logging uses core **Daily notes**.
- Exercise includes body maps — keep all scripts and assets with the folder.

Enter [service credentials](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Service-connections) for enabled features under **Services** (API keys and tokens are entered manually; Douban and optional WeRead support QR sign-in directly in **Services**).

#### Sync credentials across devices

Encrypted sync is available from 0.25.0. Use the same plugin version on all devices. New credentials stay on this device by default.

1. On the device with the most complete credentials, open **Services → Enable encrypted sync**. Set and confirm a unique passphrase of at least 12 characters.
2. Sync `.obsidian/plugins/media-capture/data.json`. Once the file arrives, open **Services → Unlock credentials** on each other device and enter the same passphrase.

After sync succeeds, separate local credentials are cleared. Back up any credentials unique to this device before unlocking. Sync includes disabled services. If the encrypted settings go missing, restore `data.json` from a synced device. Plaintext credentials in old settings are rejected.

The plugin encrypts credentials with AES-256-GCM. Local secret storage remembers the unlock key. The passphrase stays out of synced files. Changes and removals sync too. Keep the passphrase separately.

#### Data & network

- **Local files & vault scope:** The plugin reads and writes only inside the current Obsidian vault and never accesses files outside the vault. `data.json` stores settings; `records.json` stores captured metadata and output indexes; API keys and tokens stay in Obsidian’s local secret storage by default (or AES-256-GCM encrypted in `data.json` if encrypted sync is enabled). Keep both files when syncing devices, and remove credentials before sharing configuration. Sample tracking data stays inside `Capture Sample`.
- **Vault scanning & bulk edits:** On a missing index, individual note capture checks the Markdown metadata cache for existing notes. Daily links only search the configured folder. When optional **Task logging** is enabled, the plugin reads vault Markdown files via Obsidian’s cache to build a baseline of existing tasks. **Apply note template** scans matching captured notes before rewriting them; it previews changes first and saves a `.media-capture-backup` copy alongside rewritten files, and you should still back up your vault before bulk template updates.
- **Accounts & network requests:** Core media capture is free and requires no account or API key. Capture and cover repair contact media platforms, public directories, and image services. Optional search, sync, and Daily sources use your own third-party accounts or API keys and contact only their respective providers. DeepSeek receives the template’s prompt; Douban collection requests use a login cookie; optional WeRead highlight sync uses its API key. **The plugin contains no telemetry.** See the [User Guide](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki) for provider details and troubleshooting.
- **Languages & platforms:** The UI follows Obsidian’s language (Simplified Chinese, English, French, Japanese, and German — `zh`, `en`, `fr`, `ja`, `de`). The plugin runs on desktop and mobile. Tests using Chromium and WebKit on Windows with a simulated Obsidian host covered capture and QR forms at widths from 320 to 1280 pixels and unlocking credentials across engines. Sign-in, file sync and playback still need device testing on Android, iOS and macOS.

#### Development

```sh
npm ci
npm run check
```

Build output is written to `release/media-capture/`. For local deployment, copy `.deploy.example.json` to `.deploy.local.json`, set `vaultPath` to your vault’s absolute path, and run `npm run deploy`. Deployment updates runtime files while preserving settings and records. Keep the source repository separate from the installed plugin directory.

#### License

[GNU General Public License v3.0 (`GPL-3.0-only`)](LICENSE). The sample body maps’ source and MIT license are documented in [assets](sample/Capture%20Sample/assets/SOURCE.md).
