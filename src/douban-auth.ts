import { requestUrl, type RequestUrlParam, type RequestUrlResponse } from 'obsidian';
import qrcode from 'qrcode-generator';
import { t } from './i18n';

export const DOUBAN_LOGIN_PAGE = 'https://accounts.douban.com/passport/login';
export const DOUBAN_QR_CODE_URL = 'https://accounts.douban.com/j/mobile/login/qrlogin_code';
export const DOUBAN_QR_STATUS_URL = 'https://accounts.douban.com/j/mobile/login/qrlogin_status';
export const DOUBAN_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
export const QR_POLL_INTERVAL_MS = 3000;
export const QR_MAX_POLLS = 120;

export type DoubanQrRequest = (param: RequestUrlParam) => Promise<RequestUrlResponse>;

export interface DoubanQrSession {
    code: string;
    qrContent: string;
    qrImageSrc: string;
    cookies: Map<string, string>;
}

export type DoubanQrPollResult =
    | { state: 'pending' | 'scanned' | 'expired' | 'cancelled' }
    | { state: 'confirmed'; cookie: string };

const COOKIE_ATTRIBUTES = new Set([
    'path', 'domain', 'expires', 'max-age', 'httponly', 'secure', 'samesite', 'priority', 'partitioned',
]);
const DOUBAN_REFRESH_COOKIES = new Set(['dbcl2', 'ck', 'bid']);

const QR_HEADERS: Record<string, string> = {
    Accept: 'application/json, text/plain, */*',
    'Cache-Control': 'no-cache',
    Referer: DOUBAN_LOGIN_PAGE,
    'User-Agent': DOUBAN_USER_AGENT,
    'X-Requested-With': 'XMLHttpRequest',
};

function headerValues(headers: Record<string, string> | undefined, target: string): string[] {
    if (!headers) return [];
    const results: string[] = [];
    for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
        if (key.toLowerCase() !== target.toLowerCase()) continue;
        if (Array.isArray(value)) {
            for (const item of value) if (typeof item === 'string') results.push(item);
        } else if (typeof value === 'string') {
            results.push(value);
        }
    }
    return results;
}

export function collectCookies(headers: Record<string, string> | undefined, jar: Map<string, string>): void {
    const newBid = headerValues(headers, 'x-douban-newbid')[0]?.trim();
    if (newBid && !/[\r\n;]/.test(newBid)) jar.set('bid', newBid);
    const setCookies = headerValues(headers, 'set-cookie');
    if (!setCookies.length) return;
    const entries = setCookies.flatMap(raw => raw.split(/\r?\n|,(?=\s*[^;,=\s]+=)/));
    for (const entry of entries) {
        const pair = /^\s*([^=;\s]+)=([^;]*)/.exec(entry);
        if (!pair) continue;
        const name = pair[1]!.trim();
        const value = pair[2]!.trim();
        if (!name || /[\r\n]/.test(name) || /[\r\n]/.test(value)) continue;
        if (COOKIE_ATTRIBUTES.has(name.toLowerCase())) continue;
        if (!value) jar.delete(name);
        else jar.set(name, value);
    }
}

export function formatCookieHeader(jar: ReadonlyMap<string, string>): string {
    return Array.from(jar.entries())
        .filter(([name, value]) => Boolean(name) && Boolean(value) && !/[\r\n]/.test(name) && !/[\r\n]/.test(value))
        .map(([name, value]) => `${name}=${value}`)
        .join('; ');
}

function dbcl2AccountId(value: string | undefined): string | null {
    if (!value || /[\r\n]/.test(value)) return null;
    const match = /^(?:"(\d+):[^";]+"|(\d+):[^";\s]+)$/.exec(value.trim());
    return match ? (match[1] ?? match[2] ?? null) : null;
}

export function parseCookieHeader(cookie: string): Map<string, string> {
    const jar = new Map<string, string>();
    if (!cookie || /[\r\n]/.test(cookie)) return jar;
    for (const part of cookie.split(';')) {
        const pair = /^\s*([^=;\s]+)=([^;]*)/.exec(part);
        if (!pair) continue;
        const name = pair[1]!.trim();
        const value = pair[2]!.trim();
        if (!name || !value || COOKIE_ATTRIBUTES.has(name.toLowerCase())) continue;
        jar.set(name, value);
    }
    return jar;
}

export function mergeDoubanCookies(
    currentCookie: string,
    headers: Record<string, string> | undefined,
): string | null {
    if (!currentCookie || !headers) return null;
    const jar = parseCookieHeader(currentCookie);
    const originalAccount = dbcl2AccountId(jar.get('dbcl2'));
    if (!originalAccount) return null;
    const incoming = new Map<string, string>();
    collectCookies(headers, incoming);
    if (!incoming.size) return null;
    const before = formatCookieHeader(jar);
    for (const [name, value] of incoming.entries()) {
        if (!DOUBAN_REFRESH_COOKIES.has(name) && !jar.has(name)) continue;
        if (value.toLowerCase() === 'deleted') continue;
        if (name === 'dbcl2' && dbcl2AccountId(value) !== originalAccount) continue;
        jar.set(name, value);
    }
    const after = formatCookieHeader(jar);
    if (!after || after === before || dbcl2AccountId(jar.get('dbcl2')) !== originalAccount) return null;
    return after;
}

