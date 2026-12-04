### Courses

[[Capture Sample/Start|Choose language]]

#### Preparation

Enable Series tracking. Bilibili multi-part videos and collections require no credentials; YouTube playlists work without an API key by default, or enter an optional YouTube Data API v3 key in Service connections for playlists with more than 100 items.

Output: `data/courses.json` and today’s sample Daily note under `daily`. Checking an episode includes earlier unwatched episodes; unchecking affects only that episode. Use Refresh episodes to pull new videos or Unlink to remove a course from the active list.

Paths above are relative to Capture Sample.

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "courses", lang: "en" });
```

[[Capture Sample/Start|Back to sample guide]]
