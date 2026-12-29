> **English** · [简体中文](Service-connections-zh-CN.md) · [Français](Service-connections-fr.md) · [日本語](Service-connections-ja.md) · [Deutsch](Service-connections-de.md)

After enabling a module or selecting a Daily source, open **Settings → Media Capture → Services**. Only the credentials required by your active features are shown (Amap is shared by place search and weather).

> [!NOTE]
> Input fields are masked by default; select the eye icon to reveal a value temporarily. A filled field indicates a saved value — it does **not** automatically verify connectivity.

## Credentials reference

| Feature | Provider | Value to enter |
| --- | --- | --- |
| **Series metadata** | TMDB | `API Read Access Token` (not a v3 API key) |
| **Course / video playlists** | YouTube | Data API v3 Key (optional; leave blank for keyless parsing; Bilibili needs no key) |
| **Book highlights** | WeRead | Optional API key (`wrk-...`, under **Reading tracking**): select **Scan QR** in Services to fetch via WeChat QR sign-in (only the API key is saved; temporary login cookies are discarded) or paste manually. |
| **Study sync** | Maimemo | Open API Token |
| **Place search & weather** | Amap | Web Service Key |
| **Location** | Tencent Maps | Location-service Key |
| **Greeting** | DeepSeek | API Key |
| **Poetry** | Jinrishici | User Token |
| **Moon phase** | `wttr.in` | None required |
| Douban | Douban | Enable Douban sync. In Media Capture → Services, select **Scan QR to sign in** and scan the QR code with the Douban app (verified automatically before saving). |
| **Music playback** | NetEase Cloud Music | Enable Music playback. In Media Capture → Services, select **Scan QR to sign in** with the NetEase Cloud Music app (on single-device iOS/Android, sign in on desktop and sync via **Enable encrypted sync**). |

### Features that need no service keys

- **Media capture**, **Exercise tracking**, **Task completion log**, and page logging in **Reading tracking** do not require any keys here.

## Security & storage

> [!WARNING]
> Create credentials in each provider’s own developer/API portal and paste them **only** into Media Capture settings. Never place keys in sample pages, Markdown notes, or public repositories.

- Disabling a feature hides its credential fields without deleting your saved values.

### Sync credentials across devices

Encrypted sync is available from 0.25.0. Use the same plugin version on all devices. New credentials stay on this device by default.

1. On the device with the most complete credentials, open **Services → Enable encrypted sync**. Set and confirm a unique passphrase of at least 12 characters.
2. Sync `.obsidian/plugins/media-capture/data.json`. Once the file arrives, open **Services → Unlock credentials** on each other device and enter the same passphrase.

The plugin encrypts credentials with AES-256-GCM. Local secret storage remembers the unlock key. The passphrase stays out of synced files. Changes and removals sync too. Keep the passphrase separately. If the device cannot remember the key, unlock again after restarting the plugin.

After sync succeeds, separate local credentials are cleared. Back up any credentials unique to this device before unlocking. Sync includes disabled services. If the encrypted settings go missing, restore `data.json` from a synced device. Plaintext credentials in old settings are rejected.

If you use Douban, NetEase Cloud Music, or WeRead, select **Check login status** (or **Verify key** for WeRead) on the second device. This contacts the provider without importing collections or highlights. Success means no new QR sign-in is needed.

## Network requests & privacy

Capture, search, sync, QR login, verification and Daily templates can contact providers. Optional startup repair can fetch covers when opening a vault. If a Douban cover download fails, viewing its remote image may make a network request.

- **DeepSeek** receives the prompt defined by your template.
- **Tencent IP location**, **Amap weather**, and **`wttr.in`** receive the corresponding location query.
- Titles, weather descriptions, and backend errors returned by external providers remain in their source language.

If a request fails, verify the credential type, network access, and provider account permissions. See [Troubleshooting](Troubleshooting.md) for common fixes.

---

[← Feature modules](Modules.md) · [Sample vault →](Sample-vault.md)
