import type { App } from 'obsidian';
import { t } from './i18n';
import { serviceDefinitions } from './modules';
import type { Credential, SettingsAccess } from './types';
import { isRecord } from './validation';

export function validateCredentials(value: unknown): Credential[] {
    if (!Array.isArray(value) || value.length > 100) throw new Error(t("自定义凭证需要是最多 100 项的列表。"));
    const names = new Set<string>();
    return value.map((entry: unknown) => {
        if (!isRecord(entry) || typeof entry.name !== 'string' || typeof entry.value !== 'string'
            || Object.keys(entry).some(key => !['name', 'value'].includes(key))) throw new Error(t("凭证必须包含字段名和文本值。"));
        const name = entry.name.trim();
        if (!name || name.length > 80 || Array.from(name).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) throw new Error(t("字段名需要 1–80 个字符，不能包含控制字符。"));
        if (names.has(name)) throw new Error(t("凭证字段名不能重复。"));
        if (name === 'doubanCookie' && /[\r\n]/.test(entry.value)) throw new Error(t('豆瓣登录凭证格式无效，请重新扫码登录。'));
        names.add(name);
        return { name, value: entry.value };
    });
}

function localId(name: string): string | undefined {
    return serviceDefinitions.some(source => source.id === name) ? 'media-capture-' + name.toLowerCase() : undefined;
}

export function readCredential(app: App, settings: SettingsAccess['config'], name: string): string {
    const id = localId(name);
    const local = id && app.secretStorage.getSecret(id);
    return local || settings.credentials.find(entry => entry.name === name)?.value || '';
}

/** Only an explicit credential edit migrates a legacy value. Never write a secret into synced settings on a local-store failure. */
export async function saveCredential(app: App, service: SettingsAccess, name: string, value: string): Promise<void> {
    validateCredentials([{ name, value }]);
    const id = localId(name);
    if (!id) throw new Error(t('本机凭证保存失败。'));
    const storage = app.secretStorage;
    const previous = storage.getSecret(id) ?? '';
    storage.setSecret(id, value);
    try {
        if ((storage.getSecret(id) ?? '') !== value) throw new Error(t('本机凭证保存失败。'));
        if (service.config.credentials.some(entry => entry.name === name)) {
            await service.updateSettings(current => ({
                credentials: current.credentials.filter(entry => entry.name !== name),
            }));
        }
    } catch (error) {
        if (storage.getSecret(id) === value) storage.setSecret(id, previous);
        throw error;
    }
}
