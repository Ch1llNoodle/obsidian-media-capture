### Exercise

[[Capture Sample/Start|Choose language]]

#### Preparation

Enable Exercise tracking. No credentials needed. Record daily weight in kg at the top to draw the trend chart, or enter a video link or stable name, load saved choices, select muscle groups, then save.

Output: `weight` frontmatter property in `daily/YYYY-MM-DD.md` and `data/exercise.json`. Muscle identifiers are stable across languages; the bundled body map supports male/female and front/back views, and shares selections with the checkboxes.

Paths above are relative to Capture Sample.

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "exercise", lang: "en" });
```

[[Capture Sample/Start|Back to sample guide]]
