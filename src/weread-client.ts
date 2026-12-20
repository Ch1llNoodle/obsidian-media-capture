import type { ServiceRequest } from './service-clients';
import { isRecord, isUnknownArray } from './validation';

const WEREAD_GATEWAY = 'https://i.weread.qq.com/api/agent/gateway';
const WEREAD_SKILL_VERSION = '1.0.7';
const MAX_NOTEBOOK_PAGES = 20;
const MAX_REVIEW_PAGES = 30;
const NOTEBOOK_PAGE_SIZE = 300;

export interface WereadNotebook {
    bookId: string;
    title: string;
    author: string;
    cover: string;
    noteCount: number;
    reviewCount: number;
    sort: number;
    bookType: number;
}

export interface WereadHighlight {
    id: string;
    text: string;
    thought: string;
    chapterUid: number;
    chapterIdx: number;
    chapterTitle: string;
    range: string;
    createTime: number;
    date: string;
}

export interface WereadBookHighlights {
    bookId: string;
    highlights: WereadHighlight[];
}

const text = (value: unknown): string => typeof value === 'string' ? value : '';
const num = (value: unknown, fallback = 0): number => {
    const parsed = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
    return Number.isFinite(parsed) ? parsed : fallback;
};
const nonNegInt = (value: unknown): number => {
    const parsed = Math.floor(num(value, 0));
    return parsed >= 0 ? parsed : 0;
};
const rangeStart = (range: string): number => {
    const start = Number.parseInt(range.split('-')[0] ?? '', 10);
    return Number.isFinite(start) ? start : Number.MAX_SAFE_INTEGER;
};

