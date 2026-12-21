import { vaultPath } from './vault-path';
import { isMediaId } from './media-id';
import { isMediaState } from './media-state';
import { t } from './i18n';
import { normalizePath, type Plugin } from 'obsidian';
import { validateSettings } from './settings';
import type { CaptureSettingsData } from './types';
import { episodeUrl } from './core';
import { noteValues } from './note-format';
import { isRecord, parseJson, record } from './validation';

const sourceFields = ['url', 'show', 'title', 'state', 'listened', 'currentdate', 'published', 'description', 'coverpath'];

function checkedMetadata(id: string, input: unknown) {
    const values = record(input);
    if (!isMediaId(id) || typeof values.url !== 'string' || typeof values.title !== 'string' || !values.title.trim() || !isMediaState(values.state)) {
        throw new Error(t("Invalid stored capture: {0}", id));
    }
    if (values.coverpath) vaultPath(values.coverpath);
    return { values, source: episodeUrl(values.url), title: values.title, state: values.state };
}

export function packMetadata(input: unknown): Record<string, Record<string, string>> {
    const result: Record<string, Record<string, string>> = {};
    for (const [id, inputValues] of Object.entries(record(input))) {
        const { values, title } = checkedMetadata(id, inputValues);
        const saved: Record<string, string> = {};
        for (const field of sourceFields) if (typeof values[field] === 'string' && values[field]) saved[field] = values[field];
        const show = typeof values.show === 'string' ? values.show : '';
        const fullTitle = show ? `${show} · ${title}` : title;
        if (typeof values.fulltitle === 'string' && values.fulltitle !== fullTitle) saved.fulltitle = values.fulltitle;
        result[id] = saved;
    }
    return result;
}

export function unpackMetadata(input: unknown, playback: boolean, rejected?: Map<string, unknown>): Record<string, Record<string, string>> {
    const result: Record<string, Record<string, string>> = {};
    for (const [id, inputValues] of Object.entries(record(input))) {
        let checked;
        try { checked = checkedMetadata(id, inputValues); }
        catch (error) {
            if (!rejected) throw error;
            rejected.set(id, inputValues);
            continue;
        }
        const { values, source, title: episodeTitle, state } = checked;
        const show = typeof values.show === 'string' ? values.show : '';
        const title = typeof values.fulltitle === 'string' ? values.fulltitle : show ? `${show} · ${episodeTitle}` : episodeTitle;
        const text = (key: string): string => typeof values[key] === 'string' ? values[key] : '';
        result[id] = noteValues({ ...source, title, show, episodeTitle, state, date: text('listened'),
            published: text('published'), description: text('description') }, id, text('coverpath'), text('currentdate'), playback);
    }
    return result;
}

/** Settings use Obsidian's data.json; durable capture records have their own file. */
export class CaptureDataStore {
    readonly rejectedMetadata = new Map<string, unknown>();
    private baseline?: string;
    private settingsBaseline?: string;
    constructor(private readonly plugin: Plugin) {}

    private get path(): string {
        const directory = this.plugin.manifest.dir ?? `${this.plugin.app.vault.configDir}/plugins/${this.plugin.manifest.id}`;
        return normalizePath(`${directory}/records.json`);
    }

    private async settings(): Promise<Record<string, unknown>> {
        const raw: unknown = await this.plugin.loadData();
        if (raw == null) return {};
        if (!isRecord(raw) || raw.schemaVersion !== 3 || !isRecord(raw.settings) || Object.keys(raw).some(key => !['schemaVersion', 'settings'].includes(key))) {
            throw new Error(t("Unsupported saved data. Use schemaVersion 3 settings and records.json; convert existing data outside the plugin."));
        }
        return raw;
    }

    private async records(): Promise<Record<string, unknown>> {
        const adapter = this.plugin.app.vault.adapter;
        if (!await adapter.exists(this.path)) return {};
        const raw = parseJson(await adapter.read(this.path));
        if (!isRecord(raw) || raw.schemaVersion !== 2 || Object.keys(raw).some(key => !['schemaVersion', 'noteIndex', 'noteMetadata', 'outputEntries'].includes(key))) throw new Error(t("Invalid records.json. Capture records were not changed."));
        if (raw.noteIndex !== undefined && !isRecord(raw.noteIndex) || raw.noteMetadata !== undefined && !isRecord(raw.noteMetadata)
            || raw.outputEntries !== undefined && !Array.isArray(raw.outputEntries)) throw new Error(t("Invalid capture record structure."));
        if (Array.isArray(raw.outputEntries) && raw.outputEntries.some(entry => !isMediaState(record(entry).state))) throw new Error(t("Invalid capture record structure."));
        return raw;
    }

