### Reading

[[Capture Sample/Start|Choose language]]

#### Preparation

Enable Reading tracking. No credentials needed for daily page logging. Enter a book title and date, load its progress, enter start and current pages, then save. The same title identifies the same book; load again after changing it. To also sync WeRead highlights, configure the optional WeRead API key under Services (supports QR sign-in).

Output: data/reading.json, the sample Daily note for the selected date, and reading/<Book>.md for WeRead highlights.

Paths above are relative to Capture Sample.

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "reading", lang: "en" });
```

[[Capture Sample/Start|Back to sample guide]]
