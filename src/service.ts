import { CredentialSession } from './credential-sync';
import { readCredential, saveCredential } from './credentials';
import { requireModule, serviceDefinitions } from './modules';
import { isMediaState } from './media-state';
import { t } from './i18n';
import { ruleTargets, validateSettings } from './settings';
import { Modal, Notice, type App, type Plugin, type TFile } from "obsidian";
import { recordDate, entryIdentity, stateOf } from "./core";
import { ensureFolder, isMarkdownFile } from "./storage";

import type { CaptureSettingsData, CaptureItem, CaptureResult, CoverFailure, CoverRepairResult, EpisodeMetadata, SavedDataPatch } from "./types";
import { record, errorMessage } from "./validation";
import { fetchMediaMetadata } from "./fetch-metadata";
import { AppendOutputs } from "./append-output";

import { EpisodeNotes } from "./episode-notes";
import { saveCapture } from "./capture-output";
import { CaptureDataStore } from './data-store';

export class CaptureService {
    readonly notes = new EpisodeNotes(this);
    readonly appends = new AppendOutputs(this);
    private session?: CredentialSession;
    private readonly store: CaptureDataStore;
    private snapshot?: Record<string, unknown>;
    readonly plugin: Plugin;
    app: App;
    settings: CaptureSettingsData = validateSettings({});
    unloaded = false;
    queue: Promise<unknown> = Promise.resolve();
    dataQueue: Promise<void> = Promise.resolve();
    constructor(plugin: Plugin, private readonly settingsChanged: () => void = () => {}) { this.plugin = plugin; this.app = plugin.app; this.store = new CaptureDataStore(plugin); }
    get config(): Readonly<CaptureSettingsData> { return ruleTargets(this.settings); }
    async initialize(): Promise<void> {
        this.unloaded = false;
        this.queue = Promise.resolve();
        this.dataQueue = Promise.resolve();
        const data = record(await this.loadData());
        if (data.settings && data.schemaVersion !== 3) throw new Error(t("Unsupported saved data. Use schemaVersion 3 and records.json."));
        this.settings = validateSettings(data.settings ?? {});
        this.session = await CredentialSession.restore(this.app, this.settings.credentialSync);
        this.notes.initialize(data.noteIndex, data.noteMetadata);
        this.appends.initialize(data.outputEntries);
        this.snapshot = data;
        if (!data.settings) await this.updateData({ settings: this.settings, schemaVersion: 3 });
    }
    dispose(): void { this.unloaded = true; this.session = undefined; }
    async loadData(): Promise<unknown> { return this.store.load(); }
    saveData(data: Record<string, unknown>, scope: 'settings' | 'records'): Promise<void> {
        return this.store.save(data, scope);
    }
    requireMedia(): void {
        if (this.unloaded) throw new Error(t("插件已卸载，请重新启用后重试。"));
        requireModule(this.config, 'media');
    }
    repairOnReady(): void {
        if (!this.unloaded && this.config.modules.media && this.config.repairOnStartup && this.config.downloadCovers) {
            void this.repairCovers(true).catch(error => console.error("Media Capture: 封面补全失败", errorMessage(error)));
        }
    }
    private enqueue(write: () => Promise<void>): Promise<void> {
        const work = this.dataQueue.then(() => {
            if (this.unloaded) throw new Error(t("插件已卸载，请重新启用后重试。"));
            return write();
        });
        this.dataQueue = work.catch(() => {});
        return work;
    }
    private async persist(patch: SavedDataPatch): Promise<void> {
        const data = { ...(this.snapshot ?? record(await this.loadData())), ...patch };
        await this.saveData(data, patch.settings ? 'settings' : 'records');
        this.snapshot = data;
    }
    updateData(patch: SavedDataPatch): Promise<void> {
        return this.enqueue(() => this.persist(patch));
    }
    reloadSettings(): Promise<void> {
        return this.enqueue(async () => {
            const settings = await this.store.reloadSettings(Boolean(this.settings.credentialSync));
            if (!settings || this.unloaded) return;
            const session = await CredentialSession.restore(this.app, settings.credentialSync, this.session);
            if (this.unloaded) return;
            this.session = session;
            this.snapshot = { ...this.snapshot, settings, schemaVersion: 3 };
            this.settings = settings;
            this.settingsChanged();
        });
    }
    get credentialsLocked(): boolean { return Boolean(this.settings.credentialSync && !this.session); }
    getCredential(name: string): string {
        if (this.unloaded) throw new Error(t("请重新启用 Media Capture。"));
        if (!this.settings.credentialSync) return readCredential(this.app, this.settings, name);
        if (!this.session) throw new Error(t('请在服务连接中解锁同步凭证。'));
        return this.session.entries.find(entry => entry.name === name)?.value ?? '';
    }
    private async saveSession(session: CredentialSession, entries = session.entries): Promise<void> {
        const next = await session.seal(entries);
        const settings = validateSettings({ ...this.config, credentials: [], credentialSync: next.sealed });
        if (this.unloaded) throw new Error(t("请重新启用 Media Capture。"));
        await this.persist({ settings, schemaVersion: 3 });
        this.settings = settings;
        this.session = next.session;
    }
    async unlockCredentials(passphrase: string): Promise<boolean> {
        let remembered = false;
        const existing = this.settings.credentialSync;
        await this.enqueue(async () => {
            if (existing !== this.settings.credentialSync) throw new Error(t("设置已被其他操作修改，请重新加载插件。"));
            const initial = new Map(this.settings.credentials.map(entry => [entry.name, entry.value]));
            if (!existing) {
                for (const { id } of serviceDefinitions) {
                    const value = this.getCredential(id);
                    if (value) initial.set(id, value);
                }
            }
            const result = await CredentialSession.unlock(passphrase, existing, Array.from(initial, ([name, value]) => ({ name, value })));
            if (this.unloaded) return;
            if (!existing) await this.saveSession(result.session);
            else this.session = result.session;
            remembered = result.remember(this.app);
        });
        return remembered;
    }
    setCredential(name: string, value: string): Promise<void> {
        if (this.unloaded) return Promise.reject(new Error(t('请重新启用 Media Capture。')));
        if (!this.settings.credentialSync) return saveCredential(this.app, this, name, value);
        return this.enqueue(async () => {
            if (!this.session) throw new Error(t('请在服务连接中解锁同步凭证。'));
            const entries = this.session.entries.filter(entry => entry.name !== name);
            if (value) entries.push({ name, value });
            await this.saveSession(this.session, entries);
        });
    }
    updateSettings(change: (current: Readonly<CaptureSettingsData>) => Partial<CaptureSettingsData>): Promise<void> {
        return this.enqueue(async () => {
            const settings = validateSettings({ ...this.config, ...change(this.config) });
            if (JSON.stringify(settings.credentialSync) !== JSON.stringify(this.settings.credentialSync)) {
                throw new Error(t("设置已被其他操作修改，请重新加载插件。"));
            }
            await this.persist({ settings, schemaVersion: 3 });
            this.settings = settings;
            this.settingsChanged();
        });
    }
    async saveSettings(value: unknown): Promise<void> {
        const next = validateSettings(value);
        const before = this.config;
        const changes = Object.fromEntries(Object.entries(next).filter(([key, field]) =>
            JSON.stringify(field) !== JSON.stringify(before[key as keyof CaptureSettingsData])));
        await this.updateSettings(() => changes);
    }
    fetchMetadata(url: string): Promise<EpisodeMetadata> {
        this.requireMedia();
        return fetchMediaMetadata(url);
    }
    get catalogPaths(): string[] { return [this.config.catalogPath, this.config.videoCatalogPath].filter(Boolean); }
    isCatalog(path: string | undefined): boolean { return this.config.modules.media && path !== undefined && this.catalogPaths.includes(path); }
    catalogPathFor(item: Pick<CaptureItem, 'provider'>): string {
        return item.provider === 'youtube' || item.provider === 'bilibili' ? this.config.videoCatalogPath : this.config.catalogPath;
    }
    async ensureCatalog(path = this.config.catalogPath): Promise<TFile> {
        this.requireMedia();
        if (!this.isCatalog(path)) throw new Error(t("未配置该记录文件。"));
        this.notes.checkPath(path, true);
        let file = this.app.vault.getAbstractFileByPath(path);
        if (!file) {
            const folder = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
            if (folder) await ensureFolder(this.app.vault, folder);
            file = await this.app.vault.create(path, `### ${path === this.config.videoCatalogPath ? "Videos" : "Podcasts"}\n\n#### ${this.config.entryHeading}\n\n`);
        }
        if (!isMarkdownFile(file)) throw new Error(t("媒体记录路径不是 Markdown 文件。"));
        return file;
    }
    capture(item: CaptureItem): Promise<CaptureResult> {
        const work = this.queue.then(() => { this.requireMedia(); return saveCapture(this, item); });
        this.queue = work.catch(() => {});
        return work;
    }
    async repairCovers(silent = false): Promise<CoverRepairResult | undefined> {
        this.requireMedia();
        if (!this.config.downloadCovers) { if (!silent) new Notice(t("本地封面下载已关闭，可在插件设置中开启。")); return; }
        const sources: string[] = [];
        for (const path of this.catalogPaths) {
            const file = this.app.vault.getAbstractFileByPath(path) ?? null;
            if (isMarkdownFile(file)) sources.push(await this.app.vault.read(file));
        }
        const source = sources.join('\n');
        const missing = source.split(/\r?\n/).filter(line => line.startsWith("- ") && !/!\[(?:cover)?\|\d+\]\(</.test(line))
            .map(line => ({ line, identity: entryIdentity(line) })).filter(entry => entry.identity);
        if (!missing.length) { if (!silent) new Notice(t("媒体封面已齐全。")); return; }
        let repaired = 0;
        const failures: CoverFailure[] = [];
        for (const { line, identity } of missing) {
            if (this.unloaded || !this.config.modules.media) return;
            const state = stateOf(line);
            if (!identity || !isMediaState(state)) continue;
            try {
                const result = await this.capture({ ...identity, state, date: recordDate(line), repairOnly: true });
                if (result.hasCover) repaired++;
                else failures.push({ title: identity.title, url: identity.url, imageUrl: result.coverSource, error: result.coverError || t("未获取到封面") });
            } catch (error) { failures.push({ title: identity.title, url: identity.url, error: errorMessage(error) }); }
        }
        if (!silent || repaired) new Notice(t("已补全 {0} 个媒体封面{1}。", repaired, repaired < missing.length ? t("，{0} 个暂未获取到", missing.length - repaired) : ""));
        if (!silent && failures.length) {
            const modal = new Modal(this.app);
            modal.contentEl.createEl("h2", { text: t("封面未补全的原因") });
            for (const failure of failures) {
                modal.contentEl.createEl("h3", { text: failure.title });
                modal.contentEl.createEl("p", { text: failure.error });
                if (failure.imageUrl) {
                    const link = modal.contentEl.createEl("a", { text: t("打开封面原图"), attr: { href: failure.imageUrl, target: "_blank", rel: "noopener" } });
                    link.addClass("external-link");
                }
            }
            modal.open();
        }
        return { repaired, failures };
    }
}
