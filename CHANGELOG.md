# Changelog

All notable changes to Media Capture are documented in this file.

## [1.2.1] - 2026-12-29

### Added
- Five-language interactive **Music** sample pages (`Music.md`, `zh-CN/音乐播放.md`, `fr/Musique.md`, `ja/音楽再生.md`, `de/Musik.md`) and theme-inheriting player demo (`scripts/music/`) included in `sample.zip`, with iOS WKWebView synchronous audio gesture unlock and mobile touch slider support.
- Updated all five README files and Wiki module/service guides for the optional **Music playback** module and NetEase Cloud Music QR sign-in.

### Fixed
- Added `orpheus://song/<id>` fallback parsing when resolving mobile NetEase short links (`163cn.tv`), and added button wrapping gap in **Services** on narrow Android and iOS viewports.

## [1.2.0] - 2026-12-29

### Added
- Optional **Music playback** (`music`) module with NetEase Cloud Music QR sign-in (`neteaseCookie`), account/VIP status validation, and encrypted credential sync support across desktop and mobile.
- Public `records.services` methods for NetEase Cloud Music (`hasNeteaseLogin`, `validateNeteaseLogin`, `fetchNeteaseSong`, and `fetchNeteaseSongUrl`) supporting track IDs, web/mobile URLs, share text, and `163cn.tv` short links, with local `*.music.126.net` cover caching and on-demand audio stream fetching with automatic quality fallback.
- Complete five-language localization (`zh`, `en`, `fr`, `ja`, `de`) and unit tests for NetEase `weapi` encryption, QR login modal, and track/stream clients.

### Fixed
- Aligned QR-only service action buttons (`Douban` and `NetEase Cloud Music`) onto a single horizontal row on desktop settings screens.

## [1.1.3] - 2026-12-26

### Added
- Optional **Skip tasks in today's daily note** (`skipTodayTaskLog`) setting for task completion logging, so tasks completed inside today's Daily note are not duplicated while completions in earlier daily notes and other files continue to be logged.
- Automatic Douban session cookie refresh (`mergeDoubanCookies`) across login validation, single-item imports, and collection sync: persists updated `dbcl2`, `ck`, and `bid` cookies returned via `Set-Cookie` / `x-douban-newbid` while ignoring unrelated tracking cookies, rejecting destructive or cross-account `dbcl2` updates, and guarding against concurrent login/logout races.

### Fixed
- Logged cross-file task completions checked inside Tasks query blocks, embeds, and unfocused panes, scoping clicks per task and batching daily note lookups.
- Unified the desktop Chrome `User-Agent` across Douban QR login, login validation, item fetching, and collection sync, and forwarded the QR session's `bid` cookie during login status polling.
- Prevented text overflow in sample Workbench summary fact cells.

## [1.1.2] - 2026-12-22

### Added
- Ready-to-open offline `sample.zip` release asset (for Obsidian `1.13.1+`, bundling SHA-256-pinned Dataview, Templater, and Maps alongside Media Capture) with five-language Workbench pages (`zh-CN`, `en`, `fr`, `ja`, `de`) and offline demo data.
- Safe **Keep only this language** cleanup option in the sample Workbench that verifies SHA-256 digests against packaged pages (`scripts/pages.json`), skips modified user files, and moves only unmodified example pages to local vault trash.
- Unified request wrapper (`src/request.ts`) with a 15-second timeout and pre/post active module checks, plus shared `pageGuard` pagination validation (`src/pagination.ts`).

### Changed
- Consolidated sample Douban collection storage into shared `Capture Sample/data/Collection.md`, unified Daily/Templater templates into shared `Capture Sample/templates/`, and modularized sample tracker views into per-module scripts.
- Moved bundled `qrcode-generator` into `dependencies`, upgraded `fflate` and `eslint-plugin-obsidianmd` with lockfile overrides to resolve all 19 `npm audit` advisories, and enforced runtime and high-severity audits in CI and releases.
- Split the GitHub release workflow into a read-only `build` job and a least-privilege `release` job with all Actions pinned to immutable commit SHAs, made `styles.css` consistently required, and removed the deprecated `saveSettings()` wrapper.

