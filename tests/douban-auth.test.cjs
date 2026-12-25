const { setTimeout: delay } = require('node:timers/promises');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { buildSync } = require('esbuild');

function loadAuthModule(requestImpl = async () => { throw new Error('Unexpected request'); }) {
    const bundle = buildSync({
        stdin: {
            contents: `export * from './src/douban-auth'; export { DoubanLoginModal } from './src/douban-login-modal';`,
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
        const classes = new Set();
        const node = {
            tag,
            children: [],
            style: {},
            hidden: false,
            disabled: false,
            src: '',
            textContent: options.text ?? '',
            ...(options.attr ?? {}),
            ...options,
            classList: {
                add(c) { classes.add(c); },
                remove(c) { classes.delete(c); },
                toggle(c, force) { if (force === undefined ? !classes.has(c) : force) classes.add(c); else classes.delete(c); },
                contains(c) { return classes.has(c); },
            },
            addClass(c) { classes.add(c); },
            empty() { this.children = []; },
            createEl(childTag, childOptions = {}) {
                const child = element(childTag, childOptions);
                this.children.push(child);
                return child;
            },
            createDiv(childOptions = {}) { return this.createEl('div', childOptions); },
            addEventListener(name, fn) { this[name] = fn; },
        };
        return node;
    }

    const notices = [];
    class Modal {
        constructor(app) { this.app = app; this.contentEl = element(); this.isOpen = false; }
        onOpen() {}
        onClose() {}
        open() { this.isOpen = true; this.onOpen(); }
        close() { this.isOpen = false; this.onClose(); }
    }
    class Notice {
        constructor(message) { notices.push(message); }
    }

    const sandbox = {
        module: { exports: {} },
        URL,
        URLSearchParams,
        Uint8Array,
        ArrayBuffer,
        btoa: str => Buffer.from(str, 'binary').toString('base64'),
        window: { setTimeout, clearTimeout },
        setTimeout,
        clearTimeout,
        console,
        require: name => {
            assert.equal(name, 'obsidian');
            return { getLanguage: () => 'zh', requestUrl: requestImpl, Modal, Notice };
        },
    };
    vm.runInNewContext(bundle, sandbox);
    return { ...sandbox.module.exports, notices, all };
}

test('collectCookies merges case-insensitive multi-cookie headers and strips cookie attributes', () => {
    const { collectCookies, formatCookieHeader, safeQrError } = loadAuthModule();
    const jar = new Map();
    collectCookies({
        'X-Douban-NewBID': 'bid-001',
        'Set-Cookie': 'ck=abc123; Path=/; Domain=.douban.com; Expires=Thu, 01 Jan 2099 00:00:00 GMT; HttpOnly, dbcl2="42:secret-token"; Path=/; Max-Age=2592000; Secure; SameSite=Lax',
    }, jar);
    assert.equal(jar.get('bid'), 'bid-001');
    assert.equal(jar.get('ck'), 'abc123');
    assert.equal(jar.get('dbcl2'), '"42:secret-token"');
    assert.equal(jar.has('Path'), false);
    assert.equal(jar.has('Expires'), false);
    const header = formatCookieHeader(jar);
    assert.equal(header, 'bid=bid-001; ck=abc123; dbcl2="42:secret-token"');
    // Clearing a cookie removes it from the jar
    collectCookies({ 'set-cookie': 'ck=; Path=/; Max-Age=0' }, jar);
    assert.equal(jar.has('ck'), false);
    // Error redaction strips sensitive query/cookie values
    const redacted = safeQrError(new Error('failed at ?code=abc999 with dbcl2="42:secret-token"; ck=xyz'));
    assert(!redacted.includes('abc999'));
    assert(!redacted.includes('secret-token'));
    assert(!redacted.includes('xyz'));
});

test('startDoubanQrLogin and pollDoubanQrLogin render QR SVG locally and flow through all login states', async () => {
    const { startDoubanQrLogin, pollDoubanQrLogin } = loadAuthModule();
    const statuses = ['pending', 'scan', 'login'];
    let pollIndex = 0;
    let requestCount = 0;
    const request = async param => {
        requestCount++;
        if (param.url.includes('qrlogin_code')) {
            assert.equal(param.method, 'POST');
            return {
                status: 200,
                headers: { 'x-douban-newbid': 'init-bid' },
                json: {
                    status: 'success',
                    payload: {
                        code: 'qr-token-1',
                        login_url: 'https://accounts.douban.com/passport/qrlogin?code=qr-token-1',
                        img: 'https://img2.doubanio.com/dae/qrgen/v2/https%3A//accounts.douban.com/passport/qrlogin%3Fcode%3Dqr-token-1.png',
                    },
                },
            };
        }
        if (param.url.includes('qrlogin_status')) {
            const loginStatus = statuses[pollIndex++];
            return {
                status: 200,
                headers: loginStatus === 'login'
                    ? { 'set-cookie': 'dbcl2="10086:session-value"; Path=/; HttpOnly, ck=ck99; Path=/' }
                    : {},
                json: { status: 'success', payload: { login_status: loginStatus } },
            };
        }
        throw new Error('Unexpected URL: ' + param.url);
    };

    const session = await startDoubanQrLogin(request);
    assert.equal(requestCount, 1, 'local SVG rendering avoids a second image fetch');
    assert.equal(session.code, 'qr-token-1');
    assert.equal(session.qrContent, 'https://accounts.douban.com/passport/qrlogin?code=qr-token-1');
    assert(session.qrImageSrc.startsWith('data:image/svg+xml;charset=utf-8,'));
    assert(decodeURIComponent(session.qrImageSrc).includes('<svg'));
    assert.equal((await pollDoubanQrLogin(session, request)).state, 'pending');
    assert.equal((await pollDoubanQrLogin(session, request)).state, 'scanned');
    const confirmed = await pollDoubanQrLogin(session, request);
    assert.equal(confirmed.state, 'confirmed');
    assert.equal(confirmed.cookie, 'bid=init-bid; dbcl2="10086:session-value"; ck=ck99');

    // Expired, cancelled, and missing dbcl2 handling
    const expired = await pollDoubanQrLogin(session, async () => ({ status: 200, headers: {}, json: { status: 'success', payload: { login_status: 'invalid' } } }));
    assert.equal(expired.state, 'expired');
    const cancelled = await pollDoubanQrLogin(session, async () => ({ status: 200, headers: {}, json: { status: 'success', payload: { login_status: 'cancel' } } }));
    assert.equal(cancelled.state, 'cancelled');
    const noDbcl2Session = { code: 'qr-token-2', qrContent: 'https://accounts.douban.com/passport/qrlogin?code=qr-token-2', qrImageSrc: 'data:image/svg+xml;charset=utf-8,', cookies: new Map() };
    await assert.rejects(
        pollDoubanQrLogin(noDbcl2Session, async () => ({ status: 200, headers: {}, json: { status: 'success', payload: { login_status: 'login' } } })),
        /未获取到有效登录凭证/,
    );
});

test('resolveQrContent ignores non-Douban URLs and startDoubanQrLogin rejects missing code', async () => {
    const { startDoubanQrLogin, resolveQrContent } = loadAuthModule();
    assert.equal(
        resolveQrContent('abc123', 'https://evil.example/qr', 'https://evil.example/dae/qrgen/v2/x.png'),
        'https://accounts.douban.com/passport/qrlogin?code=abc123',
    );
    await assert.rejects(
        startDoubanQrLogin(async () => ({
            status: 200,
            headers: {},
            json: { status: 'success', payload: {} },
        })),
        /无法加载豆瓣登录二维码/,
    );
    await assert.rejects(
        startDoubanQrLogin(async () => { throw new Error('net::ERR_CONNECTION_RESET at ?code=secret'); }),
        error => error.message.includes('ERR_CONNECTION_RESET') && !error.message.includes('secret'),
    );
});

test('DoubanLoginModal validates before saving, preserves old cookie on verification failure, and cancels polling on close', async () => {
    const { DoubanLoginModal, notices, all } = loadAuthModule();

    // 1. Happy path: pending -> scanned -> confirmed -> validate -> save -> close -> onSuccess
    let savedCookie = 'dbcl2="1:old-cookie"';
    let successCalls = 0;
    const states = [{ state: 'pending' }, { state: 'scanned' }, { state: 'confirmed', cookie: 'dbcl2="42:new-cookie"; ck=ok' }];
    let idx = 0;
    let doneResolve;
    const done = new Promise(resolve => { doneResolve = resolve; });
    const modal = new DoubanLoginModal({}, {
        pollIntervalMs: 1,
        start: async () => ({ code: 'c1', qrImageSrc: 'data:image/png;base64,AA==', cookies: new Map() }),
        poll: async () => states[idx++] ?? { state: 'pending' },
        validate: async cookie => { assert.equal(cookie, 'dbcl2="42:new-cookie"; ck=ok'); return '42'; },
        save: async cookie => { savedCookie = cookie; },
        onSuccess: () => { successCalls++; doneResolve(); },
    });
    modal.open();
    await done;
    assert.equal(savedCookie, 'dbcl2="42:new-cookie"; ck=ok');
    assert.equal(successCalls, 1);
    assert.equal(modal.isOpen, false);
    assert(notices.includes('豆瓣登录成功。'));

    // 2. Validation failure retains old cookie and does not leak secret value in status
    let retainedCookie = 'dbcl2="1:retained"';
    let saveCalled = false;
    let failDone;
    const failPromise = new Promise(resolve => { failDone = resolve; });
    const failingModal = new DoubanLoginModal({}, {
        pollIntervalMs: 1,
        start: async () => ({ code: 'c2', qrImageSrc: 'data:image/png;base64,AA==', cookies: new Map() }),
        poll: async () => ({ state: 'confirmed', cookie: 'dbcl2="99:leaked-secret"' }),
        validate: async () => {
            void delay(10).then(failDone);
            throw new Error('Verification failed for dbcl2="99:leaked-secret"');
        },
        save: async cookie => { saveCalled = true; retainedCookie = cookie; },
        onSuccess: () => { throw new Error('Should not succeed'); },
    });
    failingModal.open();
    await failPromise;
    assert.equal(saveCalled, false);
    assert.equal(retainedCookie, 'dbcl2="1:retained"');
    const statusNode = all(failingModal.contentEl).find(n => n.role === 'status');
    assert(!statusNode.textContent.includes('leaked-secret'));
    failingModal.close();

    // 3. Closing modal cancels pending polling and ignores stale responses
    let staleSave = false;
    let releasePoll;
    const pollGate = new Promise(resolve => { releasePoll = resolve; });
    const closingModal = new DoubanLoginModal({}, {
        pollIntervalMs: 1,
        start: async () => ({ code: 'c3', qrImageSrc: 'data:image/png;base64,AA==', cookies: new Map() }),
        poll: async () => { await pollGate; return { state: 'confirmed', cookie: 'dbcl2="7:stale"' }; },
        validate: async () => '7',
        save: async () => { staleSave = true; },
        onSuccess: () => { staleSave = true; },
    });
    closingModal.open();
    await delay(15);
    closingModal.close();
    releasePoll();
    await delay(15);
    assert.equal(staleSave, false);

    // 4. Exceeding maxPolls marks QR expired and stops polling
    let pollCalls = 0;
    const expiringModal = new DoubanLoginModal({}, {
        pollIntervalMs: 1,
        maxPolls: 2,
        start: async () => ({ code: 'c4', qrImageSrc: 'data:image/png;base64,AA==', cookies: new Map() }),
        poll: async () => { pollCalls++; return { state: 'pending' }; },
        validate: async () => '1',
        save: async () => {},
        onSuccess: () => {},
    });
    expiringModal.open();
    await delay(35);
    assert.equal(pollCalls, 2);
    const expStatus = all(expiringModal.contentEl).find(n => n.role === 'status');
    assert.equal(expStatus.textContent, '二维码已过期，请刷新后重试。');
    expiringModal.close();
});

test('QR login sends unified desktop User-Agent and session cookies, and mergeDoubanCookies safely refreshes auth cookies only', async () => {
    const { DOUBAN_USER_AGENT, mergeDoubanCookies, startDoubanQrLogin, pollDoubanQrLogin } = loadAuthModule();
    const seenHeaders = [];
    const request = async param => {
        seenHeaders.push(param.headers);
        if (param.url.includes('qrlogin_code')) {
            return { status: 200, headers: { 'x-douban-newbid': 'bid-qr-1' }, json: { status: 'success', payload: { code: 'qr-ua' } } };
        }
        return { status: 200, headers: {}, json: { status: 'success', payload: { login_status: 'pending' } } };
    };
    const session = await startDoubanQrLogin(request);
    await pollDoubanQrLogin(session, request);
    assert.equal(seenHeaders[0]['User-Agent'], DOUBAN_USER_AGENT);
    assert.equal(seenHeaders[1]['User-Agent'], DOUBAN_USER_AGENT);
    assert.equal(seenHeaders[1].Cookie, 'bid=bid-qr-1');

    const base = 'bid=old-bid; dbcl2="42:token-1"; ck=old-ck';
    assert.equal(
        mergeDoubanCookies(base, {
            'x-douban-newbid': 'new-bid',
            'set-cookie': 'dbcl2="42:token-2"; Path=/; HttpOnly, ck=new-ck; Path=/, ap_v=0,6.0; Path=/, ll="118281"; Path=/',
        }),
        'bid=new-bid; dbcl2="42:token-2"; ck=new-ck',
    );
    // Unrelated tracking cookies or unchanged auth cookies do not trigger a write
    assert.equal(mergeDoubanCookies(base, { 'set-cookie': 'ap_v=0,6.0; Path=/, push_noty_num=0; Path=/' }), null);
    assert.equal(mergeDoubanCookies(base, { 'set-cookie': 'dbcl2="42:token-1"; Path=/' }), null);
    // Destructive or cross-account dbcl2 updates are rejected
    assert.equal(mergeDoubanCookies(base, { 'set-cookie': 'dbcl2=; Path=/; Max-Age=0' }), null);
    assert.equal(mergeDoubanCookies(base, { 'set-cookie': 'dbcl2=deleted; Path=/' }), null);
    assert.equal(mergeDoubanCookies(base, { 'set-cookie': 'dbcl2="999:other-account"; Path=/' }), null);
});
