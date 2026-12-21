import { wikiLabel } from './markdown';
import { t } from './i18n';
import type { TAbstractFile, TFolder, TFile } from 'obsidian';
import type { CaptureService } from './service';
import type { CaptureItem } from './types';
import { splitEpisodeTitle } from './note-format';
import { cacheCover } from './covers';
import { coverUrl } from './metadata-helpers';
import { errorMessage } from './validation';
import { isMarkdownFile } from './storage';
import { entryIdentity } from './core';

function isFolder(file: TAbstractFile): file is TFolder { return 'children' in file; }

export function dailyNotes(service: CaptureService, item: CaptureItem): TFile[] {
    if (!service.config.dailyIntegration || item.state !== 'completed' || item.repairOnly) return [];
    const folder = service.app.vault.getFolderByPath(service.config.dailyFolder);
    if (!folder) return [];
    const pending: TFolder[] = [folder];
    const matches: TFile[] = [];
    while (pending.length && matches.length < 2) {
        for (const file of pending.pop()!.children) {
            if (isMarkdownFile(file) && file.basename === item.date) matches.push(file);
            else if (isFolder(file)) pending.push(file);
            if (matches.length === 2) break;
        }
    }
    return matches;
}

export async function writeDailyLink(service: CaptureService, item: CaptureItem, files: TFile[], path: string, anchor = ''): Promise<void> {
    if (item.repairOnly || item.state !== "completed" || files.length !== 1 || !files[0]) return;
    const target = path.replace(/\.md$/i, '') + (anchor ? '#^' + anchor : '');
    const label = wikiLabel(item.title);
    const link = `[[${target}|${label}]]`;
    service.requireMedia();
    await service.app.fileManager.processFrontMatter(files[0], (data: Record<string, unknown>) => {
        service.requireMedia();
        const current: unknown = data[service.config.dailyProperty];
        const values: unknown[] = Array.isArray(current) ? current : current ? [current] : [];
        if (!values.some(value => typeof value === 'string' && (value.startsWith(`[[${target}|`) || value === `[[${target}]]` || anchor && value.includes(`#^${anchor}|`)))) data[service.config.dailyProperty] = [...values, link];
    });
}

export async function captureCover(service: CaptureService, item: CaptureItem, id: string, existing: string, needed: boolean): Promise<{ path: string; error: string; source: string }> {
    let path = existing, source = '', error = '';
    if (!path && needed && service.config.downloadCovers) {
        try {
            source = coverUrl(item.cover);
            if (!source) {
                try {
                    const info = await service.fetchMetadata(item.url);
                    source = info.cover;
                } catch (cause) { throw new Error(t("获取单集页面失败：") + errorMessage(cause)); }
            }
            if (!source) throw new Error(t("页面未提供可识别的封面"));
            const candidates = new Set(service.notes.coverPaths());
            const showCandidates = new Set<string>();
            const showKey = (name: string): string => name.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
            const show = showKey(item.show || splitEpisodeTitle(item.title).show);
            const podcast = item.provider !== 'youtube' && item.provider !== 'bilibili';
            for (const catalogPath of service.catalogPaths) {
                const file = service.app.vault.getAbstractFileByPath(catalogPath) ?? null;
                if (!isMarkdownFile(file)) continue;
                for (const line of (await service.app.vault.read(file)).split(/\r?\n/)) {
                    const cover = /!\[(?:cover)?\|\d+\]\(<([^>]+)>\)/.exec(line)?.[1];
                    if (!cover) continue;
                    candidates.add(cover);
                    const identity = podcast && show ? entryIdentity(line) : null;
                    if (identity && identity.provider !== 'youtube' && identity.provider !== 'bilibili'
                        && showKey(splitEpisodeTitle(identity.title).show) === show) showCandidates.add(cover);
                }
            }
            path = await cacheCover(service.app, source, service.config.imageFolder, item.provider === 'youtube' || item.provider === 'bilibili' ? (item.episodeTitle || item.title) : (item.show || splitEpisodeTitle(item.title).show || item.episodeTitle || item.title || id), [...candidates], [...showCandidates], () => service.requireMedia());
        } catch (cause) { error = errorMessage(cause); }
    }
    return { path, source, error };
}