    async load(): Promise<Record<string, unknown>> {
        const settings = await this.settings();
        const records = await this.records();
        this.rejectedMetadata.clear();
        this.baseline = JSON.stringify(records);
        this.settingsBaseline = JSON.stringify(settings);
        return { ...settings, noteIndex: records.noteIndex, outputEntries: records.outputEntries,
            noteMetadata: unpackMetadata(records.noteMetadata, record(settings.settings).playbackIntegration === true, this.rejectedMetadata) };
    }

    // A settings notification must not acknowledge concurrent edits to records.json.
    async reloadSettings(requireEncrypted: boolean): Promise<CaptureSettingsData | undefined> {
        const raw = await this.settings();
        const next = JSON.stringify(raw);
        if (next === this.settingsBaseline) return;
        if (!raw.settings) throw new Error(t("设置已被其他操作修改，请重新加载插件。"));
        if (requireEncrypted && !record(raw.settings).credentialSync) {
            throw new Error(t('收到缺少加密凭证的设置，已跳过。请从已启用加密同步的设备恢复 data.json。'));
        }
        const settings = validateSettings(raw.settings, this.plugin.app.vault.configDir);
        this.settingsBaseline = next;
        return settings;
    }

    async save(data: Record<string, unknown>, scope: 'settings' | 'records' | 'all' = 'all'): Promise<void> {
        if (scope === 'records') return this.saveRecords(data);
        const previous = JSON.stringify(await this.settings());
        if (this.settingsBaseline !== undefined && previous !== this.settingsBaseline) {
            throw new Error(t("设置已被其他操作修改，请重新加载插件。"));
        }
        if ('credentials' in record(data.settings)) throw new Error(t("Unknown settings field: {0}.", 'credentials'));
        if (scope === 'all') await this.saveRecords(data);
        const settings = { schemaVersion: 3, settings: data.settings };
        const next = JSON.stringify(settings);
        if (next !== previous) await this.plugin.saveData(settings);
        this.settingsBaseline = next;
    }

    private async saveRecords(data: Record<string, unknown>): Promise<void> {
        const previousRecords = await this.records();
        const previous = JSON.stringify(previousRecords);
        if (this.baseline !== undefined && previous !== this.baseline) {
            throw new Error(t("Capture records verification failed; records.json was not replaced."));
        }
        // Preserve unreadable rows until the corresponding item is explicitly captured again.
        const metadata = { ...Object.fromEntries(this.rejectedMetadata), ...packMetadata(data.noteMetadata) };
        const records = { schemaVersion: 2,
            ...(Object.keys(record(data.noteIndex)).length ? { noteIndex: data.noteIndex } : {}),
            ...(Object.keys(metadata).length ? { noteMetadata: metadata } : {}),
            ...(Array.isArray(data.outputEntries) && data.outputEntries.length ? { outputEntries: data.outputEntries } : {}) };
        const next = JSON.stringify(records);
        if (next !== (Object.keys(previousRecords).length ? previous : JSON.stringify({ schemaVersion: 2 }))) {
            const adapter = this.plugin.app.vault.adapter;
            const text = JSON.stringify(records, null, 2) + '\n';
            if (Object.keys(previousRecords).length) {
                await adapter.process(this.path, current => {
                    if (JSON.stringify(parseJson(current)) !== previous) {
                        throw new Error(t("Capture records verification failed; records.json was not replaced."));
                    }
                    return text;
                });
            } else {
                const temporary = this.path + '.tmp';
                try {
                    await adapter.write(temporary, text);
                    if (await adapter.read(temporary) !== text) throw new Error(t("Capture records verification failed; records.json was not replaced."));
                    await adapter.rename(temporary, this.path);
                } catch (error) {
                    try { if (await adapter.exists(temporary)) await adapter.remove(temporary); } catch { /* Keep the original storage error. */ }
                    throw error;
                }
            }
            this.baseline = next;
        }
    }
}
