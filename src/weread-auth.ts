import { requestUrl, type RequestUrlParam, type RequestUrlResponse } from 'obsidian';
import { collectCookies, formatCookieHeader, renderQrSvgDataUrl } from './douban-auth';
import { t } from './i18n';

export const WEREAD_SKILLS_PAGE = 'https://weread.qq.com/r/weread-skills';
export const WEREAD_LOGIN_UID_URL = 'https://weread.qq.com/api/auth/getLoginUid';
export const WEREAD_LOGIN_INFO_URL = 'https://weread.qq.com/api/auth/getLoginInfo';
export const WEREAD_APIKEY_GET_URL = 'https://weread.qq.com/api/skills/apikeyGet';
export const WEREAD_CONFIRM_BASE = 'https://weread.qq.com/web/confirm?uid=';

export type WereadQrRequest = (param: RequestUrlParam) => Promise<RequestUrlResponse>;

export interface WereadQrSession {
    uid: string;
    qrContent: string;
    qrImageSrc: string;
    cookies: Map<string, string>;
}

export interface WereadConfirmedAuth {
    vid: string;
    skey: string;
    cookie: string;
}

export type WereadQrPollResult =
    | { state: 'pending' | 'need_otp' | 'otp_invalid' | 'otp_expired' | 'expired' }
    | { state: 'confirmed'; auth: WereadConfirmedAuth };

const COMMON_HEADERS: Record<string, string> = {
    Accept: 'application/json, text/plain, */*',
    'Cache-Control': 'no-cache',
    Referer: WEREAD_SKILLS_PAGE,
};

export function safeWereadQrError(error: unknown): string {
    const raw = error instanceof Error
        ? error.message
        : typeof error === 'string'
            ? error
            : typeof error === 'object' && error !== null && 'message' in error && typeof (error as { message?: unknown }).message === 'string'
                ? (error as { message: string }).message
                : '';
    return raw
        .replace(/(\buid=)[^&\s]+/gi, '$1<redacted>')
        .replace(/(\b(?:wr_skey|wr_vid|wr_rt)=)[^;\s]+/gi, '$1<redacted>')
        .replace(/\bwrk-[A-Za-z0-9_-]+/g, 'wrk-<redacted>');
}

async function safeRequest(request: WereadQrRequest, param: RequestUrlParam): Promise<RequestUrlResponse> {
    try {
        return await request({ ...param, throw: false });
    } catch (error) {
        const detail = safeWereadQrError(error).trim();
        throw new Error(detail ? `${t('无法连接微信读书，请稍后重试。')} (${detail})` : t('无法连接微信读书，请稍后重试。'));
    }
}

export async function startWereadQrLogin(request: WereadQrRequest = requestUrl): Promise<WereadQrSession> {
    const response = await safeRequest(request, {
        url: WEREAD_LOGIN_UID_URL,
        method: 'GET',
        headers: COMMON_HEADERS,
    });
    if (response.status < 200 || response.status >= 300) {
        throw new Error(t('无法加载微信读书登录二维码，请稍后重试。'));
    }
    const cookies = new Map<string, string>();
    collectCookies(response.headers, cookies);
    let data: { uid?: unknown } | undefined;
    try {
        data = response.json as { uid?: unknown };
    } catch {
        data = undefined;
    }
    const uid = typeof data?.uid === 'string' ? data.uid.trim() : '';
    if (!uid) {
        throw new Error(t('无法加载微信读书登录二维码，请稍后重试。'));
    }
    const qrContent = `${WEREAD_CONFIRM_BASE}${encodeURIComponent(uid)}`;
    const qrImageSrc = renderQrSvgDataUrl(qrContent);
    return { uid, qrContent, qrImageSrc, cookies };
}

export async function pollWereadQrLogin(
    session: WereadQrSession,
    otp = '',
    request: WereadQrRequest = requestUrl,
): Promise<WereadQrPollResult> {
    const headers: Record<string, string> = { ...COMMON_HEADERS };
    const cookieHeader = formatCookieHeader(session.cookies);
    if (cookieHeader) headers.Cookie = cookieHeader;

    const query = new URLSearchParams({ uid: session.uid, otp: otp.trim() });
    const response = await safeRequest(request, {
        url: `${WEREAD_LOGIN_INFO_URL}?${query.toString()}`,
        method: 'GET',
        headers,
    });
    collectCookies(response.headers, session.cookies);

    if (response.status === 408 || response.status === 504) {
        return { state: 'expired' };
    }
    if (response.status < 200 || response.status >= 300) {
        throw new Error(t('登录状态查询失败，请刷新二维码后重试。'));
    }

    let data: {
        succeed?: unknown;
        logicCode?: unknown;
        accessToken?: unknown;
        webLoginVid?: unknown;
    } | undefined;
    try {
        data = response.json as typeof data;
    } catch {
        data = undefined;
    }
    if (!data || typeof data !== 'object') {
        throw new Error(t('登录状态查询失败，请刷新二维码后重试。'));
    }

    if (data.succeed === true) {
        const rawVid = data.webLoginVid;
        const vid = typeof rawVid === 'string'
            ? rawVid.trim()
            : typeof rawVid === 'number' && Number.isFinite(rawVid)
                ? String(rawVid)
                : (session.cookies.get('wr_vid') ?? '');
        const skey = typeof data.accessToken === 'string'
            ? data.accessToken.trim()
            : (session.cookies.get('wr_skey') ?? '');
        if (vid && !/[\r\n;]/.test(vid)) session.cookies.set('wr_vid', vid);
        if (skey && !/[\r\n;]/.test(skey)) session.cookies.set('wr_skey', skey);
        const cookie = formatCookieHeader(session.cookies);
        if (!cookie || (!skey && !session.cookies.has('wr_skey'))) {
            throw new Error(t('扫码已确认，但未获取到有效登录凭证，请刷新二维码后重试。'));
        }
        return { state: 'confirmed', auth: { vid, skey, cookie } };
    }

    const code = typeof data.logicCode === 'string' ? data.logicCode.trim() : '';
    if (code === 'NEED_OTP') return { state: 'need_otp' };
    if (code === 'OTP_NOT_MATCH') return { state: 'otp_invalid' };
    if (code === 'OTP_EXPIRED') return { state: 'otp_expired' };
    if (code === 'LOGIN_TIMEOUT') return { state: 'expired' };
    return { state: 'pending' };
}

export async function exchangeWereadApiKey(
    auth: WereadConfirmedAuth,
    request: WereadQrRequest = requestUrl,
): Promise<string> {
    const headers: Record<string, string> = {
        ...COMMON_HEADERS,
        Cookie: auth.cookie,
    };
    if (auth.vid) headers['x-vid'] = auth.vid;
    if (auth.skey) headers['x-skey'] = auth.skey;

    const response = await safeRequest(request, {
        url: WEREAD_APIKEY_GET_URL,
        method: 'GET',
        headers,
    });
    if (response.status === 401 || response.status === 403) {
        throw new Error(t('扫码登录会话已失效，请刷新二维码重试。'));
    }
    if (response.status < 200 || response.status >= 300) {
        throw new Error(t('未能自动获取微信读书 API Key，请刷新重试或手动填写。'));
    }
    let data: { apikey?: unknown } | undefined;
    try {
        data = response.json as { apikey?: unknown };
    } catch {
        data = undefined;
    }
    const apiKey = typeof data?.apikey === 'string' ? data.apikey.trim() : '';
    if (!apiKey) {
        throw new Error(t('未能自动获取微信读书 API Key，请刷新重试或手动填写。'));
    }
    return apiKey;
}
