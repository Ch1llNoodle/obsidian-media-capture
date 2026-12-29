import { requestUrl, type RequestUrlParam, type RequestUrlResponse } from 'obsidian';
import { collectCookies, formatCookieHeader, parseCookieHeader, renderQrSvgDataUrl } from './douban-auth';
import { t } from './i18n';

export const NETEASE_ORIGIN = 'https://music.163.com';
export const NETEASE_QR_KEY_URL = 'https://music.163.com/weapi/login/qrcode/unikey';
export const NETEASE_QR_CHECK_URL = 'https://music.163.com/weapi/login/qrcode/client/login';
export const NETEASE_QR_LOGIN_BASE = 'https://music.163.com/login?codekey=';
export const NETEASE_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
export const NETEASE_QR_POLL_INTERVAL_MS = 3000;
export const NETEASE_QR_MAX_POLLS = 120;

const WEAPI_PRESET_KEY = '0CoJUm6Qyw8W8jud';
const WEAPI_IV = '0102030405060708';
const WEAPI_BASE62 = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const WEAPI_MODULUS = BigInt('0xe0b509f6259df8642dbc35662901477df22677ec152b5ff68ace615bb7b725152b3ab17a876aea8a5aa76d2e417629ec4ee341f56135fccf695280104e0312ecbda92557c93870114af6c9d05c4f7f0c3685b7a46bee255932575cce10b424d813cfe4875d3e82047b97ddef52741d546b8e289dc6935b3ece0462db0a22b8e7');
const WEAPI_EXPONENT = BigInt(0x10001);

export type NeteaseRequest = (param: RequestUrlParam) => Promise<RequestUrlResponse>;

export interface NeteaseQrSession {
    key: string;
    qrContent: string;
    qrImageSrc: string;
    cookies: Map<string, string>;
}

export type NeteaseQrPollResult =
    | { state: 'pending' | 'expired' }
    | { state: 'scanned'; nickname: string }
    | { state: 'confirmed'; cookie: string };

const utf8 = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text);

function bytesToBase64(bytes: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
}

function bytesToHex(bytes: Uint8Array): string {
    let out = '';
    for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
    return out;
}

function modPow(base: bigint, exponent: bigint, modulus: bigint): bigint {
    let result = BigInt(1);
    let b = base % modulus;
    let e = exponent;
    while (e > BigInt(0)) {
        if ((e & BigInt(1)) === BigInt(1)) result = (result * b) % modulus;
        b = (b * b) % modulus;
        e >>= BigInt(1);
    }
    return result;
}

function randomSecretKey(): string {
    if (typeof crypto === 'undefined' || !crypto.getRandomValues) {
        throw new Error(t('当前环境不支持 Web Crypto，无法连接网易云音乐。'));
    }
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    let key = '';
    for (const byte of bytes) key += WEAPI_BASE62[byte % WEAPI_BASE62.length]!;
    return key;
}

async function aesCbcBase64(plaintext: string, keyText: string): Promise<string> {
    if (typeof crypto === 'undefined' || !crypto.subtle) {
        throw new Error(t('当前环境不支持 Web Crypto，无法连接网易云音乐。'));
    }
    const key = await crypto.subtle.importKey('raw', utf8(keyText), 'AES-CBC', false, ['encrypt']);
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-CBC', iv: utf8(WEAPI_IV) }, key, utf8(plaintext));
    return bytesToBase64(new Uint8Array(encrypted));
}

function rsaEncryptSecretKey(secretKey: string): string {
    const reversed = secretKey.split('').reverse().join('');
    const hex = bytesToHex(utf8(reversed));
    const encrypted = modPow(BigInt(`0x${hex}`), WEAPI_EXPONENT, WEAPI_MODULUS);
    return encrypted.toString(16).padStart(256, '0');
}

export async function encryptWeapi(
    payload: Record<string, unknown>,
    secretKey = randomSecretKey(),
): Promise<{ params: string; encSecKey: string }> {
    const json = JSON.stringify(payload);
    const first = await aesCbcBase64(json, WEAPI_PRESET_KEY);
    const params = await aesCbcBase64(first, secretKey);
    const encSecKey = rsaEncryptSecretKey(secretKey);
    return { params, encSecKey };
}

export function extractCsrfToken(cookie: string): string {
    return parseCookieHeader(cookie).get('__csrf') ?? '';
}

export function buildNeteaseCookieHeader(cookie: string, extras: Record<string, string> = {}): string {
    const jar = parseCookieHeader(cookie);
    for (const [name, value] of Object.entries(extras)) {
        if (!jar.has(name) && value && !/[\r\n;]/.test(value)) jar.set(name, value);
    }
    return formatCookieHeader(jar);
}

