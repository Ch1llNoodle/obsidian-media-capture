# Changelog

All notable changes to Media Capture are documented in this file.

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