export function safeQrError(error: unknown): string {
    const raw = error instanceof Error
        ? error.message
        : typeof error === 'string'
            ? error
            : typeof error === 'object' && error !== null && 'message' in error && typeof (error as { message?: unknown }).message === 'string'
                ? (error as { message: string }).message
                : '';
    return raw
        .replace(/([?&]code=)[^&\s]+/gi, '$1<redacted>')
        .replace(/(\b(?:dbcl2|ck|bid)=)[^;\s]+/gi, '$1<redacted>');
}

export function resolveQrContent(code: string, loginUrl?: string, imgUrl?: string): string {
    if (loginUrl) {
        try {
            const parsed = new URL(loginUrl);
            if (parsed.protocol === 'https:' && parsed.hostname.toLowerCase() === 'accounts.douban.com') {
                return loginUrl;
            }
        } catch {
            // Fall through to official URL construction.
        }
    }
    if (imgUrl) {
        try {
            const pathname = new URL(imgUrl).pathname;
            const prefix = '/dae/qrgen/v2/';
            if (pathname.startsWith(prefix) && pathname.endsWith('.png')) {
                const decoded = decodeURIComponent(pathname.slice(prefix.length, -4));
                const parsed = new URL(decoded);
                if (parsed.protocol === 'https:' && parsed.hostname.toLowerCase() === 'accounts.douban.com') {
                    return decoded;
                }
            }
        } catch {
            // Fall through to official URL construction.
        }
    }
    return `https://accounts.douban.com/passport/qrlogin?code=${encodeURIComponent(code)}`;
}

export function renderQrSvgDataUrl(content: string): string {
    const qr = qrcode(0, 'M');
    qr.addData(content);
    qr.make();
    const svg = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }).replace('<svg ', '<svg shape-rendering="crispEdges" ');
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

async function safeRequest(request: DoubanQrRequest, param: RequestUrlParam): Promise<RequestUrlResponse> {
    try {
        return await request({ ...param, throw: false });
    } catch (error) {
        const detail = safeQrError(error).trim();
        throw new Error(detail ? `${t('无法连接豆瓣，请稍后重试。')} (${detail})` : t('无法连接豆瓣，请稍后重试。'));
    }
}

export async function startDoubanQrLogin(request: DoubanQrRequest = requestUrl): Promise<DoubanQrSession> {
    const response = await safeRequest(request, {
        url: DOUBAN_QR_CODE_URL,
        method: 'POST',
        headers: QR_HEADERS,
        body: '',
        contentType: 'application/x-www-form-urlencoded',
    });
    if (response.status < 200 || response.status >= 300) {
        throw new Error(t('无法加载豆瓣登录二维码，请稍后重试。'));
    }
    const cookies = new Map<string, string>();
    collectCookies(response.headers, cookies);
    let data: { status?: unknown; payload?: { code?: unknown; login_url?: unknown; img?: unknown } } | undefined;
    try {
        data = response.json as { status?: unknown; payload?: { code?: unknown; login_url?: unknown; img?: unknown } };
    } catch {
        data = undefined;
    }
    const code = typeof data?.payload?.code === 'string' ? data.payload.code.trim() : '';
    if (!code) {
        throw new Error(t('无法加载豆瓣登录二维码，请稍后重试。'));
    }
    const loginUrl = typeof data?.payload?.login_url === 'string' ? data.payload.login_url.trim() : undefined;
    const imgUrl = typeof data?.payload?.img === 'string' ? data.payload.img.trim() : undefined;
    const qrContent = resolveQrContent(code, loginUrl, imgUrl);
    const qrImageSrc = renderQrSvgDataUrl(qrContent);
    return { code, qrContent, qrImageSrc, cookies };
}

export async function pollDoubanQrLogin(
    session: DoubanQrSession,
    request: DoubanQrRequest = requestUrl,
): Promise<DoubanQrPollResult> {
    const headers: Record<string, string> = { ...QR_HEADERS };
    const existingCookie = formatCookieHeader(session.cookies);
    if (existingCookie) headers.Cookie = existingCookie;
    const response = await safeRequest(request, {
        url: `${DOUBAN_QR_STATUS_URL}?code=${encodeURIComponent(session.code)}`,
        method: 'GET',
        headers,
    });
    if (response.status < 200 || response.status >= 300) {
        throw new Error(t('登录状态查询失败，请刷新二维码后重试。'));
    }
    collectCookies(response.headers, session.cookies);
    let data: { status?: unknown; payload?: { login_status?: unknown } } | undefined;
    try {
        data = response.json as { status?: unknown; payload?: { login_status?: unknown } };
    } catch {
        data = undefined;
    }
    if (!data || data.status !== 'success') {
        throw new Error(t('登录状态查询失败，请刷新二维码后重试。'));
    }
    const status = data.payload?.login_status;
    if (status === 'pending') return { state: 'pending' };
    if (status === 'scan') return { state: 'scanned' };
    if (status === 'invalid') return { state: 'expired' };
    if (status === 'cancel') return { state: 'cancelled' };
    if (status === 'login') {
        const cookie = formatCookieHeader(session.cookies);
        if (!session.cookies.has('dbcl2') || !cookie || /[\r\n]/.test(cookie)) {
            throw new Error(t('扫码已确认，但未获取到有效登录凭证，请刷新二维码后重试。'));
        }
        return { state: 'confirmed', cookie };
    }
    return { state: 'pending' };
}
