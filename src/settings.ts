import { defaultModules, defaultDailySources, moduleDefinitions, dailySourceDefinitions } from './modules';
import { t } from './i18n';
import type { CaptureSettingsData } from './types';
import { validateSealed } from './credential-sync';
import { validateCredentials } from './credentials';
import { record, isRecord } from './validation';
import { defaultRules, validateRules } from './write-rules';

export function ruleTargets(settings: Omit<CaptureSettingsData, 'catalogPath' | 'entryHeading'>): CaptureSettingsData {
    return Object.defineProperties(settings, {
        catalogPath: { configurable: true, get: () => { const rule = settings.writeRules.find(rule => rule.id === 'catalog'); return rule ? [rule.folder, rule.pathTemplate].filter(Boolean).join('/') : ''; } },
        entryHeading: { configurable: true, get: () => settings.writeRules.find(rule => rule.id === 'catalog')?.heading ?? '' },
    }) as CaptureSettingsData;
}

export const DEFAULT_SETTINGS: Readonly<CaptureSettingsData> = Object.freeze(ruleTargets({
    modules: defaultModules(),
    dailySources: defaultDailySources(),
    taskLogHeading: '## Notes',
    writeRules: defaultRules(),
    videoCatalogPath: 'Videos.md',
    playbackIntegration: false,
    imageFolder: 'image/media',
    downloadCovers: true,
    repairOnStartup: false,
    dailyIntegration: false,
    dailyFolder: 'Daily',
    dailyProperty: 'media',
    credentials: [],
    credentialSync: undefined,
    bookPath: 'Recommendations/Books.md',
    moviePath: 'Recommendations/Movies.md',
    teleplayPath: 'Recommendations/Series.md',
    musicPath: 'Recommendations/Music.md',
    gamePath: 'Recommendations/Games.md',
    theaterPath: 'Recommendations/Theater.md',
}));
export function vaultPath(value: unknown, extension = ""): string {
    if (typeof value !== "string") throw new Error(t("路径必须是文本。"));
    const path = value.trim().replace(/\\/g, "/");
    if (!path || path.startsWith("/") || /[:\r\n<>]/.test(path) || path.split("/").some(part => !part || part === "." || part === "..")) throw new Error(t("路径必须是库内相对路径，不能包含空目录、冒号或 ..。"));
    if (extension && !path.toLowerCase().endsWith(extension)) throw new Error(t("文件路径必须以 {0} 结尾。", extension));
    return path;
}

export function validateSettings(settings: unknown): CaptureSettingsData {
    const supplied = record(settings);
    const result = ruleTargets({ ...DEFAULT_SETTINGS, modules: defaultModules(), dailySources: defaultDailySources(), writeRules: defaultRules(), credentials: [] });
    for (const key of Object.keys(supplied)) if (!Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, key) || ['catalogPath', 'entryHeading'].includes(key)) throw new Error(t("Unknown settings field: {0}.", key));
    for (const key of ['taskLogHeading', 'videoCatalogPath', 'imageFolder', 'dailyFolder', 'dailyProperty', 'bookPath', 'moviePath', 'teleplayPath', 'musicPath', 'gamePath', 'theaterPath'] as const) {
        if (supplied[key] !== undefined) {
            if (typeof supplied[key] !== 'string') throw new Error(t("Setting {0} must be text.", key));
            result[key] = supplied[key];
        }
    }
    for (const key of ['downloadCovers', 'repairOnStartup', 'dailyIntegration', 'playbackIntegration'] as const) {
        if (supplied[key] !== undefined) {
            if (typeof supplied[key] !== 'boolean') throw new Error(t("Setting {0} must be boolean.", key));
            result[key] = supplied[key];
        }
    }
    if (supplied.modules !== undefined) {
        if (!isRecord(supplied.modules)) throw new Error(t('功能配置必须是对象。'));
        const modules = supplied.modules;
        for (const key of Object.keys(modules)) if (!moduleDefinitions.some(module => module.id === key)) throw new Error(t('Unknown settings field: {0}.', key));
        for (const { id } of moduleDefinitions) if (modules[id] !== undefined) {
            if (typeof modules[id] !== 'boolean') throw new Error(t('Setting {0} must be boolean.', id));
            result.modules[id] = modules[id];
        }
    }
    if (supplied.dailySources !== undefined) {
        if (!isRecord(supplied.dailySources)) throw new Error(t('日记来源配置必须是对象。'));
        const sources = supplied.dailySources;
        for (const key of Object.keys(sources)) if (!dailySourceDefinitions.some(source => source.id === key)) throw new Error(t('Unknown settings field: {0}.', key));
        for (const source of dailySourceDefinitions) if (sources[source.id] !== undefined) {
            const value = sources[source.id];
            if (typeof value !== 'string' || value !== 'none' && value !== source.provider) throw new Error(t('日记来源无效：{0}', source.id));
            result.dailySources[source.id] = value;
        }
    }
    if (supplied.credentials !== undefined) result.credentials = validateCredentials(supplied.credentials);
    if (supplied.credentialSync !== undefined) {
        if (result.credentials.length) throw new Error(t('凭证同步口令错误或密文损坏。'));
        result.credentialSync = validateSealed(supplied.credentialSync);
    }
    result.taskLogHeading = result.taskLogHeading.trim();
    if (!/^#{1,6}\s+\S[^\r\n]*$/.test(result.taskLogHeading)) throw new Error(t('请填写任务完成记录的 Markdown 标题。'));
    if (supplied.writeRules !== undefined) result.writeRules = validateRules(supplied.writeRules);
    result.videoCatalogPath = vaultPath(result.videoCatalogPath, '.md');
    result.imageFolder = vaultPath(result.imageFolder);
    result.dailyFolder = vaultPath(result.dailyFolder);
    result.dailyProperty = result.dailyProperty.trim();
    if (!result.dailyProperty || /[\r\n]/.test(result.dailyProperty) || ['__proto__', 'constructor', 'prototype'].includes(result.dailyProperty)) throw new Error(t("Invalid daily property name."));
    const mediaPaths = [result.catalogPath, result.videoCatalogPath].filter(Boolean).map(path => path.toLowerCase());
    if (new Set(mediaPaths).size !== mediaPaths.length) throw new Error(t("Podcast and video logs must use different paths."));
    for (const key of ['bookPath', 'moviePath', 'teleplayPath', 'musicPath', 'gamePath', 'theaterPath'] as const) {
        result[key] = vaultPath(result[key], '.md');
        if (mediaPaths.includes(result[key].toLowerCase())) throw new Error(t("Work collections must not use media log paths."));
    }
    return result;
}

