### Capture sample

> [!tip] [[Capture Sample/Workbench|Try the workbench]]
> Choose **Example day** and **Review**. The week includes 19 pages of Orbit. Go back to Journal to finish yesterday’s task. Under Works, select Signal and follow its link to Orbit. In Knowledge, search for `optics` and open the result in a split.

[[README|Languages]]

The sample vault already includes the plugins, enabled modules and paths. Installation steps below apply when copying the notes into another vault.

#### First media record

1. Click the capture icon in the sidebar, or run Media Capture: Capture media.
2. Paste a podcast episode or full YouTube/Bilibili video link and fetch its information.
3. Review the destination shown below the form and choose Save and open. No API key or Dataview is needed for media capture.

#### Try settings search

1. Search Obsidian settings for **Common presets**. Open the result to inspect the layouts without clicking **Apply preset**.
2. Search for **Cover folder**. The field is disabled when **Save local covers** is off.
3. Search for **TMDB**. If **Series tracking** is off, the result takes you to its toggle.

#### Optional two-device check

1. On the device with the most complete credentials, open **Services → Enable encrypted sync**. Set and confirm a unique passphrase of at least 12 characters.
2. Sync `.obsidian/plugins/media-capture/data.json`. Once the file arrives, open **Services → Unlock credentials** on each other device and enter the same passphrase.
3. If you use Douban or WeRead, select **Check login status** for Douban or **Verify key** for WeRead on the second device. This contacts the provider without importing collections or highlights. Success means no new QR sign-in is needed.

> [!tip]
> If you still see **Enable encrypted sync**, check that your sync tool includes the plugin settings folder. Reload the plugin after the file arrives. Avoid creating a second passphrase.

#### Examples

Interactive examples require Dataview. Install it through Settings → Community plugins → Browse, enable it, then enable JavaScript Queries in its settings. Open sample pages in Reading view. Each page names its required Capture module. Fill only the credentials for features you enable. Daily source templates use Templater instead.

| Example | Requirements | Action |
| --- | --- | --- |
| [[Capture Sample/Reading\|Reading]] | Enable Reading tracking. No credentials needed. Enter a book title and date, load its progress, enter start and current pages, then save. The same title identifies the same book; load again after changing it. | data/reading.json and the sample Daily note for the selected date. |
| [[Capture Sample/Series\|Series]] | Enable Series tracking and enter the TMDB API Read Access Token in Services. Search a series, choose a season, check episodes, refresh, mark finished or unlink. | data/series.json. Reopening the page reloads linked seasons and progress. |
| [[Capture Sample/Courses\|Courses]] | Enable Series tracking. Paste a Bilibili multi-part/collection or YouTube playlist URL (YouTube API key optional for playlists over 100 items) to fetch episodes, track progress or mark finished. | data/courses.json and today’s sample Daily note. |
| [[Capture Sample/Places\|Places]] | Enable Place tracking and enter an Amap Web Service Key. Search a keyword with an optional city, reuse saved places, reorder/remove today’s visits, and preview today’s map when Maps is enabled. | Place notes under places, a places property in today’s sample Daily note, and Places.base for Maps. |
| [[Capture Sample/Study\|Study]] | Enable Study sync and enter a Maimemo Token. Finish syncing in Maimemo, then press the button. Shows recent synced days below. | Today’s sample Daily note: new_words, review_words and studied properties. |
| [[Capture Sample/Exercise\|Exercise]] | Enable Exercise tracking. No credentials needed. Record daily weight in kg for the trend chart, or select muscle groups for a workout video and save. | weight property in daily notes and data/exercise.json with the bundled male/female, front/back body map. |
| [[Capture Sample/Douban\|Douban]] | Enable Douban sync. In Media Capture → Services, select **Scan QR to sign in** with the Douban app. Paste an item link to add a book, film, series, album, game, play or article. | The marked region below. Covers are saved under image. Personal notes outside the markers are preserved. |
| [[Capture Sample/Music\|Music]] | Enable Music playback. In Media Capture → Services, select **Scan QR to sign in** with the NetEase Cloud Music app. Paste a track link or `163cn.tv` short link to fetch track metadata and play audio streams. | Cover saved under image; temporary streams are fetched on demand. |

- [[Capture Sample/Tasks|Task logging]]
- [[Capture Sample/Daily-sources|Daily sources]]

Tracker data is saved under Capture Sample/data, sample Daily notes under Capture Sample/daily, places under Capture Sample/places and covers under Capture Sample/image. Media and task logging keep your existing plugin and Daily notes settings. Example dates use Asia/Shanghai. Titles and weather returned by services remain in their source language.

Series also creates today’s sample Daily note under Capture Sample/daily as its dated target; reopen the Series page to check the interactive episode list.
