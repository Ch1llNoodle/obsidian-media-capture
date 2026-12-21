import type { App } from 'obsidian';
import { CredentialSession, keyId, validateCredentials, type SealedCredentials } from './credential-sync';
import { serviceDefinitions } from './modules';
import { t } from './i18n';

const localId = (name: string) => 'media-capture-' + name.toLowerCase();
const syncedId = 'media-capture-sync-enabled';

/** All changes run on the settings queue. Publish the session only after the encrypted write succeeds. */
export class CredentialStore {
    private session?: CredentialSession;
    private encrypted = false;
    private disposed = false;
    missing = false;

    constructor(private readonly app: App, private readonly persist: (box: SealedCredentials) => Promise<void>) {}

    get locked(): boolean { return this.missing || (this.encrypted && !this.session); }
    dispose(): void { this.disposed = true; this.session = undefined; }

    async restore(box?: SealedCredentials): Promise<void> {
        this.disposed = false;
        const storage = this.app.secretStorage;
        this.missing = !box && Boolean(storage?.getSecret(syncedId) || storage?.getSecret(keyId));
        this.encrypted = !!box;
        const restored = await CredentialSession.restore(this.app, box, this.session);
        if (this.disposed) return;
        this.session = restored;
    }

    private retireLocal(): void {
        const storage = this.app.secretStorage;
        if (!storage) return;
        if (!storage.getSecret(syncedId)) {
            storage.setSecret(syncedId, '1');
            if (storage.getSecret(syncedId) !== '1') throw new Error(t('本机凭证保存失败。'));
        }
        for (const { id } of serviceDefinitions) {
            if (storage.getSecret(localId(id))) this.writeLocal(id, '');
        }
    }

    private writeLocal(name: string, value: string): void {
        const storage = this.app.secretStorage;
        const id = localId(name);
        storage.setSecret(id, value);
        if ((storage.getSecret(id) ?? '') !== value) throw new Error(t('本机凭证保存失败。'));
    }

    private check(): void {
        if (this.missing) throw new Error(t('收到缺少加密凭证的设置，已跳过。请从已启用加密同步的设备恢复 data.json。'));
        if (this.locked) throw new Error(t('请在服务连接中解锁同步凭证。'));
    }

    read(name: string): string {
        this.check();
        if (!serviceDefinitions.some(service => service.id === name)) return '';
        if (this.session) return this.session.entries.find(entry => entry.name === name)?.value ?? '';
        return this.app.secretStorage.getSecret(localId(name)) ?? '';
    }

    async unlock(passphrase: string, box?: SealedCredentials): Promise<boolean> {
        if (this.missing) this.check();
        const initial = box ? [] : serviceDefinitions.map(({ id: name }) => ({ name, value: this.read(name) })).filter(entry => entry.value);
        const result = await CredentialSession.unlock(passphrase, box, initial);
        if (!box) await this.persist((await result.session.seal()).sealed);
        if (this.disposed) throw new Error(t("请重新启用 Media Capture。"));
        this.encrypted = true;
        // A failed cleanup leaves the encrypted copy locked and allows a safe retry.
        this.session = undefined;
        this.retireLocal();
        this.session = result.session;
        return result.remember(this.app);
    }

    async set(name: string, value: string): Promise<void> {
        this.check();
        validateCredentials([{ name, value }]);
        if (!this.session) return this.writeLocal(name, value);
        const entries = this.session.entries.filter(entry => entry.name !== name);
        if (value) entries.push({ name, value });
        const next = await this.session.seal(entries);
        await this.persist(next.sealed);
        if (!this.disposed) this.session = next.session;
    }
}
