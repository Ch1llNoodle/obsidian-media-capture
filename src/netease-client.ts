import type { RequestUrlParam, RequestUrlResponse } from 'obsidian';
import { isRecord, isUnknownArray } from './validation';
import { NETEASE_USER_AGENT, weapiPost } from './netease-auth';
import { t } from './i18n';

export const NETEASE_ACCOUNT_URL = 'https://music.163.com/weapi/w/nuser/account/get';
export const NETEASE_SONG_DETAIL_URL = 'https://music.163.com/weapi/v3/song/detail';
export const NETEASE_SONG_URL_V1 = 'https://music.163.com/weapi/song/enhance/player/url/v1';

const NETEASE_SONG_HOSTS = new Set(['music.163.com', 'y.music.163.com']);
const NETEASE_SHORT_HOSTS = new Set(['163cn.tv', '163cn.link']);

export type NeteaseQualityLevel = 'standard' | 'higher' | 'exhigh' | 'lossless';

export interface NeteaseAccountInfo {
    userId: string;
    nickname: string;
    vipType: number;
    isVip: boolean;
}

export interface NeteaseSongInfo {
    id: string;
    url: string;
    title: string;
    artists: string[];
    artistText: string;
    album: string;
    cover: string;
    durationMs: number;
    fee: number;
}

export interface NeteaseSongStream {
    id: string;
    url: string;
    level: string;
    type: string;
    br: number;
    durationMs: number;
    isTrial: boolean;
    freeTrialInfo: { start: number; end: number } | null;
}

export type ParsedNeteaseInput =
    | { kind: 'id'; id: string }
    | { kind: 'short'; url: string };

type RequestAdapter = (options: RequestUrlParam) => Promise<RequestUrlResponse>;

function extractUrlCandidate(raw: string): string {
    const trimmed = String(raw ?? '').trim();
    const markdown = /\[[^\]]*\]\((<?https?:\/\/[^)\s>]+>?)\)/.exec(trimmed)?.[1];
    if (markdown) return markdown.replace(/^<|>$/g, '');
    const bare = /https?:\/\/[^\s"'<>()]+/i.exec(trimmed)?.[0];
    return bare ?? trimmed;
}

