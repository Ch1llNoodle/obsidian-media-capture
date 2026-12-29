> **English** · [简体中文](Modules-zh-CN.md) · [Français](Modules-fr.md) · [日本語](Modules-ja.md) · [Deutsch](Modules-de.md)

Enable only the modules you need under **Settings → Media Capture → Features**. The in-app help guide explains preparation, actions, and expected results for each feature, while settings stay focused on switches and configuration.

Enable reading or Douban sync to show **Book information**. Edition cleanup and credits are optional. Cleanup keeps subtitles and individual volume numbers. WeRead provides authors. Vault scripts can request Douban details to fill missing authors and translators.

> [!NOTE]
> Disabling a module preserves its settings and existing records while blocking new recording operations.

## Modules overview

| Module | Entry point | Requirements |
| --- | --- | --- |
| **Media capture** | Ribbon icon or **Capture media** command | Share link (no service key) |
| **Task completion log** | Complete an ordinary Markdown task | Core **Daily notes** + configured log heading |
| **Series tracking** | Companion series or course page | TMDB API Read Access Token (TV shows); optional YouTube API Key (playlists; Bilibili needs no key) |
| **Reading tracking** | Companion reading page | Book title & page range (no key needed); optional WeRead API key (`wereadApiKey`, supports QR sign-in) for syncing book highlights |
| **Place tracking** | Companion places page | Amap Web Service Key |
| **Study sync** | Companion study sync button | Maimemo Open API Token |
| **Exercise tracking** | Companion exercise page | Video ID & muscle choices (no service key) |
| **Douban sync** | Books, series, films, music, games, and theater support collection sync. Paste an item link to add a book, film, series, album, game, play or article. | `doubanCookie` |
| **Music playback** | Companion music card page | `neteaseCookie` (NetEase Cloud Music QR sign-in) |
| **Daily note sources** | New note created from a compatible template | Enabled sources + their required credentials |

## Companion pages

Media Capture provides the recording operations; your vault provides the interactive pages and visual layout.

> [!IMPORTANT]
> Turning on a module or entering a token does **not** automatically generate a bookshelf, map, or Daily template. Copy the ready-made examples from the [Sample vault](Sample-vault.md) to try any module without writing scripts.

### Module-specific behavior

- **Series tracking:** Checking an episode marks progress cumulatively up to that episode; unchecking affects only that single episode.
- **Reading tracking:** Stores each day’s page range independently.
- **Study sync:** Always targets the current day according to the page’s timezone (`Asia/Shanghai` in the sample vault).

## Daily note sources

Location, weather, moon phase, greeting, and poetry can be enabled independently and all default to **Off**:

- **No key needed for moon phase:** Uses `wttr.in` without credentials.
- **Graceful fallback:** A disabled or failed source returns empty content so your template can fall back to its default value.
- **Non-destructive:** Enabling a source never rewrites existing Daily notes.

### Douban API

Keyword search returns a list of `{ title, url }` results. If Douban blocks search, paste a direct item link. Pass `imageFolder` to download a validated cover into the vault. The item result contains `id`, `kind`, `title`, `url`, `cover` and `date`.

```js
const { services } = plugin.records;
const results = await services.searchDouban(keyword);
const item = await services.fetchDoubanItem(url, { imageFolder });
```

### WeRead API

Requires **Reading tracking** and an optional WeRead API key (`wrk-...`, obtained via **Scan QR** in **Services** or pasted manually). Returns normalized notebooks (`bookId`, `title`, `author`, `cover`, `noteCount`, `reviewCount`, `sort`, `bookType`) and sorted highlights (`id`, `text`, `thought`, `chapterTitle`, `range`, `date`).

```js
const { services } = plugin.records;
const books = await services.fetchWereadNotebooks();
const { highlights } = await services.fetchWereadHighlights(books[0].bookId);
```

### NetEase Cloud Music API

Requires **Music playback** and QR sign-in (`neteaseCookie`) in **Services**. Supports song IDs, web/mobile URLs, share text, and `163cn.tv` short links. Pass `imageFolder` to cache validated `*.music.126.net` covers locally. Fetch playback URLs on demand (CDN stream links expire and should not be persisted).

```js
const { services } = plugin.records;
const song = await services.fetchNeteaseSong(url, { imageFolder });
const stream = await services.fetchNeteaseSongUrl(song.id, { level: 'exhigh' });
```

---

[← Saving layouts](Save-layouts.md) · [Service credentials →](Service-connections.md)