function formatUnixDate(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0) return '';
    const date = new Date(seconds * 1000);
    if (Number.isNaN(date.getTime())) return '';
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function createWereadClient(requestUrl: ServiceRequest) {
    async function call(apiKey: string, apiName: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
        const token = apiKey.trim().replace(/^Bearer\s+/i, '');
        if (!token) throw new Error('请在 Capture 的服务连接中填写微信读书 API Key。');
        let response: Awaited<ReturnType<ServiceRequest>>;
        try {
            response = await requestUrl({
                url: WEREAD_GATEWAY,
                method: 'POST',
                throw: false,
                headers: {
                    Authorization: `Bearer ${token}`,
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    ...params,
                    api_name: apiName,
                    skill_version: WEREAD_SKILL_VERSION,
                }),
            });
        } catch {
            throw new Error('无法连接微信读书，请检查网络后重试。');
        }
        if (response.status === 401 || response.status === 403) {
            throw new Error('微信读书 API Key 无效或已失效，请在 Media Capture 的服务连接中重新填写。');
        }
        if (response.status === 429) {
            throw new Error('微信读书请求过于频繁，请稍后重试。');
        }
        if (response.status !== 200) {
            throw new Error(`微信读书请求失败：HTTP ${response.status}。`);
        }
        let payload: unknown;
        try {
            payload = response.json;
        } catch {
            throw new Error('微信读书返回格式异常，请稍后重试。');
        }
        if (!isRecord(payload)) {
            throw new Error('微信读书返回格式异常，请稍后重试。');
        }
        if (isRecord(payload.upgrade_info)) {
            throw new Error('微信读书接口协议已升级，请更新 Media Capture 后重试。');
        }
        if (payload.errcode !== undefined && Number(payload.errcode) !== 0) {
            const code = Number(payload.errcode);
            if (code === -2012 || code === -2010 || code === 401 || code === 403) {
                throw new Error('微信读书 API Key 无效或已失效，请在 Media Capture 的服务连接中重新填写。');
            }
            const msg = text(payload.errmsg).trim().slice(0, 80);
            throw new Error(msg ? `微信读书接口错误（${code}）：${msg}` : `微信读书接口返回错误（${code}）。`);
        }
        return payload;
    }

    async function validateWereadKey(apiKey: string): Promise<boolean> {
        await call(apiKey, '/_list', {});
        return true;
    }

    async function fetchWereadNotebooks(apiKey: string): Promise<WereadNotebook[]> {
        const result: WereadNotebook[] = [];
        const seenBooks = new Set<string>();
        const seenCursors = new Set<number>();
        let lastSort: number | undefined;

        for (let pageIndex = 0; pageIndex < MAX_NOTEBOOK_PAGES; pageIndex++) {
            const params: Record<string, unknown> = { count: NOTEBOOK_PAGE_SIZE };
            if (lastSort !== undefined) params.lastSort = lastSort;
            const page = await call(apiKey, '/user/notebooks', params);
            const books = isUnknownArray(page.books) ? page.books : [];
            if (!books.length) break;

            for (const item of books) {
                if (!isRecord(item)) continue;
                const book = isRecord(item.book) ? item.book : {};
                const bookId = text(book.bookId).trim();
                const title = text(book.title).trim();
                if (!bookId || !title || seenBooks.has(bookId)) continue;
                seenBooks.add(bookId);
                result.push({
                    bookId,
                    title,
                    author: text(book.author).trim(),
                    cover: text(book.cover).replace('/s_', '/t7_'),
                    noteCount: nonNegInt(item.noteCount),
                    reviewCount: nonNegInt(item.reviewCount),
                    sort: nonNegInt(item.sort),
                    bookType: Math.trunc(num(book.type, 0)),
                });
            }

            if (Number(page.hasMore) !== 1) break;
            const lastItem = books[books.length - 1];
            const nextCursor = isRecord(lastItem) ? num(lastItem.sort, NaN) : NaN;
            if (!Number.isFinite(nextCursor) || seenCursors.has(nextCursor)) break;
            seenCursors.add(nextCursor);
            lastSort = nextCursor;
        }
        return result;
    }

    async function fetchAllReviews(apiKey: string, bookId: string): Promise<Record<string, unknown>[]> {
        const reviews: Record<string, unknown>[] = [];
        const seenSyncKeys = new Set<number>();
        let syncKey = 0;

        for (let pageIndex = 0; pageIndex < MAX_REVIEW_PAGES; pageIndex++) {
            const page = await call(apiKey, '/review/list/mine', { bookid: bookId, synckey: syncKey });
            const batch = isUnknownArray(page.reviews) ? page.reviews : [];
            for (const entry of batch) {
                if (!isRecord(entry)) continue;
                const inner = isRecord(entry.review) ? entry.review : entry;
                reviews.push({ ...inner, reviewId: text(inner.reviewId) || text(entry.reviewId) });
            }
            if (Number(page.hasMore) !== 1 || !batch.length) break;
            const nextKey = num(page.synckey, NaN);
            if (!Number.isFinite(nextKey) || nextKey === syncKey || seenSyncKeys.has(nextKey)) break;
            seenSyncKeys.add(nextKey);
            syncKey = nextKey;
        }
        return reviews;
    }

    async function fetchWereadHighlights(apiKey: string, rawBookId: string): Promise<WereadBookHighlights> {
        const bookId = String(rawBookId ?? '').trim();
        if (!bookId) throw new Error('缺少微信读书书籍 ID。');

        const [bookmarkPage, rawReviews] = await Promise.all([
            call(apiKey, '/book/bookmarklist', { bookId }),
            fetchAllReviews(apiKey, bookId),
        ]);

        const chapters = new Map<number, { idx: number; title: string }>();
        if (isUnknownArray(bookmarkPage.chapters)) {
            for (const entry of bookmarkPage.chapters) {
                if (!isRecord(entry)) continue;
                const uid = num(entry.chapterUid, NaN);
                if (!Number.isFinite(uid)) continue;
                chapters.set(uid, {
                    idx: num(entry.chapterIdx, uid),
                    title: text(entry.title).trim(),
                });
            }
        }

        const thoughtsByKey = new Map<string, string[]>();
        const passageReviews: Record<string, unknown>[] = [];
        for (const review of rawReviews) {
            const type = num(review.type, 1);
            const range = text(review.range).trim();
            const content = text(review.content).trim();
            const abstract = text(review.abstract).trim();
            if (type !== 1 && !range) continue;
            if (!content && !abstract) continue;
            passageReviews.push(review);
            if (range && content) {
                const chapterUid = num(review.chapterUid, 0);
                const key = `${chapterUid}:${range}`;
                const list = thoughtsByKey.get(key) ?? [];
                if (!list.includes(content)) list.push(content);
                thoughtsByKey.set(key, list);
            }
        }

        const highlights: WereadHighlight[] = [];
        const seenIds = new Set<string>();
        const matchedKeys = new Set<string>();

        const rawBookmarks = isUnknownArray(bookmarkPage.updated) ? bookmarkPage.updated : [];
        for (const item of rawBookmarks) {
            if (!isRecord(item)) continue;
            const markText = text(item.markText).trim();
            if (!markText) continue;
            const chapterUid = num(item.chapterUid, 0);
            const range = text(item.range).trim();
            const createTime = nonNegInt(item.createTime);
            const id = text(item.bookmarkId).trim() || `${bookId}:${chapterUid}:${range}:${createTime}`;
            if (seenIds.has(id)) continue;
            seenIds.add(id);

            const key = `${chapterUid}:${range}`;
            const thoughts = range ? thoughtsByKey.get(key) : undefined;
            if (thoughts?.length) matchedKeys.add(key);
            const chapter = chapters.get(chapterUid);

            highlights.push({
                id,
                text: markText,
                thought: thoughts?.join('\n') ?? '',
                chapterUid,
                chapterIdx: chapter?.idx ?? chapterUid,
                chapterTitle: chapter?.title ?? '',
                range,
                createTime,
                date: formatUnixDate(createTime),
            });
        }

        for (const review of passageReviews) {
            const chapterUid = num(review.chapterUid, 0);
            const range = text(review.range).trim();
            const key = `${chapterUid}:${range}`;
            if (range && matchedKeys.has(key)) continue;
            const abstract = text(review.abstract).trim();
            const content = text(review.content).trim();
            const body = abstract || content;
            if (!body) continue;
            const createTime = nonNegInt(review.createTime);
            const id = text(review.reviewId).trim() || `review:${bookId}:${chapterUid}:${range}:${createTime}`;
            if (seenIds.has(id)) continue;
            seenIds.add(id);

            const chapter = chapters.get(chapterUid);
            highlights.push({
                id,
                text: body,
                thought: abstract ? content : '',
                chapterUid,
                chapterIdx: chapter?.idx ?? chapterUid,
                chapterTitle: chapter?.title || text(review.chapterTitle).trim(),
                range,
                createTime,
                date: formatUnixDate(createTime),
            });
        }

        highlights.sort((a, b) =>
            a.chapterIdx - b.chapterIdx
            || rangeStart(a.range) - rangeStart(b.range)
            || a.createTime - b.createTime,
        );

        return { bookId, highlights };
    }

    return {
        validateWereadKey,
        fetchWereadNotebooks,
        fetchWereadHighlights,
    };
}