function parseSongIdFromUrl(parsed: URL): string | null {
    const queryId = parsed.searchParams.get('id')?.trim();
    if (queryId && /^\d+$/.test(queryId) && /(?:^|\/)song\/?$/i.test(parsed.pathname)) return queryId;
    const pathId = /^\/(?:m\/)?song\/(\d+)\/?$/i.exec(parsed.pathname)?.[1];
    if (pathId) return pathId;
    if (parsed.hash) {
        const hashPath = parsed.hash.replace(/^#/, '');
        const hashQuery = /\/?song\?([^#]+)/i.exec(hashPath)?.[1];
        if (hashQuery) {
            const id = new URLSearchParams(hashQuery).get('id')?.trim();
            if (id && /^\d+$/.test(id)) return id;
        }
        const hashPathId = /^\/?song\/(\d+)\/?$/i.exec(hashPath)?.[1];
        if (hashPathId) return hashPathId;
    }
    return null;
}

export function parseNeteaseSongInput(raw: string): ParsedNeteaseInput {
    const trimmed = String(raw ?? '').trim();
    if (/^\d{4,16}$/.test(trimmed)) return { kind: 'id', id: trimmed };
    const candidate = extractUrlCandidate(trimmed);
    let parsed: URL;
    try {
        parsed = new URL(candidate);
    } catch {
        throw new Error(t('请输入有效的网易云音乐单曲链接或歌曲 ID。'));
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error(t('请输入有效的网易云音乐单曲链接或歌曲 ID。'));
    }
    const host = parsed.hostname.toLowerCase();
    if (NETEASE_SONG_HOSTS.has(host)) {
        const id = parseSongIdFromUrl(parsed);
        if (!id) throw new Error(t('未在网易云链接中识别到单曲 ID。'));
        return { kind: 'id', id };
    }
    if (NETEASE_SHORT_HOSTS.has(host)) {
        return { kind: 'short', url: `https://${host}${parsed.pathname}${parsed.search}` };
    }
    throw new Error(t('仅支持网易云音乐单曲链接（music.163.com / 163cn.tv）。'));
}

function normalizeAudioUrl(url: string): string {
    const trimmed = url.trim();
    if (!trimmed) return '';
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' && parsed.hostname.toLowerCase().endsWith('.music.126.net')) {
            parsed.protocol = 'https:';
            return parsed.toString();
        }
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
        return '';
    } catch {
        return '';
    }
}

function normalizeCoverUrl(url: unknown): string {
    if (typeof url !== 'string' || !url.trim()) return '';
    try {
        const parsed = new URL(url.trim());
        if (parsed.protocol === 'http:') parsed.protocol = 'https:';
        return parsed.protocol === 'https:' ? parsed.toString() : '';
    } catch {
        return '';
    }
}

function responseHeader(headers: Record<string, string> | undefined, name: string): string {
    if (!headers) return '';
    const lower = name.toLowerCase();
    for (const [key, value] of Object.entries(headers)) {
        if (key.toLowerCase() === lower && typeof value === 'string') return value.trim();
    }
    return '';
}

function parseJsonBody(response: RequestUrlResponse): Record<string, unknown> {
    let data: unknown;
    try {
        data = response.json;
    } catch {
        throw new Error(t('网易云音乐返回数据格式异常，请稍后重试。'));
    }
    if (!isRecord(data)) throw new Error(t('网易云音乐返回数据格式异常，请稍后重试。'));
    return data;
}

export function createNeteaseClient(send: RequestAdapter) {
    async function resolveSongId(input: string): Promise<string> {
        const parsed = parseNeteaseSongInput(input);
        if (parsed.kind === 'id') return parsed.id;
        let current = parsed.url;
        for (let hop = 0; hop < 3; hop++) {
            const response = await send({
                url: current,
                method: 'GET',
                headers: { 'User-Agent': NETEASE_USER_AGENT },
                throw: false,
            });
            const location = responseHeader(response.headers, 'location');
            if (location) {
                const resolved = new URL(location, current).toString();
                const next = parseNeteaseSongInput(resolved);
                if (next.kind === 'id') return next.id;
                current = next.url;
                continue;
            }
            const text = typeof response.text === 'string' ? response.text : '';
            const match = /https?:\/\/(?:y\.)?music\.163\.com\/(?:#\/|m\/)?song(?:\?[^"'<>\s]*?\bid=|\/)(\d+)/i.exec(text);
            if (match?.[1]) return match[1];
            const idMatch = /\bsong\?id=(\d+)/i.exec(text) ?? /orpheus:\/\/song\/(\d+)/i.exec(text);
            if (idMatch?.[1]) return idMatch[1];
            break;
        }
        throw new Error(t('无法从网易云短链解析单曲 ID，请粘贴完整单曲链接。'));
    }

    async function validateNeteaseLogin(cookie: string): Promise<NeteaseAccountInfo> {
        const trimmed = cookie.trim();
        if (!trimmed) throw new Error(t('请先在服务连接中扫码登录网易云音乐。'));
        const response = await weapiPost(NETEASE_ACCOUNT_URL, {}, trimmed, send);
        if (response.status < 200 || response.status >= 300) {
            throw new Error(t('网易云音乐登录校验失败：HTTP {0}。', response.status));
        }
        const data = parseJsonBody(response);
        const account = isRecord(data.account) ? data.account : null;
        const profile = isRecord(data.profile) ? data.profile : null;
        const rawId = account?.id;
        const userId = typeof rawId === 'number' && Number.isSafeInteger(rawId) && rawId > 0
            ? String(rawId)
            : typeof rawId === 'string' && /^\d+$/.test(rawId) ? rawId : '';
        if (!userId || account?.anonimousUser === true) {
            throw new Error(t('网易云音乐登录已失效，请重新扫码登录。'));
        }
        const nickname = typeof profile?.nickname === 'string' ? profile.nickname.trim() : '';
        const vipType = typeof account?.vipType === 'number' && Number.isFinite(account.vipType)
            ? account.vipType
            : typeof profile?.vipType === 'number' && Number.isFinite(profile.vipType) ? profile.vipType : 0;
        return { userId, nickname, vipType, isVip: vipType > 0 };
    }

    async function fetchNeteaseSong(input: string, cookie = ''): Promise<NeteaseSongInfo> {
        const id = await resolveSongId(input);
        const numericId = Number(id);
        const response = await weapiPost(
            NETEASE_SONG_DETAIL_URL,
            { c: JSON.stringify([{ id: numericId }]) },
            cookie,
            send,
        );
        if (response.status < 200 || response.status >= 300) {
            throw new Error(t('获取网易云歌曲信息失败：HTTP {0}。', response.status));
        }
        const data = parseJsonBody(response);
        const songs = isUnknownArray(data.songs) ? data.songs : [];
        const song = songs.length && isRecord(songs[0]) ? songs[0] : null;
        const title = typeof song?.name === 'string' ? song.name.trim() : '';
        if (!song || !title) {
            throw new Error(t('未找到该网易云歌曲，请检查链接是否正确。'));
        }
        const rawArtists = isUnknownArray(song.ar) ? song.ar : [];
        const artists = rawArtists
            .map(item => (isRecord(item) && typeof item.name === 'string' ? item.name.trim() : ''))
            .filter(Boolean);
        const albumObj = isRecord(song.al) ? song.al : null;
        const album = typeof albumObj?.name === 'string' ? albumObj.name.trim() : '';
        const cover = normalizeCoverUrl(albumObj?.picUrl);
        const durationMs = typeof song.dt === 'number' && Number.isFinite(song.dt) && song.dt > 0 ? Math.round(song.dt) : 0;
        const fee = typeof song.fee === 'number' && Number.isFinite(song.fee) ? song.fee : 0;
        return {
            id,
            url: `https://music.163.com/song?id=${id}`,
            title,
            artists,
            artistText: artists.join(' / '),
            album,
            cover,
            durationMs,
            fee,
        };
    }

    async function requestStream(id: string, cookie: string, level: NeteaseQualityLevel): Promise<NeteaseSongStream | null> {
        const response = await weapiPost(
            NETEASE_SONG_URL_V1,
            { ids: JSON.stringify([Number(id)]), level, encodeType: 'mp3' },
            cookie,
            send,
        );
        if (response.status === 401 || response.status === 403) {
            throw new Error(t('网易云音乐登录已失效，请重新扫码登录。'));
        }
        if (response.status < 200 || response.status >= 300) {
            throw new Error(t('获取网易云播放地址失败：HTTP {0}。', response.status));
        }
        const data = parseJsonBody(response);
        if (data.code === 301) {
            throw new Error(t('网易云音乐登录已失效，请重新扫码登录。'));
        }
        const list = isUnknownArray(data.data) ? data.data : [];
        const entry = list.length && isRecord(list[0]) ? list[0] : null;
        const url = typeof entry?.url === 'string' ? normalizeAudioUrl(entry.url) : '';
        if (!entry || !url) return null;
        const rawTrial = isRecord(entry.freeTrialInfo) ? entry.freeTrialInfo : null;
        const freeTrialInfo = rawTrial
            && typeof rawTrial.start === 'number' && Number.isFinite(rawTrial.start)
            && typeof rawTrial.end === 'number' && Number.isFinite(rawTrial.end)
            ? { start: rawTrial.start, end: rawTrial.end }
            : null;
        return {
            id,
            url,
            level: typeof entry.level === 'string' && entry.level ? entry.level : level,
            type: typeof entry.type === 'string' ? entry.type.toLowerCase() : 'mp3',
            br: typeof entry.br === 'number' && Number.isFinite(entry.br) ? entry.br : 0,
            durationMs: typeof entry.time === 'number' && Number.isFinite(entry.time) && entry.time > 0 ? Math.round(entry.time) : 0,
            isTrial: Boolean(freeTrialInfo),
            freeTrialInfo,
        };
    }

    async function fetchNeteaseSongUrl(
        input: string,
        cookie: string,
        options: { level?: NeteaseQualityLevel } = {},
    ): Promise<NeteaseSongStream> {
        const trimmedCookie = cookie.trim();
        if (!trimmedCookie) throw new Error(t('请先在服务连接中扫码登录网易云音乐。'));
        const id = await resolveSongId(input);
        const requested: NeteaseQualityLevel = options.level ?? 'exhigh';
        let stream = await requestStream(id, trimmedCookie, requested);
        if (!stream && requested !== 'standard') {
            stream = await requestStream(id, trimmedCookie, 'standard');
        }
        if (!stream) {
            throw new Error(t('当前账号暂无该曲目的可播放音频流（可能受版权或数字专辑限制）。'));
        }
        return stream;
    }

    return { resolveSongId, validateNeteaseLogin, fetchNeteaseSong, fetchNeteaseSongUrl };
}
