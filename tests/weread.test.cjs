const { test } = require('node:test');
const assert = require('node:assert/strict');
const { attach, clients } = require('./record-fixture.cjs');

test('WeRead validates key and paginates notebooks while guarding duplicate cursors', async () => {
    const calls = [];
    const weread = clients(async request => {
        const body = JSON.parse(request.body);
        calls.push({ url: request.url, auth: request.headers.Authorization, body });
        if (body.api_name === '/_list') return { status: 200, json: { errcode: 0, apis: ['/user/notebooks'] } };
        if (body.api_name === '/user/notebooks' && body.lastSort === undefined) {
            return {
                status: 200,
                json: {
                    hasMore: 1,
                    books: [
                        { book: { bookId: '101', title: 'Sample Book One', author: 'Author A', cover: 'https://example.test/s_1.jpg', type: 0 }, noteCount: 3, reviewCount: 1, sort: 1700000200 },
                        { book: { bookId: '102', title: 'Sample Article Feed', author: 'Author B', cover: '', type: 3 }, noteCount: 2, reviewCount: 0, sort: 1700000100 },
                    ],
                },
            };
        }
        if (body.api_name === '/user/notebooks' && body.lastSort === 1700000100) {
            return {
                status: 200,
                json: {
                    hasMore: 0,
                    books: [
                        { book: { bookId: '101', title: 'Duplicate Entry', author: 'Author A', cover: '', type: 0 }, noteCount: 3, reviewCount: 1, sort: 1700000200 },
                        { book: { bookId: '103', title: 'Sample Book Two', author: 'Author C', cover: 'https://example.test/s_3.jpg', type: 0 }, noteCount: 5, reviewCount: 0, sort: 1700000050 },
                    ],
                },
            };
        }
        throw new Error(`Unexpected api_name: ${body.api_name}`);
    }).weread;

    assert.equal(await weread.validateWereadKey('Bearer wrk-synthetic-token'), true);
    const notebooks = await weread.fetchWereadNotebooks('wrk-synthetic-token');
    assert.equal(calls[0].url, 'https://i.weread.qq.com/api/agent/gateway');
    assert.equal(calls[0].auth, 'Bearer wrk-synthetic-token');
    assert.equal(calls[0].body.skill_version, '1.0.7');
    assert.deepEqual(notebooks.map(item => item.bookId), ['101', '102', '103']);
    assert.equal(notebooks[0].cover, 'https://example.test/t7_1.jpg');
    assert.equal(notebooks[1].bookType, 3);
    assert.equal(notebooks[2].noteCount, 5);
});

test('WeRead merges highlights with matching thoughts, keeps unmatched passage thoughts, and sorts in reading order', async () => {
    const t1 = Math.floor(Date.UTC(2026, 4, 10, 12, 0, 0) / 1000);
    const t2 = Math.floor(Date.UTC(2026, 4, 11, 12, 0, 0) / 1000);
    const t3 = Math.floor(Date.UTC(2026, 4, 12, 12, 0, 0) / 1000);
    const weread = clients(async request => {
        const body = JSON.parse(request.body);
        if (body.api_name === '/book/bookmarklist') {
            return {
                status: 200,
                json: {
                    chapters: [
                        { chapterUid: 20, chapterIdx: 2, title: 'Chapter Two' },
                        { chapterUid: 10, chapterIdx: 1, title: 'Chapter One' },
                    ],
                    updated: [
                        { bookmarkId: 'bm-2', chapterUid: 20, range: '100-140', markText: 'Second chapter quote.', createTime: t2 },
                        { bookmarkId: 'bm-1', chapterUid: 10, range: '50-90', markText: 'First chapter quote.', createTime: t1 },
                        { bookmarkId: 'bm-empty', chapterUid: 10, range: '1-5', markText: '   ', createTime: t1 },
                    ],
                },
            };
        }
        if (body.api_name === '/review/list/mine') {
            return {
                status: 200,
                json: {
                    hasMore: 0,
                    synckey: 99,
                    reviews: [
                        { reviewId: 'rv-1', review: { reviewId: 'rv-1', chapterUid: 10, range: '50-90', abstract: 'First chapter quote.', content: 'Thought on first quote.', type: 1, createTime: t1 } },
                        { reviewId: 'rv-2', review: { reviewId: 'rv-2', chapterUid: 10, range: '120-160', abstract: 'Thought-only passage.', content: 'Standalone passage reflection.', type: 1, createTime: t3 } },
                        { reviewId: 'rv-book', review: { reviewId: 'rv-book', content: 'Whole book summary review.', type: 4, createTime: t3 } },
                    ],
                },
            };
        }
        throw new Error(`Unexpected api_name: ${body.api_name}`);
    }).weread;

    const result = await weread.fetchWereadHighlights('wrk-synthetic-token', '101');
    assert.equal(result.bookId, '101');
    assert.equal(result.highlights.length, 3);
    assert.deepEqual(result.highlights.map(item => item.id), ['bm-1', 'rv-2', 'bm-2']);
    assert.equal(result.highlights[0].chapterTitle, 'Chapter One');
    assert.equal(result.highlights[0].thought, 'Thought on first quote.');
    assert.equal(result.highlights[0].date, '2026-05-10');
    assert.equal(result.highlights[1].text, 'Thought-only passage.');
    assert.equal(result.highlights[1].thought, 'Standalone passage reflection.');
    assert.equal(result.highlights[2].chapterTitle, 'Chapter Two');
    assert.equal(result.highlights[2].thought, '');
});