export function buildNeteaseHeaders(cookie = ''): Record<string, string> {
    const headers: Record<string, string> = {
        Accept: 'application/json, text/plain, */*',
        'Cache-Control': 'no-cache',
        Origin: NETEASE_ORIGIN,
        Referer: `${NETEASE_ORIGIN}/`,
        'User-Agent': NETEASE_USER_AGENT,
    };
    const headerCookie = buildNeteaseCookieHeader(cookie, { os: 'pc', appver: '8.9.70' });
    if (headerCookie) headers.Cookie = headerCookie;
    return headers;
}

export function safeNeteaseError(error: unknown): string {
    const raw = error instanceof Error
        ? error.message
        : typeof error === 'string'
            ? error
            : typeof error === 'object' && error !== null && 'message' in error && typeof (error as { message?: unknown }).message === 'string'
                ? (error as { message: string }).message
                : '';
    return raw
        .replace(/(\b(?:MUSIC_U|__csrf|NMTID|MUSIC_A_T|MUSIC_R_T)=)[^;\s]+/gi, '$1<redacted>')
        .replace(/([?&](?:codekey|key|csrf_token|params|encSecKey)=)[^&\s]+/gi, '$1<redacted>');
}

export async function weapiPost(
    url: string,
    payload: Record<string, unknown>,
    cookie = '',
    request: NeteaseRequest = requestUrl,
): Promise<RequestUrlResponse> {
    const csrf = extractCsrfToken(cookie);
    const { params, encSecKey } = await encryptWeapi({ ...payload, csrf_token: csrf });
    const targetUrl = csrf ? `${url}?csrf_token=${encodeURIComponent(csrf)}` : url;
    try {
        return await request({
            url: targetUrl,
            method: 'POST',
            headers: buildNeteaseHeaders(cookie),
            body: new URLSearchParams({ params, encSecKey }).toString(),
            contentType: 'application/x-www-form-urlencoded',
            throw: false,
        });
    } catch (error) {
        const detail = safeNeteaseError(error).trim();
        throw new Error(detail ? `${t('无法连接网易云音乐，请稍后重试。')} (${detail})` : t('无法连接网易云音乐，请稍后重试。'));
    }
}

export async function startNeteaseQrLogin(request: NeteaseRequest = requestUrl): Promise<NeteaseQrSession> {
    const response = await weapiPost(NETEASE_QR_KEY_URL, { type: 1 }, '', request);
    if (response.status < 200 || response.status >= 300) {
        throw new Error(t('无法加载网易云音乐登录二维码，请稍后重试。'));
    }
    const cookies = new Map<string, string>();
    collectCookies(response.headers, cookies);
    let data: { code?: unknown; unikey?: unknown } | undefined;
    try {
        data = response.json as typeof data;
    } catch {
        data = undefined;
    }
    const key = typeof data?.unikey === 'string' ? data.unikey.trim() : '';
    if (data?.code !== 200 || !key) {
        throw new Error(t('无法加载网易云音乐登录二维码，请稍后重试。'));
    }
    const qrContent = `${NETEASE_QR_LOGIN_BASE}${encodeURIComponent(key)}`;
    const qrImageSrc = renderQrSvgDataUrl(qrContent);
    return { key, qrContent, qrImageSrc, cookies };
}

export async function pollNeteaseQrLogin(
    session: NeteaseQrSession,
    request: NeteaseRequest = requestUrl,
): Promise<NeteaseQrPollResult> {
    const response = await weapiPost(
        NETEASE_QR_CHECK_URL,
        { key: session.key, type: 1 },
        formatCookieHeader(session.cookies),
        request,
    );
    if (response.status < 200 || response.status >= 300) {
        throw new Error(t('登录状态查询失败，请刷新二维码后重试。'));
    }
    collectCookies(response.headers, session.cookies);
    let data: { code?: unknown; nickname?: unknown; cookie?: unknown } | undefined;
    try {
        data = response.json as typeof data;
    } catch {
        data = undefined;
    }
    const code = typeof data?.code === 'number' ? data.code : NaN;
    if (code === 800) return { state: 'expired' };
    if (code === 801) return { state: 'pending' };
    if (code === 802) {
        return { state: 'scanned', nickname: typeof data?.nickname === 'string' ? data.nickname.trim() : '' };
    }
    if (code === 803) {
        if (typeof data?.cookie === 'string' && data.cookie.trim()) {
            for (const [name, value] of parseCookieHeader(data.cookie).entries()) {
                session.cookies.set(name, value);
            }
        }
        const cookie = formatCookieHeader(session.cookies);
        if (!session.cookies.has('MUSIC_U') || !cookie || /[\r\n]/.test(cookie)) {
            throw new Error(t('扫码已确认，但未获取到有效登录凭证，请刷新二维码后重试。'));
        }
        return { state: 'confirmed', cookie };
    }
    throw new Error(t('登录状态查询失败，请刷新二维码后重试。'));
}
