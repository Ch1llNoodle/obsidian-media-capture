### Douban

[[Capture Sample/Start|Choose language]]

#### Preparation

Enable Douban sync. In Media Capture → Services, paste your Douban cookie (including `dbcl2`) and select **Check login status**. Choose Books, Series, Movies or Music to sync collections in newest-first order. Syncing finished Series also completes active episode progress when Series tracking is enabled. Large collections may take time. Paste an item link to add a book, film, series, album, game, play or article.

Output: The marked region below. Covers are saved under image. Personal notes outside the markers are preserved.

Paths above are relative to Capture Sample.

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "douban", lang: "en", path: dv.current().file.path });
```

<!-- douban:start -->

<!-- douban:end -->

#### Individual items

<!-- douban:items -->

<!-- douban:/items -->

### Notes

[[Capture Sample/Start|Back to sample guide]]