test('WeRead rejects missing key, auth errors, upgrade_info, and disabled reading module without leaking secret', async () => {
    const secret = 'wrk-private-secret-value';
    await assert.rejects(clients(async () => ({ status: 200, json: {} })).weread.fetchWereadNotebooks(''), /API Key/);
    await assert.rejects(
        clients(async () => ({ status: 401, json: { errcode: -2012, errmsg: 'unauthorized' } })).weread.fetchWereadNotebooks(secret),
        error => /无效|失效/.test(error.message) && !error.message.includes(secret),
    );
    await assert.rejects(
        clients(async () => ({ status: 200, json: { upgrade_info: { latest_version: '2.0.0' } } })).weread.fetchWereadNotebooks(secret),
        error => /升级/.test(error.message) && !error.message.includes(secret),
    );
    await assert.rejects(
        clients(async () => ({ status: 429, json: {} })).weread.fetchWereadNotebooks(secret),
        error => /频繁/.test(error.message) && !error.message.includes(secret),
    );

    const app = { vault: { getAbstractFileByPath: () => null, getMarkdownFiles: () => [] }, fileManager: {}, metadataCache: {} };
    const { records, config } = attach(app, async () => ({ status: 200, json: { books: [], hasMore: 0 } }), { wereadApiKey: secret });
    assert.deepEqual(await records.services.fetchWereadNotebooks(), []);
    config.modules.reading = false;
    await assert.rejects(records.services.fetchWereadNotebooks(), /enable/i);
});

