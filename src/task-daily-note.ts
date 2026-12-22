import { moment, normalizePath, type App, type TFile } from 'obsidian';
import { ensureFolder, isMarkdownFile } from './storage';
import { record } from './validation';
import { vaultPath } from './vault-path';
import { t } from './i18n';

interface MomentLike {
    format(pattern?: string): string;
}

interface DailyNoteTarget {
    path: string;
    folder: string;
    date: MomentLike;
    options: Record<string, unknown>;
}

export function currentMoment(): MomentLike {
    return (moment as unknown as () => MomentLike)();
}

async function taskDailyNoteTarget(app: App): Promise<DailyNoteTarget> {
    const adapter = app.vault.adapter;
    const config = normalizePath(`${app.vault.configDir}/daily-notes.json`);
    if (!await adapter.exists(config)) throw new Error(t('请先配置 Obsidian 的日记功能。'));
    const options = record(JSON.parse(await adapter.read(config)) as unknown);
    const folder = typeof options.folder === 'string' && options.folder.trim() ? vaultPath(options.folder, '', app.vault.configDir) : '';
    const date = currentMoment();
    const format = typeof options.format === 'string' && options.format.trim() ? options.format : 'YYYY-MM-DD';
    const path = vaultPath([folder, `${date.format(format)}.md`].filter(Boolean).join('/'), '.md', app.vault.configDir);
    return { path, folder, date, options };
}

export async function isTodayTaskDailyNote(app: App, filePath: string): Promise<boolean> {
    const { path } = await taskDailyNoteTarget(app);
    return normalizePath(filePath) === path;
}

/** Daily-note paths and templates belong to the core Daily notes configuration. */
export async function taskDailyNote(app: App): Promise<{ file: TFile; folder: string }> {
    const { path, folder, date, options } = await taskDailyNoteTarget(app);
    const existing = app.vault.getAbstractFileByPath(path);
    if (existing) {
        if (!isMarkdownFile(existing)) throw new Error(t('目标不是 Markdown 文件：{0}', path));
        return { file: existing, folder };
    }
    let content = '';
    if (typeof options.template === 'string' && options.template.trim()) {
        const templatePath = vaultPath(options.template.endsWith('.md') ? options.template : `${options.template}.md`, '.md', app.vault.configDir);
        const template = app.vault.getAbstractFileByPath(templatePath);
        if (!isMarkdownFile(template)) throw new Error(t('日记模板不存在：{0}', templatePath));
        content = await app.vault.read(template);
        content = content.replace(/\{\{(date|time)(?::([^}]+))?\}\}/g, (_match, kind: string, custom: string | undefined) =>
            date.format(custom || (kind === 'date' ? 'YYYY-MM-DD' : 'HH:mm')));
        content = content.replace(/\{\{title\}\}/g, path.slice(path.lastIndexOf('/') + 1, -3));
    }
    const parent = path.slice(0, path.lastIndexOf('/'));
    if (path.includes('/')) await ensureFolder(app.vault, parent);
    try { return { file: await app.vault.create(path, content), folder }; }
    catch (error) {
        const created = app.vault.getAbstractFileByPath(path);
        if (isMarkdownFile(created)) return { file: created, folder };
        throw error;
    }
}
