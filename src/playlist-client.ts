import { pageGuard } from './pagination';
import type { RequestUrlParam } from 'obsidian';
import { isRecord, isUnknownArray } from './validation';

export type PlaylistRequest = (options: RequestUrlParam) => Promise<{ status: number; json?: unknown; text?: string }>;

export interface PlaylistEpisode {
    number: number;
    name?: string;
    date?: string;
}

export interface PlaylistResult {
    provider: 'bilibili' | 'youtube';
    id: string;
    key: string;
    title: string;
    url: string;
    episodes: PlaylistEpisode[];
}

const text = (value: unknown): string => typeof value === 'string' ? value.trim() : '';

function parseBilibiliId(raw: string): { bvid?: string; aid?: string } | null {
    const trimmed = raw.trim();
    const bv = /\b(BV[0-9A-Za-z]{10})\b/.exec(trimmed)?.[1];
    if (bv) return { bvid: bv };
    const av = /(?:^|\/|\b)av(\d+)\b/i.exec(trimmed)?.[1];
    if (av) return { aid: av };
    return null;
}

function parseYouTubePlaylistId(raw: string): string | null {
    const trimmed = raw.trim();
    if (/^(?:PL|OLAK5uy_|UU|LL|FL|RD|WL)[A-Za-z0-9_-]{10,}$/.test(trimmed)) return trimmed;
    try {
        const parsed = new URL(trimmed);
        if (!/(^|\.)(?:youtube\.com|youtu\.be)$/i.test(parsed.hostname)) return null;
        const list = parsed.searchParams.get('list')?.trim();
        return list && /^[A-Za-z0-9_-]{10,}$/.test(list) ? list : null;
    } catch {
        return null;
    }
}

function extractBalancedJson(source: string, marker: string): unknown {
    const index = source.indexOf(marker);
    if (index < 0) return null;
    const start = source.indexOf('{', index + marker.length);
    if (start < 0) return null;
    let depth = 0, inString = false, escaped = false;
    for (let i = start; i < source.length; i++) {
        const ch = source[i];
        if (inString) {
            if (escaped) escaped = false;
            else if (ch === '\\') escaped = true;
            else if (ch === '"') inString = false;
            continue;
        }
        if (ch === '"') inString = true;
        else if (ch === '{') depth++;
        else if (ch === '}') {
            depth--;
            if (depth === 0) {
                try { return JSON.parse(source.slice(start, i + 1)); }
                catch { return null; }
            }
        }
    }
    return null;
}

function collectYouTubeRenderers(node: unknown, titles: string[]): void {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
        for (const item of node) collectYouTubeRenderers(item, titles);
        return;
    }
    const obj = node as Record<string, unknown>;
    if (isRecord(obj.playlistVideoRenderer)) {
        const renderer = obj.playlistVideoRenderer;
        const titleObj = isRecord(renderer.title) ? renderer.title : null;
        const runs = titleObj && isUnknownArray(titleObj.runs) ? titleObj.runs : null;
        const runText = runs?.map(r => isRecord(r) ? text(r.text) : '').join('').trim() ?? '';
        const name = runText || text(titleObj?.simpleText);
        if (name) titles.push(name);
    }
    for (const value of Object.values(obj)) {
        if (value && typeof value === 'object') collectYouTubeRenderers(value, titles);
    }
}

function extractYouTubePlaylistTitle(data: unknown): string {
    if (!isRecord(data)) return '';
    const meta = isRecord(data.metadata) && isRecord(data.metadata.playlistMetadataRenderer)
        ? text(data.metadata.playlistMetadataRenderer.title) : '';
    if (meta) return meta;
    const header = isRecord(data.header) && isRecord(data.header.playlistHeaderRenderer)
        ? data.header.playlistHeaderRenderer : null;
    const titleObj = header && isRecord(header.title) ? header.title : null;
    return text(titleObj?.simpleText);
}

