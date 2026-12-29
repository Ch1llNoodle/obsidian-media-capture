### Media Capture

> **English** · [简体中文](README.zh-CN.md) · [Français](README.fr.md) · [日本語](README.ja.md) · [Deutsch](README.de.md)  
> [User Guide (Wiki)](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki) · [Sample Vault](sample/README.md) · [Releases](https://github.com/Ch1llNoodle/obsidian-media-capture/releases)

Media Capture is an Obsidian plugin that saves podcasts (**Xiaoyuzhou**, **Apple Podcasts**, **Douban**) and videos (**YouTube**, **Bilibili**) as local Markdown notes, with optional modules for Douban collection sync, WeRead highlights, reading, TV series, courses, completed task logging, places, study, exercise, and Daily note sources.

Core podcast and video capture works without an account, API key, Dataview, or Templater. Optional modules stay off until enabled.

#### Features

##### Built-in (no companion pages required)

- **Podcast & video capture:** Fetches titles, show/channel metadata, and validated local covers from Xiaoyuzhou, Apple Podcasts, Douban, YouTube, and Bilibili. Supports shared logs (`Podcasts.md` / `Videos.md`), individual notes, or one file per show/channel, customizable write rules and Markdown templates, work associations, optional Daily note links, cross-platform podcast episode deduplication, **Repair missing covers**, and **Apply note template** (with preview and `.media-capture-backup` copies). In-vault playback requires a compatible player configured separately.
- **Task completion log:** Records completed Markdown tasks with their source link and timestamp into today’s note using core **Daily notes** settings. Unchecking keeps the entry; completing again updates its timestamp. Enable **Skip tasks in today’s daily note** to leave tasks in today’s note untouched. For Tasks and Dataview queries, logging requires a unique match between the displayed text and an open task. If two tasks look alike, check the task in its source note.

##### Optional modules

Enable or disable individual modules under **Settings → Media Capture → Features**. Disabling a module keeps its settings and existing records.

| Module | What it does | Platforms & services | Credentials |
| --- | --- | --- | --- |
| **Douban sync** | Batch-syncs `In Progress`, `Finished`, and `Wishlist` collections; searches or imports single items by link with local covers | Books, Movies, TV Series, Music, Games, Theater, Douban Notes | Douban cookie (QR sign-in in **Services**) |
| **Music playback** | Resolves NetEase Cloud Music track links (including `163cn.tv` short links), caches local album covers, and fetches on-demand playable audio streams allowed by your signed-in account | NetEase Cloud Music | NetEase cookie (QR sign-in in **Services**) |
| **Reading tracking** | Stores daily reading page ranges independently; fetches WeRead notebooks, authors, and chapter-ordered highlights and thoughts | Local reading pages, optional WeRead | None for page logs; optional WeRead API key (QR sign-in) |
| **Series & course tracking** | Tracks TV episodes cumulatively (checking an episode fills earlier ones in the season) and fetches multi-part video courses and playlists | TMDB (TV), Bilibili multi-P/collections, YouTube playlists | TMDB Read Access Token; YouTube API key optional; Bilibili needs no key |
| **Daily note sources** | Fills location, weather, moon phase, greeting, and poetry in newly created Daily notes with fallback on failure; never edits past notes | `wttr.in` (moon), weather/location APIs, DeepSeek, poetry | Moon phase needs no key; other sources use their own keys |
| **Place tracking** | Searches POIs and normalizes coordinates for travel and place logs | Amap Web Service | Amap Web Service Key |
| **Study sync** | Syncs today’s vocabulary study record into a companion page | Maimemo | Maimemo Open API Token |
| **Exercise tracking** | Logs workouts by video ID and target muscle groups | Local exercise page & body maps | None |

When reading or Douban sync is enabled, **Book information** adds optional edition suffix cleanup (removes packaging/edition brackets while keeping subtitles and volume numbers) and optional author/translator credits (WeRead provides authors; vault scripts can query Douban details to fill missing authors and translators).

##### Companion pages & sample vault

[sample.zip](https://github.com/Ch1llNoodle/obsidian-media-capture/releases) · [Workbench](sample/Capture%20Sample/Workbench.md) · [Guide](sample/README.md)

Open the extracted `sample` folder as a vault in Obsidian 1.13.1 or later. Keep the hidden `.obsidian` folder. Allow community plugins only if you trust the included plugins and scripts. Select **Example day → Review** and choose the pages metric. The weekly total is 19. Try journaling, tasks and tracking offline.

The archive includes Media Capture, Dataview with JavaScript queries enabled, Templater, Maps and configured Daily notes. Use your own credentials for online services. The source directory excludes plugin builds. Run `npm ci` and `npm run sample` from the repository root to create `release/sample.zip`.

Configure [service credentials](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Service-connections) under **Services** (API keys and tokens are entered manually; Douban, NetEase Cloud Music, and optional WeRead support QR sign-in directly in **Services**). See [Feature modules](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Modules) for module entry points and script APIs.

#### Installation

Media Capture requires **Obsidian 1.13.0** or later.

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

Configure [saving layouts](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Save-layouts) under **Save destinations**. Select the help icon beside the settings title anytime to open the in-app guide. Search Obsidian settings for **Cover folder**, **Credential sync**, or **Common presets** to jump to the corresponding setting; if series tracking is off, searching for **TMDB** opens its feature toggle.

#### Sync credentials across devices

New credentials stay on the current device by default. Use the same plugin version on all devices when enabling sync:

1. On the device with the most complete credentials, open **Services → Enable encrypted sync**. Set and confirm a unique passphrase of at least 12 characters.
2. Sync `.obsidian/plugins/media-capture/data.json`. Once the file arrives, open **Services → Unlock credentials** on each other device and enter the same passphrase.

After sync succeeds, separate local credentials are cleared. Back up any credentials unique to that device before unlocking. Sync includes disabled services as well as updates and removals. If encrypted settings go missing, restore `data.json` from a synced device. Plaintext credentials in old settings are rejected.

Credentials are encrypted with AES-256-GCM. Local secret storage remembers the unlock key, and the passphrase is never written to synced files. Keep the passphrase separately.

#### Data & network

- **Local files & vault scope:** The plugin reads and writes only inside the current Obsidian vault and never accesses files outside the vault. `data.json` stores settings; `records.json` stores captured metadata and output indexes; API keys and tokens stay in Obsidian’s local secret storage by default (or AES-256-GCM encrypted in `data.json` when encrypted sync is enabled). Keep both files when syncing devices, and remove credentials before sharing configuration. Sample tracking data stays inside `Capture Sample`.
- **Vault scanning & bulk edits:** On a missing index, individual note capture checks the Markdown metadata cache for existing notes. Daily links only search the configured folder. When optional **Task logging** is enabled, the plugin reads vault Markdown files via Obsidian’s cache to build a baseline of existing tasks. **Apply note template** scans matching captured notes before rewriting them; it previews changes first and saves a `.media-capture-backup` copy alongside rewritten files, and you should still back up your vault before bulk template updates.
- **Accounts & network requests:** Core media capture is free and requires no account or API key. Capture and cover repair contact media platforms, public directories, and image services. Optional search, sync, playback, and Daily sources use your own third-party accounts or API keys and contact only their respective providers. DeepSeek receives the template’s prompt; Douban collection requests use a login cookie; NetEase Cloud Music track/stream requests use your signed-in session; optional WeRead highlight sync uses its API key. **The plugin contains no telemetry.** See the [User Guide](https://github.com/Ch1llNoodle/obsidian-media-capture/wiki) for provider details and troubleshooting.
- **Languages & platforms:** The UI follows Obsidian’s language (Simplified Chinese, English, French, Japanese, and German — `zh`, `en`, `fr`, `ja`, `de`) and runs on desktop and mobile. Tests using Chromium and WebKit on Windows with a simulated Obsidian host covered capture and QR forms at widths from 320 to 1280 pixels and unlocking credentials across engines. Sign-in, file sync, and playback still need device testing on Android, iOS, and macOS.

#### Development

```sh
npm ci
npm run check
```

Build output is written to `release/media-capture/`. For local deployment, copy `.deploy.example.json` to `.deploy.local.json`, set `vaultPath` to your vault’s absolute path, and run `npm run deploy`. Deployment updates runtime files while preserving settings and records. Keep the source repository separate from the installed plugin directory.

#### License

[GNU General Public License v3.0 (`GPL-3.0-only`)](LICENSE). The sample body maps’ source and MIT license are documented in [assets](sample/Capture%20Sample/assets/SOURCE.md).
