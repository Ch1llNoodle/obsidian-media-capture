### Reading

[[Capture Sample/Start|Choose language]]

#### Preparation

Enable Reading tracking. No credentials needed for daily page logging. Enter a book title and date, load its progress, enter start and current pages, then save. The same title identifies the same book; load again after changing it. To also sync WeRead highlights, configure the optional WeRead API key under Services (supports QR sign-in).

Try pages 20 to 36 and reload the next day. The starting page should be 36. Progress lives in data/reading.json. Saving creates a missing sample Daily note without writing page numbers into its body.

**Sync WeRead highlights** scans eligible books across your account regardless of the title field above. The reading folder holds one file per book. IDs distinguish duplicate titles. Changed thoughts are appended as revisions so older annotations remain intact.

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "reading", lang: "en" });
```

[[Capture Sample/Start|Back to sample guide]]