export function createPlaylistClient(requestUrl: PlaylistRequest) {
    async function fetchBilibili(id: { bvid?: string; aid?: string }): Promise<PlaylistResult> {
        const query = id.bvid ? `bvid=${encodeURIComponent(id.bvid)}` : `aid=${encodeURIComponent(id.aid!)}`;
        const headers = { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.bilibili.com/' };
        const response = await requestUrl({
            url: `https://api.bilibili.com/x/web-interface/view?${query}`,
            headers,
            throw: false,
        }).catch(() => {
            throw new Error('无法连接 Bilibili，请检查网络后重试。');
        });
        if (response.status !== 200) throw new Error(`Bilibili 请求失败：HTTP ${response.status}。`);
        const payload = isRecord(response.json) ? response.json : null;
        if (!payload || payload.code !== 0 || !isRecord(payload.data)) {
            throw new Error(`Bilibili 未返回视频信息${text(payload?.message) ? `：${text(payload?.message)}` : '。'}`);
        }
        const data = payload.data;
        const bvid = text(data.bvid) || id.bvid || `av${id.aid}`;
        const videoTitle = text(data.title) || bvid;
        const pages = isUnknownArray(data.pages) ? data.pages.filter(isRecord) : [];
        const season = isRecord(data.ugc_season) ? data.ugc_season : null;
        if (pages.length <= 1 && season && isUnknownArray(season.sections)) {
            const seasonEpisodes: PlaylistEpisode[] = [];
            for (const section of season.sections) {
                if (!isRecord(section) || !isUnknownArray(section.episodes)) continue;
                for (const ep of section.episodes) {
                    if (!isRecord(ep)) continue;
                    seasonEpisodes.push({ number: seasonEpisodes.length + 1, name: text(ep.title) });
                }
            }
            if (seasonEpisodes.length > 0) {
                const seasonId = typeof season.id === 'number' || typeof season.id === 'string' ? String(season.id) : bvid;
                return {
                    provider: 'bilibili',
                    id: bvid,
                    key: `bilibili:season:${seasonId}`,
                    title: text(season.title) || videoTitle,
                    url: `https://www.bilibili.com/video/${bvid}`,
                    episodes: seasonEpisodes,
                };
            }
        }
        if (pages.length > 0) {
            const episodes: PlaylistEpisode[] = pages.map((page, index) => ({
                number: typeof page.page === 'number' && Number.isSafeInteger(page.page) && page.page > 0 ? page.page : index + 1,
                name: text(page.part) || `P${index + 1}`,
            }));
            return {
                provider: 'bilibili',
                id: bvid,
                key: `bilibili:${bvid}`,
                title: videoTitle,
                url: `https://www.bilibili.com/video/${bvid}`,
                episodes,
            };
        }
        throw new Error('未在 Bilibili 视频中找到分 P 或合集列表。');
    }

    async function fetchYouTubeWithKey(listId: string, apiKey: string): Promise<PlaylistResult> {
        const metaRes = await requestUrl({
            url: `https://www.googleapis.com/youtube/v3/playlists?${new URLSearchParams({ part: 'snippet', id: listId, key: apiKey }).toString()}`,
            throw: false,
        }).catch(() => {
            throw new Error('无法连接 YouTube API，请检查网络或代理后重试。');
        });
        if (metaRes.status === 400 || metaRes.status === 403) {
            throw new Error(`YouTube API Key 无效或配额不足（HTTP ${metaRes.status}），请检查设置或清空 Key 使用免 Key 解析。`);
        }
        if (metaRes.status !== 200) throw new Error(`YouTube API 请求失败：HTTP ${metaRes.status}。`);
        const metaData = isRecord(metaRes.json) ? metaRes.json : null;
        const metaItems = metaData && isUnknownArray(metaData.items) ? metaData.items : [];
        const firstSnippet = isRecord(metaItems[0]) && isRecord(metaItems[0].snippet) ? metaItems[0].snippet : null;
        const title = text(firstSnippet?.title) || listId;

        const episodes: PlaylistEpisode[] = [];
        let pageToken = '';
        const advance = pageGuard(20);
        const seen = new Set<string>();
        for (;;) {
            const params = new URLSearchParams({ part: 'id,snippet', maxResults: '50', playlistId: listId, key: apiKey });
            if (pageToken) params.set('pageToken', pageToken);
            const res = await requestUrl({
                url: `https://www.googleapis.com/youtube/v3/playlistItems?${params.toString()}`,
                throw: false,
            }).catch(() => {
                throw new Error('无法连接 YouTube API，请检查网络或代理后重试。');
            });
            if (res.status !== 200) throw new Error(`YouTube 播放列表请求失败：HTTP ${res.status}。`);
            const data = isRecord(res.json) ? res.json : null;
            const items = data && isUnknownArray(data.items) ? data.items : null;
            if (!items) throw new Error('YouTube API 返回格式无效。');
            for (const item of items) {
                const snippet = isRecord(item) && isRecord(item.snippet) ? item.snippet : null;
                if (!snippet || !isRecord(item)) throw new Error('YouTube 播放列表返回格式无效。');
                const id = text(item.id);
                if (id && seen.has(id)) continue;
                if (id) seen.add(id);
                const name = text(snippet.title);
                const date = text(snippet.publishedAt).slice(0, 10);
                episodes.push({ number: episodes.length + 1, name: name || `Episode ${episodes.length + 1}`, date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined });
            }
            pageToken = text(data?.nextPageToken);
            if (!pageToken) break;
            advance(pageToken, items.length);
        }
        if (!episodes.length) throw new Error('未在 YouTube 播放列表中找到视频，请确认列表为公开或不公开可见。');
        return {
            provider: 'youtube',
            id: listId,
            key: `youtube:${listId}`,
            title,
            url: `https://www.youtube.com/playlist?list=${listId}`,
            episodes,
        };
    }

    async function fetchYouTubeKeyless(listId: string): Promise<PlaylistResult> {
        const response = await requestUrl({
            url: `https://www.youtube.com/playlist?list=${encodeURIComponent(listId)}&hl=zh-CN`,
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' },
            throw: false,
        }).catch(() => {
            throw new Error('无法连接 YouTube，请检查网络或代理后重试。');
        });
        if (response.status !== 200) throw new Error(`YouTube 页面请求失败：HTTP ${response.status}。`);
        const html = typeof response.text === 'string' ? response.text : '';
        const data = extractBalancedJson(html, 'var ytInitialData =') ?? extractBalancedJson(html, 'window["ytInitialData"] =');
        if (!data) throw new Error('无法解析 YouTube 播放列表页面，可在服务连接中填写 YouTube API Key 后重试。');
        const titles: string[] = [];
        collectYouTubeRenderers(data, titles);
        if (!titles.length) throw new Error('未在 YouTube 播放列表中找到视频，请确认链接有效或填写 YouTube API Key。');
        const title = extractYouTubePlaylistTitle(data) || listId;
        return {
            provider: 'youtube',
            id: listId,
            key: `youtube:${listId}`,
            title,
            url: `https://www.youtube.com/playlist?list=${listId}`,
            episodes: titles.map((name, index) => ({ number: index + 1, name })),
        };
    }

    async function fetchPlaylist(inputUrl: string, youtubeApiKey = ''): Promise<PlaylistResult> {
        const trimmed = inputUrl.trim();
        if (!trimmed) throw new Error('请输入 Bilibili 视频/合集链接或 YouTube 播放列表链接。');
        const bili = parseBilibiliId(trimmed);
        if (bili) return fetchBilibili(bili);
        const ytList = parseYouTubePlaylistId(trimmed);
        if (ytList) {
            const key = youtubeApiKey.trim();
            return key ? fetchYouTubeWithKey(ytList, key) : fetchYouTubeKeyless(ytList);
        }
        throw new Error('暂仅支持 Bilibili 视频/合集链接（BV/av）或 YouTube 播放列表链接（含 list= 参数）。');
    }

    return { fetchPlaylist };
}