test('WeRead QR auth starts session, handles OTP and login confirmation, exchanges API key, and redacts secrets', async () => {
    const path = require('node:path');
    const vm = require('node:vm');
    const { buildSync } = require('esbuild');
    const bundle = buildSync({
        stdin: {
            contents: "export * from './src/weread-auth'; export { WereadLoginModal } from './src/weread-login-modal';",
            resolveDir: path.resolve(__dirname, '..'),
            loader: 'ts',
        },
        bundle: true,
        format: 'cjs',
        platform: 'browser',
        external: ['obsidian'],
        write: false,
    }).outputFiles[0].text;

    const all = node => [node, ...node.children.flatMap(all)];
    function element(tag = 'div', options = {}) {
        const node = {
            tag,
            children: [],
            value: options.value ?? '',
            hidden: false,
            disabled: false,
            classList: { toggle() {}, add() {} },
            ...options,
            addClass() {},
            empty() { this.children = []; },
            focus() {},
            createEl(childTag, childOpts = {}) {
                const child = element(childTag, childOpts);
                this.children.push(child);
                return child;
            },
            createDiv(childOpts) { return this.createEl('div', childOpts); },
            addEventListener(name, fn) { this[name] = fn; },
        };
        return node;
    }
    const notices = [];
    class Modal {
        constructor(app) { this.app = app; this.contentEl = element(); this.modalEl = element(); }
        onOpen() {}
        onClose() {}
        open() { this.onOpen(); }
        close() { this.closedFlag = true; this.onClose(); }
    }
    class Notice { constructor(msg) { notices.push(msg); } }

    const sandbox = {
        module: { exports: {} },
        URL,
        URLSearchParams,
        require: () => ({
            Modal,
            Notice,
            getLanguage: () => 'zh',
            requestUrl: async () => { throw new Error('Unexpected default request'); },
        }),
    };
    vm.runInNewContext(bundle, sandbox);
    const { startWereadQrLogin, pollWereadQrLogin, exchangeWereadApiKey, safeWereadQrError, WereadLoginModal } = sandbox.module.exports;

    const seen = [];
    const mockRequest = async param => {
        seen.push(param);
        if (param.url.includes('/api/auth/getLoginUid')) {
            return { status: 200, headers: { 'set-cookie': 'wr_fp=fp123; Path=/' }, json: { uid: 'uid-synthetic-1' } };
        }
        if (param.url.includes('/api/auth/getLoginInfo')) {
            const url = new URL(param.url);
            if (!url.searchParams.get('otp')) {
                return { status: 200, headers: {}, json: { succeed: false, logicCode: 'NEED_OTP' } };
            }
            if (url.searchParams.get('otp') === '0000') {
                return { status: 200, headers: {}, json: { succeed: false, logicCode: 'OTP_NOT_MATCH' } };
            }
            return {
                status: 200,
                headers: {},
                json: { succeed: true, webLoginVid: 424242, accessToken: 'skey-synthetic-abc' },
            };
        }
        if (param.url.includes('/api/skills/apikeyGet')) {
            assert.equal(param.headers['x-vid'], '424242');
            assert.equal(param.headers['x-skey'], 'skey-synthetic-abc');
            assert(param.headers.Cookie.includes('wr_vid=424242'));
            assert(param.headers.Cookie.includes('wr_skey=skey-synthetic-abc'));
            return { status: 200, headers: {}, json: { apikey: 'wrk-synthetic-key-999' } };
        }
        throw new Error(`Unexpected URL: ${param.url}`);
    };

    const session = await startWereadQrLogin(mockRequest);
    assert.equal(session.uid, 'uid-synthetic-1');
    assert.equal(session.qrContent, 'https://weread.qq.com/web/confirm?uid=uid-synthetic-1');
    assert(session.qrImageSrc.startsWith('data:image/svg+xml;charset=utf-8,'));

    assert.equal((await pollWereadQrLogin(session, '', mockRequest)).state, 'need_otp');
    assert.equal((await pollWereadQrLogin(session, '0000', mockRequest)).state, 'otp_invalid');
    const confirmed = await pollWereadQrLogin(session, '1234', mockRequest);
    assert.equal(confirmed.state, 'confirmed');
    const apiKey = await exchangeWereadApiKey(confirmed.auth, mockRequest);
    assert.equal(apiKey, 'wrk-synthetic-key-999');

    const redacted = safeWereadQrError(new Error('fail uid=secret1 wr_skey=secret2 wrk-secret3'));
    assert(!redacted.includes('secret1'));
    assert(!redacted.includes('secret2'));
    assert(!redacted.includes('secret3'));
    assert(!safeWereadQrError('uid=demo&otp=5678').includes('5678'));
    await assert.rejects(pollWereadQrLogin(session, '5678', async p => { throw Error(p.url); }),
        error => !error.message.includes('5678') && !error.message.includes(session.uid));

    // Modal end-to-end flow: open -> NEED_OTP -> submit OTP -> exchange -> validate -> save -> close
    let savedKey = '';
    let validatedKey = '';
    let refreshed = false;
    const modal = new WereadLoginModal({}, {
        start: () => startWereadQrLogin(mockRequest),
        poll: (s, otp) => pollWereadQrLogin(s, otp, mockRequest),
        exchange: auth => exchangeWereadApiKey(auth, mockRequest),
        validate: async key => { validatedKey = key; return true; },
        save: async key => { savedKey = key; },
        onSuccess: () => { refreshed = true; },
    });
    modal.open();
    await new Promise(resolve => setImmediate(resolve));
    const otpInput = all(modal.contentEl).find(node => node.tag === 'input');
    const submitBtn = all(modal.contentEl).find(node => node.tag === 'button' && node.text === '提交验证码');
    assert(otpInput && submitBtn);
    otpInput.value = '1234';
    submitBtn.click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(validatedKey, 'wrk-synthetic-key-999');
    assert.equal(savedKey, 'wrk-synthetic-key-999');
    assert.equal(refreshed, true);
    assert.equal(modal.closedFlag, true);
    assert(notices.some(msg => msg.includes('获取成功')));
});

test('WeRead refuses an incomplete notebook list if pagination stalls',async()=>{
    for(const books of [[],[{book:{bookId:'1',title:'One'},sort:10}]]){
        const api=clients(async()=>({status:200,json:{hasMore:1,books}})).weread;
        await assert.rejects(api.fetchWereadNotebooks('test'),/分页/);
    }
});
