import { requestUrl } from 'obsidian';
import { t } from './i18n';
import { decode, plain, publicationDate, safeCover } from './metadata-helpers';
import { pageMetadata } from './metadata';

export type DoubanKind = 'book' | 'movie' | 'teleplay' | 'music' | 'game' | 'theater' | 'note';

export function loginError(): Error {
    return new Error(t('豆瓣登录已失效或未配置，请在 Media Capture 的服务连接中扫码登录豆瓣。'));
}

export function cookieAccount(cookie: string): string {
    const id = /(?:^|;\s*)dbcl2=(?:"(\d+):[^";]+"|(\d+):[^";\s]+)(?:\s*;|$)/.exec(cookie.trim());
    if (!id || /[\r\n]/.test(cookie)) throw loginError();
    return (id[1] ?? id[2])!;
}

export async function doubanRequest(url: string, cookie = '') {
    const headers: Record<string, string> = {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    };
    if (cookie) headers.Cookie = cookie;
    try {
        return await requestUrl({ url, headers, throw: false });
    } catch {
        throw new Error(t('无法连接豆瓣，请稍后重试。'));
    }
}

export function checkPage(status: number, html: string): void {
    if (status === 401 || /<title[^>]*>\s*(?:登录豆瓣|豆瓣登录|登录\s*[（(]豆瓣)/i.test(html)) throw loginError();
    if (status !== 200 || /<title[^>]*>[^<]*(?:安全验证|验证码|访问受限|异常请求|禁止访问|sec\.douban|access denied)|<form[^>]+(?:captcha|sec\.douban)/i.test(html)) {
        throw new Error(t('豆瓣页面不可用或需要验证，请在豆瓣查看页面后重试。'));
    }
}

export async function validateDoubanLogin(cookie: string): Promise<string> {
    const id = cookieAccount(cookie);
    const response = await doubanRequest('https://book.douban.com/', cookie);
    checkPage(response.status, response.text);
    if (!/class=["'][^"']*\bnav-user-account\b/i.test(response.text)) throw loginError();
    return id;
}

export function screenType(html: string) {
    const info = html.match(/<div[^>]+id=["']info["'][^>]*>([\s\S]*?)<\/div>/)?.[1]?.replace(/<[^>]*>/g, '').replace(/\s+/g, '') ?? '';
    if (/集数[:：]/.test(info) || /"@type"\s*:\s*"TVSeries"/i.test(html) || /我(?:最近)?(?:看过|想看|在看)这部电视剧/.test(html)) return 'teleplay';
    if (/片长[:：]/.test(info) || /"@type"\s*:\s*"Movie"/i.test(html) || /我(?:最近)?(?:看过|想看)这部电影/.test(html)) return 'movie';
    return null;
}

function identity(input: string): { id: string; kind: DoubanKind; url: string } {
    const invalid = () => new Error(t('作品清单中的豆瓣链接无效。'));
    let address: URL;
    try { address = new URL(input.trim()); } catch { throw invalid(); }
    const { protocol, hostname, pathname, port, username, password } = address;
    if (!['https:', 'http:'].includes(protocol) || port || username || password) throw invalid();
    const subject = /^\/subject\/(\d+)\/?$/.exec(pathname);
    const host = /^(book|movie|music)\.douban\.com$/.exec(hostname)?.[1];
    const mobile = hostname === 'm.douban.com' && /^\/(book|movie|music|game|drama|note)\/(?:subject\/)?(\d+)\/?$/.exec(pathname);
    if (mobile) {
        const [, type, id] = mobile;
        const url = ['book', 'movie', 'music'].includes(type!) ? 'https://' + type + '.douban.com/subject/' : 'https://www.douban.com/' + (type === 'drama' ? 'location/drama' : type) + '/';
        return identity(url + id + '/');
    }
    if (subject && host) return { id: subject[1]!, kind: host as DoubanKind, url: 'https://' + hostname + '/subject/' + subject[1] + '/' };
    const other = /^\/(game|location\/drama|note)\/(\d+)\/?$/.exec(pathname);
    if (other && ['www.douban.com', 'douban.com'].includes(hostname)) {
        return { id: other[2]!, kind: (other[1] === 'location/drama' ? 'theater' : other[1]) as DoubanKind, url: 'https://www.douban.com/' + other[1] + '/' + other[2] + '/' };
    }
    throw invalid();
}

export function doubanCover(raw: string): string {
    const url = safeCover(raw);
    return url && /(^|\.)doubanio\.com$/.test(new URL(url).hostname) ? url : '';
}

function extractJsonLdNames(html: string, field: 'author' | 'translator'): string {
    for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
        try {
            const parsed: unknown = JSON.parse(match[1] ?? '');
            const entries = Array.isArray(parsed) ? parsed : [parsed];
            for (const entry of entries) {
                if (!entry || typeof entry !== 'object') continue;
                const record = entry as Record<string, unknown>;
                if (record['@type'] !== 'Book') continue;
                const raw = record[field];
                const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
                const names = list
                    .map(item => typeof item === 'string' ? plain(item) : item && typeof item === 'object' && typeof (item as Record<string, unknown>).name === 'string' ? plain((item as Record<string, unknown>).name as string) : '')
                    .filter(Boolean);
                if (names.length) return names.join(' / ');
            }
        } catch { /* Ignore malformed JSON-LD blocks and fall back to #info. */ }
    }
    return '';
}

function extractDoubanInfoField(html: string, label: string): string {
    const info = /<div[^>]+id=["']info["'][^>]*>([\s\S]*?)<\/div>/i.exec(html)?.[1] ?? '';
    if (!info) return '';
    const slice = new RegExp(`${label}\\s*[:：]?\\s*<\\/span>\\s*[:：]?([\\s\\S]*?)<br\\b`, 'i').exec(info)?.[1]
        ?? new RegExp(`${label}\\s*[:：]([\\s\\S]*?)<br\\b`, 'i').exec(info)?.[1]
        ?? '';
    if (!slice) return '';
    const linkNames = [...slice.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)]
        .map(match => plain(match[1]).replace(/\s+/g, ' ').trim())
        .filter(Boolean);
    if (linkNames.length) return linkNames.join(' / ');
    return plain(slice).replace(/^[:：\s]+/, '').replace(/\s+/g, ' ').trim();
}

function extractDoubanBookAuthor(html: string): string {
    return extractJsonLdNames(html, 'author') || extractDoubanInfoField(html, '作者');
}

function extractDoubanBookTranslator(html: string): string {
    return extractJsonLdNames(html, 'translator') || extractDoubanInfoField(html, '译者');
}

export async function fetchDoubanItem(input: string, cookie: string) {
    const item = identity(input);
    const response = await doubanRequest(item.url, cookie);
    const html = response.text;
    checkPage(response.status, html);
    const failed = () => new Error(t('无法识别豆瓣条目，请核对链接。'));
    const pageTitle = plain(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]);
    if (/^(?:404\b|页面不存在|页面未找到|豆瓣出错了|登录豆瓣|禁止访问|page not found)/i.test(pageTitle)) throw failed();
    const meta = pageMetadata(html);
    if (meta.get('og:url') && identity(meta.get('og:url')!).url !== item.url) throw failed();
    const heading = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1];
    const title = plain(meta.get('og:title') || heading).replace(/\s*[（(]豆瓣[）)]\s*$/, '');
    if (!title || /^(?:豆瓣|登录豆瓣|页面不存在|安全验证|豆瓣出错了)$/.test(title)) throw failed();
    const kind = item.kind === 'movie' ? screenType(html) : item.kind;
    if (!kind) throw failed();
    const date = kind === 'note' ? publicationDate(meta.get('article:published_time') ||
        /<span\b[^>]*class=["'][^"']*pub-date[^"']*["'][^>]*>\s*(\d{4}-\d{2}-\d{2})/i.exec(html)?.[1]) : '';
    const poster = /<img\b(?=[^>]*(?:rel=["']v:image["']|id=["']avatar["']))[^>]*\bsrc=["']([^"']+)/i.exec(html)?.[1];
    const author = kind === 'book' ? extractDoubanBookAuthor(html) : '';
    const translator = kind === 'book' ? extractDoubanBookTranslator(html) : '';
    return {
        ...item,
        kind,
        title,
        cover: doubanCover(meta.get('og:image') || decode(poster)),
        date,
        ...(author ? { author } : {}),
        ...(translator ? { translator } : {}),
    };
}

export async function searchDouban(query: string) {
    if (!query.trim()) return [];
    const response = await doubanRequest('https://www.douban.com/search?q=' + encodeURIComponent(query.trim()));
    checkPage(response.status, response.text);
    const results = new Map<string, { title: string; url: string }>();
    for (const match of response.text.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
        try {
            const href = new URL(decode(match[1]), 'https://www.douban.com/');
            const target = href.origin === 'https://www.douban.com' && href.pathname === '/link2/' ? href.searchParams.get('url') : href.href;
            const { url } = identity(target ?? '');
            const title = plain(match[2]);
            if (title) results.set(url, { title, url });
        } catch { /* Navigation links are not importable items. */ }
        if (results.size === 20) break;
    }
    if (!results.size) throw new Error(t('没有可导入的搜索结果，请粘贴豆瓣条目链接。'));
    return [...results.values()];
}
