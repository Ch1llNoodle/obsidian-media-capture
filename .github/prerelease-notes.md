### Media Capture 0.25.0

Requires Obsidian 1.11.4 or later. Update all devices before enabling encrypted credential sync.

- Open **Services → Enable encrypted sync** on one device. Choose a unique passphrase of at least 12 characters and keep it safe.
- Sync the plugin’s data.json. On each other device, select **Unlock credentials** and enter the same passphrase once. Changes and removals sync with plugin settings.
- Previous backups may contain unencrypted credentials. Keep those files private.
- Settings reload when Obsidian reports external changes. Conflicting capture record edits are protected from stale writes.
