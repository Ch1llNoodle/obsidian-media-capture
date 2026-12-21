import { t } from './i18n';

const reserved = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i;
const protectedName = /^\.(?:obsidian|git|codex|agents|aws)$/i;
const forbidden = '\\/:*?"<>|#[]';
const invalid = (c: string) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 || forbidden.includes(c);

/** Validate the exact path used by the vault. Internal plugin files use a separate adapter. */
export function vaultPath(value: unknown, extension = '', configDir = ''): string {
    if (typeof value !== 'string') throw new Error(t("路径必须是文本。"));
    const dir = configDir.replace(/\\/g, '/').toLowerCase();
    const lower = value.toLowerCase();
    if (dir && (lower === dir || lower.startsWith(dir + '/'))) throw new Error(t("单集笔记和模板不能使用笔记库配置目录。"));
    if (!value || value.trim() !== value || [...value].some(c => c !== '/' && invalid(c))
        || value.split('/').some(part => !part || /[. ]$/.test(part) || reserved.test(part) || protectedName.test(part))) {
        throw new Error(t("笔记路径必须位于库内，不能包含 ..、空目录或配置目录。"));
    }
    if (extension && !lower.endsWith(extension)) throw new Error(t("文件路径必须以 {0} 结尾。", extension));
    return value;
}

export function safeName(value: string): string {
    const cleaned = [...value.normalize('NFKC')].map(c => invalid(c) ? ' ' : c).join('').replace(/\s+/g, ' ').trim();
    const name = [...cleaned].slice(0, 100).join('').replace(/[. ]+$/, '') || 'Untitled';
    return reserved.test(name) || protectedName.test(name) ? '_' + name : name;
}
