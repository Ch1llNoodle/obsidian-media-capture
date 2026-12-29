import { request } from './request';
import { stripBookEditionSuffix } from './book-title';
import { markdownText } from './markdown';
import { safeName, vaultPath } from './vault-path';
import { requireModule, dailySourceDefinitions, type ModuleId } from './modules';
import type { CaptureSettingsData } from './types';
import { getFrontMatterInfo, parseYaml, type App } from 'obsidian';
import { createServiceClients, type Place } from './service-clients';
import { createReadingStore } from './reading-records';
import { createSeriesStore } from './series-records';
import { RecordStore } from './record-store';
import { isRecord } from './validation';
import { ensureFolder } from './storage';
import { cacheCover } from './covers';
import { fetchDoubanItem, searchDouban, validateDoubanLogin } from './douban-item';
import { collectDouban, type DoubanSyncOptions } from './douban-capture';
import { createDailySources } from './daily-sources';
import type { NeteaseQualityLevel } from './netease-client';

type Metadata = Record<string, unknown>;
const values = (value: unknown): unknown[] => Array.isArray(value) ? value as unknown[] : value == null ? [] : [value];
function target(value: unknown): string {
    if (isRecord(value) && typeof value.path === 'string') return value.path.replace(/\.md$/, '');
    const raw = String(value);
    return /^\[\[([^|\]]+)/.exec(raw)?.[1]?.replace(/\.md$/, '') ?? raw;
}
function safeKey(key: string): void {
    if (!key || ['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('Invalid record key.');
}
function stringMap(value: unknown): Record<string, string[]> {
    if (!isRecord(value) || Object.values(value).some(entry => !Array.isArray(entry) || entry.some((item: unknown) => typeof item !== 'string'))) throw new Error('Invalid selection records.');
    return value as Record<string, string[]>;
}

/** Public record API. The vault supplies paths, field names and presentation rules. */
export class CaptureRecords {
    readonly markdownText = markdownText;
    readonly safeName = safeName;
    private readonly clients = createServiceClients((options, id) => request(options, this.guard(id)));
    readonly services = {
        validateDoubanLogin: (cookie?: string) => this.use('douban', () => {
            if (cookie !== undefined) return validateDoubanLogin(cookie, this.guard('douban'));
            const stored = this.credential('doubanCookie');
            return validateDoubanLogin(stored, this.guard('douban'), this.createDoubanCookieRefresher(stored));
        }),
        fetchDoubanItem: (url: string, options: { imageFolder?: string } = {}) => this.use('douban', async () => {
            const folder = options.imageFolder;
            if (folder !== undefined) vaultPath(folder, '', this.app.vault.configDir);
            const stored = this.credential('doubanCookie');
            const item = await fetchDoubanItem(url, stored, this.bookCreditsEnabled(), this.guard('douban'), this.createDoubanCookieRefresher(stored));
            if (item.kind === 'book') item.title = this.cleanBookTitle(item.title);
            if (folder && item.cover) {
                item.cover = await cacheCover(this.app, item.cover, folder, item.title, [], [], this.guard('douban'));
            }
            return item;
        }),
        searchDouban: (query: string) => this.use('douban', () => searchDouban(query, this.guard('douban'))),
        fetchStudyProgress: () => this.use('study', () => this.clients.study.fetchStudyProgress(this.credential('maimemoToken', true))),
        searchTv: (query: string) => this.use('series', () => this.clients.tv.searchTv(this.credential('tmdbToken', true), query)),
        tvSeasons: (id: number) => this.use('series', () => this.clients.tv.tvSeasons(this.credential('tmdbToken', true), id)),
        tvEpisodes: (id: number, season: number) => this.use('series', () => this.clients.tv.tvEpisodes(this.credential('tmdbToken', true), id, season)),
        fetchPlaylist: (url: string) => this.use('series', () => this.clients.playlist.fetchPlaylist(url, this.credential('youtubeApiKey'))),
        validateWereadKey: (key?: string) => this.use('reading', () => this.clients.weread.validateWereadKey(key ?? this.credential('wereadApiKey', true))),
        fetchWereadNotebooks: () => this.use('reading', async () => {
            const books = await this.clients.weread.fetchWereadNotebooks(this.credential('wereadApiKey', true));
            const strip = this.config().stripBookEditionSuffix;
            const keepCredits = this.config().includeBookCredits;
            return books.map(book => ({
                ...book,
                originalTitle: book.title,
                title: strip ? stripBookEditionSuffix(book.title) : book.title,
                author: keepCredits ? book.author : '',
            }));
        }),
        fetchWereadHighlights: (bookId: string) => this.use('reading', () => this.clients.weread.fetchWereadHighlights(this.credential('wereadApiKey', true), bookId)),
        searchPlaces: (keyword: string, city = '') => this.use('places', () => this.clients.places.searchPlaces(this.credential('amapKey'), keyword, city)),
        suggestPlaces: (keyword: string, city = '') => this.use('places', () => this.clients.places.suggestPlaces(this.credential('amapKey'), keyword, city)),
        hasNeteaseLogin: () => {
            this.guard('music')();
            return Boolean(this.credential('neteaseCookie'));
        },
        validateNeteaseLogin: (cookie?: string) => this.use('music', () => this.clients.netease.validateNeteaseLogin(cookie ?? this.credential('neteaseCookie'))),
        fetchNeteaseSong: (urlOrId: string, options: { imageFolder?: string } = {}) => this.use('music', async () => {
            const folder = options.imageFolder;
            if (folder !== undefined) vaultPath(folder, '', this.app.vault.configDir);
            const song = await this.clients.netease.fetchNeteaseSong(urlOrId, this.credential('neteaseCookie'));
            if (folder && song.cover) {
                song.cover = await cacheCover(this.app, song.cover, folder, `${song.title} ${song.id}`, [], [], this.guard('music'));
            }
            return song;
        }),
        fetchNeteaseSongUrl: (urlOrId: string, options: { level?: NeteaseQualityLevel } = {}) => this.use('music', () =>
            this.clients.netease.fetchNeteaseSongUrl(urlOrId, this.credential('neteaseCookie'), options)),
    };
    constructor(
        private readonly app: App,
        private readonly getCredential: (name: string) => string,
        private readonly active: () => void,
        private readonly config: () => Readonly<CaptureSettingsData>,
        private readonly readMediaMetadata: (id: string) => Readonly<Record<string, string>> | undefined = () => undefined,
        private readonly setCredential?: (name: string, value: string) => Promise<void>,
    ) {}
    mediaMetadata(id: string): Readonly<Record<string, string>> | undefined {
        this.active();
        const values = this.readMediaMetadata(id);
        return values ? { ...values } : undefined;
    }
    readFrontmatter(markdown: string): Record<string, unknown> | null {
        this.active();
        const info = getFrontMatterInfo(markdown);
        if (!info.exists) return null;
        const parsed: unknown = parseYaml(info.frontmatter);
        return isRecord(parsed) ? parsed : null;
    }
    cleanBookTitle(title: string): string {
        this.active();
        const text = String(title ?? '').trim();
        return this.config().stripBookEditionSuffix ? stripBookEditionSuffix(text) : text;
    }
    bookCreditsEnabled(): boolean {
        this.active();
        return Boolean(this.config().includeBookCredits);
    }
    moduleEnabled(id: ModuleId): boolean {
        this.active();
        return Boolean(this.config().modules[id]);
    }
    private guard(id: ModuleId): () => void { return () => { this.active(); requireModule(this.config(), id); }; }
    private async use<T>(id: ModuleId, operation: () => Promise<T>): Promise<T> {
        const guard = this.guard(id); guard();
        try { return await operation(); }
        finally { guard(); }
    }
    private credential(name: string, bearer = false): string {
        this.active();
        const value = this.getCredential(name).trim();
        return bearer ? value.replace(/^Bearer\s+/i, '') : value;
    }
    private createDoubanCookieRefresher(initialCookie: string): ((nextCookie: string) => Promise<void>) | undefined {
        if (!this.setCredential || !initialCookie) return undefined;
        let expected = initialCookie;
        return async nextCookie => {
            if (!nextCookie || nextCookie === expected) return;
            try {
                this.guard('douban')();
                if (this.credential('doubanCookie') !== expected) return;
                await this.setCredential!('doubanCookie', nextCookie);
                expected = nextCookie;
            } catch {
                // Cookie refresh persistence is best-effort and must not fail a successful Douban operation.
            }
        };
    }
    reading(path: string) { const guard = this.guard('reading'); guard(); return createReadingStore(this.app, path, guard); }
    daily() {
        this.active();
        return createDailySources(name => this.credential(name), this.active, id => {
            const source = dailySourceDefinitions.find(source => source.id === id)!;
            return this.config().modules.daily && this.config().dailySources[id] === source.provider;
        });
    }
    series(path: string) { const guard = this.guard('series'); guard(); return createSeriesStore(this.app, path, guard); }
    selections(path: string) {
        const guard = this.guard('exercise'); guard();
        const store = new RecordStore<Record<string, string[]>>(this.app, path, () => ({}), stringMap, guard);
        return { load: () => store.load(), save: (id: string, selected: string[]) => {
            safeKey(id);
            if (!Array.isArray(selected) || selected.some(item => typeof item !== 'string')) throw new Error('Invalid selection.');
            return store.transact(data => { data[id] = [...new Set(selected)]; });
        } };
    }
    async metadata(path: string, change: (metadata: Metadata) => void): Promise<void> {
        this.active();
        vaultPath(path, '.md', this.app.vault.configDir);
        const file = this.app.vault.getFileByPath(path);
        if (!file || file.extension !== 'md') throw new Error(`找不到记录文件：${path}`);
        await this.app.fileManager.processFrontMatter(file, (metadata: Metadata) => { this.active(); change(metadata); });
        this.app.workspace.trigger('media-capture:record-updated', { path });
    }
    private readonly studyPending = new Set<string>();
    private doubanPending = false;
    async syncDouban(options: DoubanSyncOptions, render: (latest: string, captured: Awaited<ReturnType<typeof collectDouban>>) => string): Promise<void> {
        const active = this.guard('douban'); active();
        vaultPath(options.path, '.md', this.app.vault.configDir);
        vaultPath(options.imageFolder, '', this.app.vault.configDir);
        for (const catalog of options.catalogs) vaultPath(catalog.path, '.md', this.app.vault.configDir);
        if (this.doubanPending) throw new Error('另一项同步正在进行。');
        this.doubanPending = true;
        try {
            const useStored = options.cookie === undefined;
            const cookie = useStored ? this.credential('doubanCookie') : options.cookie;
            const captured = await collectDouban(this.app, {
                ...options,
                cookie,
                onCookieRefresh: useStored ? this.createDoubanCookieRefresher(cookie ?? '') : options.onCookieRefresh,
                stripBookEditionSuffix: options.stripBookEditionSuffix ?? this.config().stripBookEditionSuffix,
                includeBookCredits: options.includeBookCredits ?? this.config().includeBookCredits,
            }, active);
            active();
            const file = this.app.vault.getFileByPath(options.path);
            if (!file) throw new Error('找不到记录页。');
            await this.app.vault.process(file, latest => { active(); return render(latest, captured); });
            this.app.workspace.trigger('media-capture:record-updated', { path: options.path });
        } finally { this.doubanPending = false; }
    }
    async syncStudy(path: string, fields: { new_finished: string; review_finished: string }, options: { timeZone: string; activityField?: string; removeFields?: string[] }) {
        const today = (): string => {
            const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: options.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(part => [part.type, part.value]));
            return `${parts.year}-${parts.month}-${parts.day}`;
        };
        const check = (): void => {
            this.guard('study')();
            if (path.split('/').pop() !== today() + '.md') throw new Error('已跨日，请打开今天的日记同步。');
        };
        check();
        for (const field of [...Object.values(fields), ...(options.removeFields ?? []), ...(options.activityField ? [options.activityField] : [])]) safeKey(field);
        if (this.studyPending.has(path)) throw new Error('正在同步，请稍候。');
        this.studyPending.add(path);
        try {
            const progress = await this.services.fetchStudyProgress();
            check();
            await this.metadata(path, data => {
                check();
                data[fields.new_finished] = progress.new_finished;
                data[fields.review_finished] = progress.review_finished;
                for (const field of options.removeFields ?? []) delete data[field];
                if (options.activityField && progress.new_finished + progress.review_finished > 0) data[options.activityField] = true;
            });
            return progress;
        } finally { this.studyPending.delete(path); }
    }
    async link(path: string, field: string, link: string, add: boolean): Promise<unknown[]> {
        this.guard('places')();
        safeKey(field);
        const linkTarget = target(link);
        let saved: unknown[] = [];
        await this.metadata(path, data => {
            this.guard('places')();
            saved = values(data[field]).filter(value => target(value) !== linkTarget);
            if (add) saved.push(link);
            if (saved.length) data[field] = saved; else delete data[field];
        });
        return saved;
    }
    async moveLink(path: string, field: string, item: string, before: string | null, after: string | null): Promise<unknown[]> {
        this.guard('places')();
        safeKey(field);
        let saved: unknown[] = [];
        await this.metadata(path, data => {
            this.guard('places')();
            saved = [...values(data[field])];
            const index = saved.findIndex(value => target(value) === item);
            if (index < 0) throw new Error('地点列表已变化，请刷新后重试。');
            const [value] = saved.splice(index, 1);
            const anchor = before ?? after;
            const position = anchor === null ? saved.length : saved.findIndex(value => target(value) === anchor);
            if (position < 0) throw new Error('地点列表已变化，请刷新后重试。');
            saved.splice(before !== null || after === null ? position : position + 1, 0, value);
            data[field] = saved;
        });
        return saved;
    }
    private placeQueue: Promise<unknown> = Promise.resolve();
    place(folder: string, place: Place): Promise<string> {
        this.guard('places')();
        // Serialize identity checks with creation, including requests from different views.
        const work = this.placeQueue.catch(() => {}).then(() => this.savePlace(folder, place));
        this.placeQueue = work.catch(() => {});
        return work;
    }
    private async savePlace(folder: string, place: Place): Promise<string> {
        this.guard('places')();
        // Reuse the same path validation as other record destinations.
        vaultPath(folder, '', this.app.vault.configDir);
        if (!place.id || !place.name || place.coordinates.length !== 2 || !place.coordinates.every(Number.isFinite)) throw new Error('地点信息无效。');
        let file = this.app.vault.getMarkdownFiles().find(file => file.path.startsWith(folder + '/') && this.app.metadataCache.getFileCache(file)?.frontmatter?.amap_id === place.id);
        if (file) return file.path.replace(/\.md$/, '');
        const base = safeName(place.name + (place.district ? `（${place.district}）` : ''));
        let path = `${folder}/${base}.md`;
        const same = async (path: string): Promise<boolean> => {
            const existing = this.app.vault.getFileByPath(path);
            return !!existing && (await this.app.vault.read(existing)).includes(`amap_id: ${JSON.stringify(place.id)}\n`);
        };
        if (this.app.vault.getAbstractFileByPath(path) && !await same(path)) path = `${folder}/${base}-${safeName(place.id)}.md`;
        if (this.app.vault.getAbstractFileByPath(path)) {
            if (!await same(path)) throw new Error('同名地点已存在，请从已有地点中选择或调整名称。');
        } else {
            await ensureFolder(this.app.vault, folder);
            this.guard('places')();
            file = await this.app.vault.create(path, `---\ncoordinates: ${JSON.stringify(place.coordinates.map(String))}\ncoordinate_system: WGS84\namap_id: ${JSON.stringify(place.id)}\namap_location: ${JSON.stringify(place.gcj02)}\naddress: ${JSON.stringify(place.address)}\ndistrict: ${JSON.stringify(place.district)}\nicon: map-pin\ncolor: "#06b6d4"\n---\n`);
        }
        return path.replace(/\.md$/, '');
    }
}
