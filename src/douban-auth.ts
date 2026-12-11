import { requestUrl, type RequestUrlParam, type RequestUrlResponse } from 'obsidian';
import { t } from './i18n';

export const DOUBAN_LOGIN_PAGE = 'https://accounts.douban.com/passport/login';
export const DOUBAN_QR_CODE_URL = 'https://accounts.douban.com/j/mobile/login/qrlogin_code';
export const DOUBAN_QR_STATUS_URL = 'https://accounts.douban.com/j/mobile/login/qrlogin_status';
export const QR_POLL_INTERVAL_MS = 3000;
export const QR_MAX_POLLS = 120;

export type DoubanQrRequest = (param: RequestUrlParam) => Promise<RequestUrlResponse>;

export interface DoubanQrSession {
    code: string;
    qrImageSrc: string;
    cookies: Map<string, string>;
}

export type DoubanQrPollResult =
    | { state: 'pending' | 'scanned' | 'expired' | 'cancelled' }
    | { state: 'confirmed'; cookie: string };

const COOKIE_ATTRIBUTES = new Set([
    'path', 'domain', 'expires', 'max-age', 'httponly', 'secure', 'samesite', 'priority', 'partitioned',
]);

const QR_HEADERS: Record<string, string> = {
    Accept: 'application/json, text/plain, */*',
    'Cache-Control': 'no-cache',
    Referer: DOUBAN_LOGIN_PAGE,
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

export function safeQrError(error: unknown): string {
    const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
    return raw
        .replace(/([?&]code=)[^&\s]+/gi, '$1<redacted>')
        .replace(/(\b(?:dbcl2|ck|bid)=)[^;\s]+/gi, '$1<redacted>');
}

function isAllowedDoubanImageUrl(raw: string): boolean {
    try {
        const parsed = new URL(raw);
        if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password) return false;
        const host = parsed.hostname.toLowerCase();
        return host === 'douban.com' || host.endsWith('.douban.com') || host === 'doubanio.com' || host.endsWith('.doubanio.com');
    } catch {
        return false;
    }
}

function detectImageMime(bytes: Uint8Array): string | null {
    if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
    if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
        && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
    if (bytes.length >= 4 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return 'image/gif';
    return null;
}

function bytesToDataUrl(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    const mime = detectImageMime(bytes);
    if (!mime) throw new Error(t('无法加载豆瓣登录二维码，请稍后重试。'));
    let binary = '';
    const chunk = 0x8000;
    for (let index = 0; index < bytes.length; index += chunk) {
        binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
    }
    return `data:${mime};base64,${btoa(binary)}`;
}

async function safeRequest(request: DoubanQrRequest, param: RequestUrlParam): Promise<RequestUrlResponse> {
    try {
        return await request({ ...param, throw: false });
    } catch {
        throw new Error(t('无法连接豆瓣，请稍后重试。'));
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
    let data: { status?: unknown; payload?: { code?: unknown; img?: unknown } } | undefined;
    try {
        data = response.json as { status?: unknown; payload?: { code?: unknown; img?: unknown } };
    } catch {
        data = undefined;
    }
    const code = typeof data?.payload?.code === 'string' ? data.payload.code.trim() : '';
    const imgUrl = typeof data?.payload?.img === 'string' ? data.payload.img.trim() : '';
    if (!code || !imgUrl || !isAllowedDoubanImageUrl(imgUrl)) {
        throw new Error(t('无法加载豆瓣登录二维码，请稍后重试。'));
    }
    const imageResponse = await safeRequest(request, {
        url: imgUrl,
        method: 'GET',
        headers: { Accept: 'image/*', Referer: DOUBAN_LOGIN_PAGE },
    });
    if (imageResponse.status < 200 || imageResponse.status >= 300 || !imageResponse.arrayBuffer) {
        throw new Error(t('无法加载豆瓣登录二维码，请稍后重试。'));
    }
    if (new URL(imgUrl).hostname.toLowerCase().endsWith('douban.com')) {
        collectCookies(imageResponse.headers, cookies);
    }
    const qrImageSrc = bytesToDataUrl(imageResponse.arrayBuffer);
    return { code, qrImageSrc, cookies };
}

export async function pollDoubanQrLogin(
    session: DoubanQrSession,
    request: DoubanQrRequest = requestUrl,
): Promise<DoubanQrPollResult> {
    const response = await safeRequest(request, {
        url: `${DOUBAN_QR_STATUS_URL}?code=${encodeURIComponent(session.code)}`,
        method: 'GET',
        headers: QR_HEADERS,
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
