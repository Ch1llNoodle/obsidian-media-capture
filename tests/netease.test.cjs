const { test } = require('node:test');
const assert = require('node:assert/strict');
const nodeCrypto = require('node:crypto');
const path = require('node:path');
const vm = require('node:vm');
const { buildSync } = require('esbuild');
const { attach } = require('./record-fixture.cjs');

function loadNeteaseModule(requestImpl = async () => { throw new Error('Unexpected request'); }) {
    const bundle = buildSync({
        stdin: {
            contents: `export * from './src/netease-auth'; export * from './src/netease-client'; export { NeteaseLoginModal } from './src/netease-login-modal';`,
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
        BigInt,
        TextEncoder,
        crypto: globalThis.crypto,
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

test('encryptWeapi matches Node AES-128-CBC and textbook RSA encryption byte-for-byte', async () => {
    const { encryptWeapi } = loadNeteaseModule();
    const secret = '0123456789abcdef';
    const payload = { ids: '[186016]', level: 'exhigh', encodeType: 'mp3', csrf_token: 'tok1' };
    const result = await encryptWeapi(payload, secret);

    const aes = (text, key) => {
        const cipher = nodeCrypto.createCipheriv('aes-128-cbc', Buffer.from(key, 'utf8'), Buffer.from('0102030405060708', 'utf8'));
        return Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]).toString('base64');
    };
    const expectedParams = aes(aes(JSON.stringify(payload), '0CoJUm6Qyw8W8jud'), secret);
    assert.equal(result.params, expectedParams);

    const pem = '-----BEGIN PUBLIC KEY-----\nMIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDgtQn2JZ34ZC28NWYpAUd98iZ37BUrX/aKzmFbt7clFSs6sXqHauqKWqdtLkF2KexO40H1YTX8z2lSgBBOAxLsvaklV8k4cBFK9snQXE9/DDaFt6Rr7iVZMldczhC0JNgTz+SHXT6CBHuX3e9SdB1Ua44oncaTWz7OBGLbCiK45wIDAQAB\n-----END PUBLIC KEY-----';
    const reversed = Buffer.from(secret.split('').reverse().join(''), 'utf8');
    const padded = Buffer.concat([Buffer.alloc(128 - reversed.length), reversed]);
    const expectedSecKey = nodeCrypto.publicEncrypt({ key: pem, padding: nodeCrypto.constants.RSA_NO_PADDING }, padded).toString('hex');
    assert.equal(result.encSecKey, expectedSecKey);
});

test('parseNeteaseSongInput parses track links, share text, markdown links, short links and rejects untrusted hosts', () => {
    const { parseNeteaseSongInput } = loadNeteaseModule();
    const plain = value => ({ ...value });
    assert.deepEqual(plain(parseNeteaseSongInput('186016')), { kind: 'id', id: '186016' });
    assert.deepEqual(plain(parseNeteaseSongInput('https://music.163.com/#/song?id=186016')), { kind: 'id', id: '186016' });
    assert.deepEqual(plain(parseNeteaseSongInput('https://music.163.com/song?id=186016&uct2=abc')), { kind: 'id', id: '186016' });
    assert.deepEqual(plain(parseNeteaseSongInput('https://y.music.163.com/m/song?id=202369&userid=1')), { kind: 'id', id: '202369' });
    assert.deepEqual(plain(parseNeteaseSongInput('[晴天 - 周杰伦](https://music.163.com/song?id=186016)')), { kind: 'id', id: '186016' });
    assert.deepEqual(
        plain(parseNeteaseSongInput('分享周杰伦的单曲《晴天》: https://163cn.tv/abcXYZ (@网易云音乐)')),
        { kind: 'short', url: 'https://163cn.tv/abcXYZ' },
    );
    assert.throws(() => parseNeteaseSongInput('https://evil.example/song?id=186016'), /仅支持网易云音乐单曲链接/);
    assert.throws(() => parseNeteaseSongInput('https://music.163.com/#/playlist?id=12345'), /未在网易云链接中识别到单曲 ID/);
});

test('startNeteaseQrLogin and pollNeteaseQrLogin handle all QR states and redact sensitive cookies in errors', async () => {
    const { startNeteaseQrLogin, pollNeteaseQrLogin, safeNeteaseError } = loadNeteaseModule();
    const responses = [
        { status: 200, headers: {}, json: { code: 801 } },
        { status: 200, headers: {}, json: { code: 802, nickname: '雪暴' } },
        {
            status: 200,
            headers: { 'set-cookie': 'MUSIC_U=secret-music-u; Path=/; HttpOnly, __csrf=csrf-tok; Path=/' },
            json: { code: 803 },
        },
    ];
    let index = 0;
    const request = async param => {
        assert.equal(param.method, 'POST');
        assert(param.body.includes('params=') && param.body.includes('encSecKey='));
        if (param.url.includes('qrcode/unikey')) {
            return { status: 200, headers: {}, json: { code: 200, unikey: 'uk-12345' } };
        }
        return responses[index++];
    };
    const session = await startNeteaseQrLogin(request);
    assert.equal(session.key, 'uk-12345');
    assert.equal(session.qrContent, 'https://music.163.com/login?codekey=uk-12345');
    assert(session.qrImageSrc.startsWith('data:image/svg+xml'));

    assert.deepEqual({ ...(await pollNeteaseQrLogin(session, request)) }, { state: 'pending' });
    assert.deepEqual({ ...(await pollNeteaseQrLogin(session, request)) }, { state: 'scanned', nickname: '雪暴' });
    const confirmed = await pollNeteaseQrLogin(session, request);
    assert.equal(confirmed.state, 'confirmed');
    assert(confirmed.cookie.includes('MUSIC_U=secret-music-u'));
    assert(confirmed.cookie.includes('__csrf=csrf-tok'));

    const redacted = safeNeteaseError(new Error('failed MUSIC_U=secret-music-u; __csrf=csrf-tok ?codekey=uk-12345'));
    assert(!redacted.includes('secret-music-u'));
    assert(!redacted.includes('csrf-tok'));
    assert(!redacted.includes('uk-12345'));
});

test('NeteaseLoginModal validates and saves cookie on confirmation', async () => {
    const { NeteaseLoginModal, notices } = loadNeteaseModule();
    let saved = '';
    let succeeded = false;
    const modal = new NeteaseLoginModal({}, {
        start: async () => ({ key: 'k1', qrContent: 'https://music.163.com/login?codekey=k1', qrImageSrc: 'data:image/svg+xml,ok', cookies: new Map() }),
        poll: async () => ({ state: 'confirmed', cookie: 'MUSIC_U=u1; __csrf=c1' }),
        validate: async cookie => {
            assert.equal(cookie, 'MUSIC_U=u1; __csrf=c1');
            return { userId: '1001', nickname: '雪暴', vipType: 11, isVip: true };
        },
        save: async cookie => { saved = cookie; },
        onSuccess: () => { succeeded = true; },
        pollIntervalMs: 5,
    });
    modal.open();
    await new Promise(resolve => setTimeout(resolve, 40));
    assert.equal(saved, 'MUSIC_U=u1; __csrf=c1');
    assert.equal(succeeded, true);
    assert.equal(modal.isOpen, false);
    assert(notices.some(msg => msg.includes('雪暴')));
});

test('CaptureRecords NetEase services validate account, resolve short links, fetch metadata and stream with fallback', async () => {
    const requests = [];
    const { records } = attach({ vault: { configDir: '.obsidian', getAbstractFileByPath: () => null } }, async param => {
        requests.push(param);
        if (param.url === 'https://163cn.tv/short1') {
            return { status: 302, headers: { location: 'https://y.music.163.com/m/song?id=186016' }, text: '', json: {} };
        }
        if (param.url.includes('/weapi/w/nuser/account/get')) {
            assert(param.headers.Cookie.includes('MUSIC_U=vip-token'));
            assert(param.headers.Cookie.includes('os=pc'));
            return { status: 200, headers: {}, json: { code: 200, account: { id: 42, vipType: 11 }, profile: { nickname: '测试会员' } } };
        }
        if (param.url.includes('/weapi/v3/song/detail')) {
            return {
                status: 200,
                headers: {},
                json: {
                    code: 200,
                    songs: [{
                        id: 186016,
                        name: '晴天',
                        ar: [{ name: '周杰伦' }],
                        al: { name: '叶惠美', picUrl: 'http://p1.music.126.net/cover.jpg' },
                        dt: 269000,
                        fee: 1,
                    }],
                },
            };
        }
        if (param.url.includes('/weapi/song/enhance/player/url/v1')) {
            const count = requests.filter(r => r.url.includes('player/url/v1')).length;
            if (count === 1) {
                return { status: 200, headers: {}, json: { code: 200, data: [{ id: 186016, url: null }] } };
            }
            return {
                status: 200,
                headers: {},
                json: {
                    code: 200,
                    data: [{
                        id: 186016,
                        url: 'http://m701.music.126.net/track.mp3',
                        level: 'standard',
                        type: 'mp3',
                        br: 128000,
                        time: 269000,
                        freeTrialInfo: null,
                    }],
                },
            };
        }
        throw new Error(`Unexpected URL: ${param.url}`);
    }, { neteaseCookie: 'MUSIC_U=vip-token; __csrf=tok' });

    assert.equal(records.services.hasNeteaseLogin(), true);
    const account = await records.services.validateNeteaseLogin();
    assert.deepEqual(account, { userId: '42', nickname: '测试会员', vipType: 11, isVip: true });

    const song = await records.services.fetchNeteaseSong('https://163cn.tv/short1');
    assert.equal(song.id, '186016');
    assert.equal(song.title, '晴天');
    assert.equal(song.artistText, '周杰伦');
    assert.equal(song.album, '叶惠美');
    assert.equal(song.cover, 'https://p1.music.126.net/cover.jpg');
    assert.equal(song.durationMs, 269000);

    const stream = await records.services.fetchNeteaseSongUrl('186016');
    assert.equal(stream.url, 'https://m701.music.126.net/track.mp3');
    assert.equal(stream.isTrial, false);
    assert.equal(stream.level, 'standard');
    assert.equal(requests.filter(r => r.url.includes('player/url/v1')).length, 2);
});

test('fetchNeteaseSong caches *.music.126.net cover into requested imageFolder', async () => {
    const written = new Map();
    const jpg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]).buffer;
    const { records } = attach({
        vault: {
            configDir: '.obsidian',
            getAbstractFileByPath: p => written.get(p) ?? null,
            createFolder: async () => {},
            createBinary: async (p, buf) => { written.set(p, { path: p, stat: { size: buf.byteLength } }); },
        },
    }, async param => {
        if (param.url.includes('/weapi/v3/song/detail')) {
            return {
                status: 200,
                headers: {},
                json: {
                    code: 200,
                    songs: [{
                        id: 28977939,
                        name: "I'll Keep Coming",
                        ar: [{ name: 'Low Roar' }],
                        al: { name: '0', picUrl: 'http://p2.music.126.net/cover-lowroar.jpg' },
                        dt: 352000,
                        fee: 1,
                    }],
                },
            };
        }
        if (param.url === 'https://p2.music.126.net/cover-lowroar.jpg') {
            return { status: 200, headers: { 'content-length': String(jpg.byteLength) }, arrayBuffer: jpg };
        }
        throw new Error(`Unexpected URL: ${param.url}`);
    }, { neteaseCookie: 'MUSIC_U=vip-token' });

    const song = await records.services.fetchNeteaseSong('28977939', { imageFolder: 'Tracking/image' });
    assert.equal(song.cover, "Tracking/image/I'll Keep Coming 28977939.jpg");
    assert(written.has(song.cover));
});
