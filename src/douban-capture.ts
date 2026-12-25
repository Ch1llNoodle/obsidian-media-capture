import { stripBookEditionSuffix } from './book-title';
import { markdownText } from './markdown';
import { request as send } from './request';
import { type App, type TFile, type RequestUrlParam } from 'obsidian';
import { checkPage, doubanCover, doubanRequest, loginError, screenType, validateDoubanLogin, type DoubanCookieRefresher } from './douban-item';
import { mergeDoubanCookies } from './douban-auth';
import { cacheCover } from './covers';
import { decode } from './metadata-helpers';
import { ensureFolder } from './storage';
export interface DoubanEntry { id: string; url: string; title: string; originalTitle?: string; date: string; image: string; author?: string; state?: string; label?: string; cover?: string }
export interface OldRow { image?: string; title?: string; line: string }
export type DoubanSyncKind = 'book' | 'movie' | 'teleplay' | 'music' | 'theater' | 'game';
export interface DoubanSyncOptions { kind: DoubanSyncKind; path: string; catalogs: {path: string; type?: string}[]; imageFolder: string; cookie?: string; stripBookEditionSuffix?: boolean; includeBookCredits?: boolean; onProgress?: (message: string) => void; onCookieRefresh?: DoubanCookieRefresher }

const ITEM_SHOW_SPLIT = /<div\b[^>]*\bclass=["'](?:[^"']*\s)?item-show(?:\s[^"']*)?["'][^>]*>/i;
const GRID_ITEM_SPLIT = /<(?:div|li)\b[^>]*\bclass=["'](?:[^"']*\s)?(?:item|subject-item)(?:\s[^"']*)?["'][^>]*>/i;
const GAME_ITEM_SPLIT = /<li\b[^>]*>/i;
const SUBJECT_URL_RE = /https:\/\/(?:movie|book|music)\.douban\.com\/subject\/(\d+)\//;
const DRAMA_URL_RE = /https:\/\/www\.douban\.com\/location\/drama\/(\d+)\//;
const GAME_URL_RE = /https:\/\/www\.douban\.com\/game\/(\d+)\//;
const SUBJECT_ANCHOR_RE = /<a\b[^>]*href="https:\/\/(?:book|movie|music)\.douban\.com\/subject\/\d+\/(?:\?[^"]*)?"[^>]*>\s*([^<]+?)\s*<\/a>/;
const DRAMA_ANCHOR_RE = /<a\b[^>]*href="https:\/\/www\.douban\.com\/location\/drama\/\d+\/(?:\?[^"]*)?"[^>]*>\s*([^<]+?)\s*<\/a>/;
const GAME_ANCHOR_RE = /<a\b[^>]*href="https:\/\/www\.douban\.com\/game\/\d+\/(?:\?[^"]*)?"[^>]*>\s*([^<]+?)\s*<\/a>/;
const GAME_TITLE_RE = /<div\b[^>]*\bclass=["'][^"']*\bgame-title\b[^"']*["'][^>]*>[\s\S]*?<a\b[^>]*>([\s\S]*?)<\/a>/i;

function gameListRegion(html: string): string {
    const clean = html.replace(/<script\b[\s\S]*?<\/script>/gi, '');
    return clean.match(/<div\b[^>]*\bclass=["'][^"']*\bgame-list\b[^"']*["'][^>]*>[\s\S]*?<ul\b[^>]*>([\s\S]*?)<\/ul>/i)?.[1]
        ?? clean;
}

function parseBookAuthor(block: string): string {
    const pub = /<(?:div|li)\b[^>]*\bclass=["'][^"']*\b(?:pub|intro)\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|li)>/i.exec(block)?.[1];
    if (!pub) return '';
    const cleaned = decode(pub.replace(/<[^>]*>/g, '').trim()).replace(/\s+/g, ' ');
    const first = cleaned.split('/')[0]?.trim() ?? '';
    return first;
}

function parse(html: string, mode: 'grid' | 'list' = 'grid', kind: DoubanSyncKind = 'book'): { rows: DoubanEntry[]; missing: string[] } {
    const isTheater = kind === 'theater';
    const isGame = kind === 'game';
    const source = isGame ? gameListRegion(html) : html;
    const splitter = isGame ? GAME_ITEM_SPLIT : (mode === 'list' && ITEM_SHOW_SPLIT.test(source) ? ITEM_SHOW_SPLIT : GRID_ITEM_SPLIT);
    const urlRe = isTheater ? DRAMA_URL_RE : isGame ? GAME_URL_RE : SUBJECT_URL_RE;
    const anchorRe = isTheater ? DRAMA_ANCHOR_RE : isGame ? GAME_ANCHOR_RE : SUBJECT_ANCHOR_RE;
    const missing: string[] = [];
    const rows = source.split(splitter).slice(1).flatMap(block => {
        const urlMatch = block.match(urlRe);
        const url = urlMatch?.[0];
        const id = urlMatch?.[1] ?? '';
        const title = (isGame ? block.match(GAME_TITLE_RE)?.[1] : undefined)
            ?? block.match(/<em>([\s\S]*?)<\/em>/)?.[1]
            ?? block.match(/<a[^>]+title="([^"]+)"/)?.[1]
            ?? block.match(anchorRe)?.[1];
        const date = block.match(/class="[^"]*\bdate\b[^"]*"[^>]*>\s*(?:(?:读过|在读|想读|看过|在看|想看|听过|在听|想听|玩过|在玩|想玩)\s*[:：]?\s*)?(\d{4}-\d{2}-\d{2})/)?.[1];
        const image = block.match(/<img[^>]+src="([^"]+)"/)?.[1];
        if (!url || !title || !date) {
            const fields = [!url && '作品链接', !title && '标题', !date && '标记日期'].filter(Boolean);
            missing.push(`${id || '无编号条目'} 缺${fields.join('、')}`);
            return [];
        }
        const author = kind === 'book' ? parseBookAuthor(block) : '';
        return [{ id, url, title: decode(title.replace(/<[^>]*>/g, "").trim()),
            date, image: image ? decode(image) : "", ...(author ? { author } : {}) }];
    });
    return { rows, missing };
}

function collectionCount(html: string, kind: DoubanSyncKind): number | null {
    const title = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "";
    const titleCount = title.match(/\((\d+)\)/)?.[1];
    if (titleCount != null) return Number(titleCount);
    if (kind === 'theater' || kind === 'game') {
        const heading = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? "";
        const headingCount = heading.match(/\((\d+)\)/)?.[1];
        if (headingCount != null) return Number(headingCount);
        const subjectNum = /<span\b[^>]*class=["'][^"']*\bsubject-num\b[^"']*["'][^>]*>[^<]*\/\s*(?:&nbsp;\s*)*(\d+)\s*<\/span>/i.exec(html)?.[1];
        if (subjectNum != null) return Number(subjectNum);
        const paginatorCount = /<span\b[^>]*class=["'][^"']*\bcount\b[^"']*["'][^>]*>\s*\(共(\d+)个\)\s*<\/span>/i.exec(html)?.[1];
        if (paginatorCount != null) return Number(paginatorCount);
    }
    return null;
}

function isLoggedOutDoubanPage(html: string): boolean {
    return /class=["'][^"']*\bnav-login\b[^"']*["']/i.test(html) && !/class=["'][^"']*\bnav-user-account\b[^"']*["']/i.test(html);
}

function unparsedSubjectIds(html: string, sourceDomain: string, parsedIds: Set<string>, kind: DoubanSyncKind = 'book'): string[] {
    const isTheater = kind === 'theater';
    const isGame = kind === 'game';
    const listRegion = isGame
        ? gameListRegion(html)
        : html.match(/<ul\b[^>]*\bclass=["'][^"']*\b(?:interest-list|list-view)\b[^"']*["'][^>]*>([\s\S]*?)<\/ul>/i)?.[1]
            ?? html.match(/<div\b[^>]*\bclass=["'][^"']*\bgrid-view\b[^"']*["'][^>]*>([\s\S]*?)<div\b[^>]*\bclass=["'][^"']*\bpaginator\b/i)?.[1]
            ?? (isTheater ? html.match(/<div\b[^>]*\bclass=["'][^"']*\bgrid-view\b[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*(?:<div\b[^>]*\bclass=["'][^"']*\baside\b|$)/i)?.[1] : undefined)
            ?? '';
    if (!listRegion) return [];
    const pattern = isTheater
        ? /https:\/\/www\.douban\.com\/location\/drama\/(\d+)\//g
        : isGame
            ? /https:\/\/www\.douban\.com\/game\/(\d+)\//g
            : new RegExp(`https://${sourceDomain}\\.douban\\.com/subject/(\\d+)/`, 'g');
    const found = new Set<string>();
    for (const match of listRegion.matchAll(pattern)) {
        if (match[1] && !parsedIds.has(match[1])) found.add(match[1]);
    }
    return [...found];
}

export async function collectDouban(app: App, options: DoubanSyncOptions, active: () => void) {
    active();
    const { kind, cookie = '' } = options;
    if (!['book', 'movie', 'teleplay', 'music', 'theater', 'game'].includes(kind)) throw new Error('Invalid Douban kind.');
    const isScreen = kind === 'movie' || kind === 'teleplay';
    const isTheater = kind === 'theater';
    const isGame = kind === 'game';
    const sourceDomain = isScreen ? 'movie' : kind;
    const states = isTheater ? ['collect', 'wish'] : ['collect', 'do', 'wish'];
    const notePath = options.path;
    let activeCookie = cookie;
    const applyCookieRefresh = async (headers: Record<string, string> | undefined) => {
        const refreshed = mergeDoubanCookies(activeCookie, headers);
        if (!refreshed) return;
        activeCookie = refreshed;
        await options.onCookieRefresh?.(refreshed);
    };
    const userId = await validateDoubanLogin(activeCookie, active, async refreshed => {
        activeCookie = refreshed;
        await options.onCookieRefresh?.(refreshed);
    });
    active();
    const pageUrl = (state: string, start: number, mode: 'grid' | 'list') => isTheater
        ? `https://www.douban.com/location/people/${userId}/drama/${state}?start=${start}&sort=time&rating=all&filter=all&mode=${mode}`
        : isGame
            ? `https://www.douban.com/people/${userId}/games?action=${state}&start=${start}`
            : `https://${sourceDomain}.douban.com/people/${userId}/${state}?start=${start}&sort=time&rating=all&filter=all&mode=${mode}`;
    const requireFile = (path: string): TFile => { const file = app.vault.getFileByPath(path); if (!file) throw new Error(`找不到记录页：${path}`); return file; };
    const file = requireFile(notePath);
    const requestAuthed = async (url: string) => {
        active();
        const response = await doubanRequest(url, activeCookie, active);
        active();
        return response;
    };
    const requestPublic = async (parameters: RequestUrlParam) => { active(); const response = await send(parameters, active); active(); return response; };
        const before = await app.vault.read(file);
        const begin = "<!-- douban:start -->", end = "<!-- douban:end -->";
        if (!before.includes(begin) || !before.includes(end)) throw new Error("记录页缺少同步区域标记。");
        const oldRows = new Map<string, OldRow>();
        const typeCache = new Map<string, string>();
        const catalogs = options.catalogs;
        const oldUrlRe = isTheater ? DRAMA_URL_RE : isGame ? GAME_URL_RE : SUBJECT_URL_RE;
        const oldTitleRe = isTheater
            ? /(?:^|\s)\[((?:\\.|[^\]])+)\]\(<https:\/\/www\.douban\.com\/location\/drama\//
            : isGame
                ? /(?:^|\s)\[((?:\\.|[^\]])+)\]\(<https:\/\/www\.douban\.com\/game\//
                : /(?:^|\s)\[((?:\\.|[^\]])+)\]\(<https:\/\/(?:book|movie|music)\.douban\.com\/subject\//;
        for (const catalogConfig of catalogs) {
            const catalogPath = catalogConfig.path;
            const catalog = app.vault.getFileByPath(catalogPath);
            if (!catalog) continue;
            const text = catalogPath === notePath ? before : await app.vault.read(catalog);
            for (const line of text.split(/\r?\n/)) {
                if (oldUrlRe === SUBJECT_URL_RE && !line.includes(`https://${sourceDomain}.douban.com/subject/`)) continue;
                const id = oldUrlRe.exec(line)?.[1];
                const image = /!\[(?:cover)?\|24\]\(<([^>]+)>\)/.exec(line)?.[1];
                const title = oldTitleRe.exec(line)?.[1];
                if (!id) continue;
                oldRows.set(id, { image, title, line });
                if (isScreen) {
                    const savedType = /<!--\s*douban-type:\s*(movie|teleplay)\s*-->/.exec(line)?.[1];
                    typeCache.set(id, savedType ?? (catalogConfig.type ?? "movie"));
                }
            }
        }

        let entries: DoubanEntry[] = [];
        for (const state of states) {
            let total = 1;
            for (let start = 0; start < total; start += 15) {
                options.onProgress?.(`同步 ${state} · ${start}…`);
                const response = await requestAuthed(pageUrl(state, start, 'grid'));
                checkPage(response.status, response.text);
                if (isLoggedOutDoubanPage(response.text)) throw loginError();
                await applyCookieRefresh(response.headers);
                const count = collectionCount(response.text, kind);
                if (count == null) throw new Error("豆瓣登录失效或列表结构变化，原记录已保留。");
                total = count;
                const expected = Math.min(15, total - start);
                const grid = parse(response.text, 'grid', kind);
                let rows = grid.rows;
                let extraGridIds: string[] = [];
                let pageAccepted = rows.length === expected;
                if (total > start && rows.length < expected) {
                    extraGridIds = unparsedSubjectIds(response.text, sourceDomain, new Set(rows.map(row => row.id)), kind);
                    const fallback = isGame ? null : await requestAuthed(pageUrl(state, start, 'list')).catch(() => null);
                    active();
                    if (fallback) {
                        checkPage(fallback.status, fallback.text);
                        if (isLoggedOutDoubanPage(fallback.text)) throw loginError();
                        await applyCookieRefresh(fallback.headers);
                        const list = parse(fallback.text, 'list', kind);
                        const altIds = new Set(list.rows.map(row => row.id));
                        const coversGrid = altIds.size === list.rows.length && rows.every(row => altIds.has(row.id));
                        if (coversGrid && list.rows.length === expected) {
                            const gridById = new Map(rows.map(row => [row.id, row]));
                            rows = list.rows.map(row => {
                                const prev = gridById.get(row.id);
                                const author = row.author || prev?.author;
                                return { ...row, image: row.image || prev?.image || "", ...(author ? { author } : {}) };
                            });
                            pageAccepted = true;
                        } else if (coversGrid && rows.length > 0 && list.rows.length === rows.length && !grid.missing.length && !list.missing.length && !extraGridIds.length) {
                            pageAccepted = true;
                        }
                    }
                }
                if (total > start && !pageAccepted) {
                    const unparsedDetail = extraGridIds.length ? `，页面中另有未解析条目 ${extraGridIds.join('、')}` : '';
                    const detail = ` 网格条目 ${rows.length + grid.missing.length} 个${grid.missing.length ? `，${grid.missing.join('；')}` : '，其余条目未出现在可识别的网格结构中'}${unparsedDetail}。`;
                    throw new Error(`豆瓣分页记录不完整（${state}，第 ${Math.floor(start / 15) + 1} 页，应有 ${expected} 条，识别到 ${rows.length} 条）。${detail}原记录已保留。`);
                }
                entries.push(...rows.map(row => ({ ...row, state })));
                await new Promise(resolve => window.setTimeout(resolve, 900));
            }
        }
        if (new Set(entries.map(row => row.id)).size !== entries.length) throw new Error("豆瓣列表存在重复记录，原记录已保留。");
        const unclassifiedIds: string[] = [];
        if (isScreen) {
            for (const [index, row] of entries.entries()) {
                if (typeCache.has(row.id)) continue;
                options.onProgress?.(`识别电影/电视剧 ${index + 1}/${entries.length}…`);
                const subject = await requestAuthed(row.url);
                if (subject.status !== 404) {
                    checkPage(subject.status, subject.text);
                    await applyCookieRefresh(subject.headers);
                }
                let type = screenType(subject.text);
                if (!type) {
                    const mobile = await requestPublic({
                        url: `https://m.douban.com/movie/subject/${row.id}/?from=subject-page`,
                        headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile Safari/604.1" },
                        throw: false
                    }).catch(() => null);
                    active();
                    if (mobile?.status === 200) {
                        checkPage(mobile.status, mobile.text);
                        const title = /<title[^>]*>([^<]*)<\/title>/i.exec(mobile.text)?.[1] ?? "";
                        const category = /-\s*(电视剧|电影)\s*-\s*豆瓣\s*$/.exec(title)?.[1];
                        if (category) type = category === "电视剧" ? "teleplay" : "movie";
                    }
                }
                if (type) typeCache.set(row.id, type);
                else unclassifiedIds.push(row.id);
                await new Promise(resolve => window.setTimeout(resolve, 900));
            }
            entries = entries.filter(row => typeCache.get(row.id) === kind);
        }

        active();
        await ensureFolder(app.vault, options.imageFolder);
        let remoteCovers = 0;
        const stripEdition = kind === 'book' && options.stripBookEditionSuffix === true;
        const keepCredits = kind === 'book' && options.includeBookCredits === true;
        for (const [index, row] of entries.entries()) {
            options.onProgress?.(`整理封面 ${index + 1}/${entries.length}…`);
            if (!keepCredits) delete row.author;
            if (stripEdition) {
                row.originalTitle = row.title;
                row.title = stripBookEditionSuffix(row.title);
            }
            const old = oldRows.get(row.id);
            if (old?.title && old.title !== markdownText(row.originalTitle ?? row.title)) row.label = old.title;
            else row.label = markdownText(row.title);
            if (old?.image && app.vault.getFileByPath(old.image)) { row.cover = old.image; continue; }
            row.cover = doubanCover(row.image);
            if (!row.cover) continue;
            try {
                row.cover = await cacheCover(app, row.cover, options.imageFolder, row.title, [], [], active);
            } catch { remoteCovers++; }
        }


    return { entries, oldRows, remoteCovers, unclassifiedIds };
}