### Fixed
- Stopped in-flight paginated service requests (YouTube playlists, WeRead notebooks/reviews, and Douban requests) immediately when a module is disabled or the plugin unloads.
- Rejected stalled, duplicate, or truncated pagination in YouTube playlists and WeRead sync instead of returning duplicated or incomplete results.
- Hardened cover image caching with concurrency limits, request and decode timeouts, and maximum image dimension/megapixel bounds before writing to the vault.

## [1.1.1] - 2026-12-21

### Added
- Optional **Include book author and translator** (`includeBookCredits`, off by default) toggle under **Book information** across all five locales (`zh`, `en`, `fr`, `ja`, `de`), along with the public `records.bookCreditsEnabled()` helper.
- Exact multi-author and translator extraction (`author` and `translator`) from Douban book detail pages (`fetchDoubanItem`), gated behind `includeBookCredits` alongside WeRead notebook authors.
- Native frontmatter parsing exposed through the public `records` API for vault companion scripts.

### Changed
- Grouped book edition cleanup and credit options under **Book information** in settings and simplified write-rule editing.
- Rewrote all five README files (`en`, `zh-CN`, `fr`, `ja`, `de`) to clearly separate built-in features from optional tracking and sync modules, their supported services, and credential requirements.

### Fixed
- Preserved volume labels and subtitles when stripping book edition suffixes, and safeguarded book identity metadata during Douban and WeRead sync.

## [1.1.0] - 2026-12-21

### Added
- Optional **Strip book edition suffixes** (`stripBookEditionSuffix`, off by default) toggle under **Reading tracking** / **Douban sync** settings to remove trailing edition or volume brackets (such as `（全三册）`, `（精装版）`, `(Illustrated Edition)`) when syncing WeRead and Douban books while preserving genuine subtitles.
- Public `records.cleanBookTitle(title)` helper honoring the `stripBookEditionSuffix` preference.
- Book `author` extraction for Douban single-item imports (`fetchDoubanItem` via JSON-LD and `#info`) and Douban book collection sync (`collectDouban`), matching the `author` field already returned by WeRead notebooks.

## [1.0.3] - 2026-12-21

### Changed
- Flattened the **Settings → Media Capture** layout so save destinations, presets, playback options, and maintenance actions are directly accessible without extra subpages.
- Updated the plugin description and five-language README, Wiki, and Sample Vault introductions to cover both core media capture and optional tracking modules.
- Narrowed Daily note lookup during media capture to the configured Daily folder instead of scanning the entire vault.
- Tightened credential management with a dedicated `CredentialStore`: plaintext `credentials` fields in `data.json` are rejected, local standalone credentials are cleared after encrypted sync succeeds, and `getCredential()` is kept internal to the plugin.
- Consolidated vault path validation, Markdown/wikilink escaping (`records.markdownText`), and media ID validation into dedicated modules (`vault-path.ts`, `markdown.ts`, `media-id.ts`).

### Fixed
- Persisted `records.json` metadata/indexes before writing catalog backlinks and Daily note links, preserving unreadable historical metadata entries instead of dropping them.

## [1.0.2] - 2026-12-21

### Changed
- Relicensed the plugin from `0-BSD` to **GNU General Public License v3.0 (`GPL-3.0-only`)** and updated all five-language README files accordingly.

## [1.0.1] - 2026-12-21

### Fixed
- Replaced `js-yaml` dev dependency with `yaml` in test suites.
- Switched CodeMirror widget DOM creation in `recommendation-editor.ts` to Obsidian’s `createEl` helper.
- Added a strongly typed wrapper around `moment` in task logging to eliminate unsafe `any` diagnostics across review environments.

## [1.0.0] - 2026-12-21

### Added
- First formal release for the Obsidian Community Plugins catalog (requires Obsidian `1.13.0` or later).
- Native Obsidian settings search support via `getSettingDefinitions()`.
- Encrypted cross-device credential sync (`AES-256-GCM`) with local secret storage.
- Optional tracking and sync modules for Douban collections (books, movies, TV, music, games, theater), WeRead highlights (with QR key sign-in), TMDB series, Bilibili/YouTube course playlists, Amap places, Maimemo study, exercise tracking, completed task logging, and Daily sources.
- Five-language UI, Wiki, and Capture Sample vault (`en`, `zh-CN`, `fr`, `ja`, `de`).
- Automated release workflow with version consistency verification and GitHub Artifact Attestation.
