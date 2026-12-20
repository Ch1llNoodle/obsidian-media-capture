const { test } = require('node:test');
const assert = require('node:assert/strict');
const { attach } = require('./record-fixture.cjs');

const items = [
    ['book', 'book.douban.com/subject/1'], ['movie', 'movie.douban.com/subject/1'],
    ['teleplay', 'm.douban.com/movie/subject/1'], ['music', 'music.douban.com/subject/1'],
    ['game', 'www.douban.com/game/1'], ['theater', 'www.douban.com/location/drama/1'],
    ['note', 'www.douban.com/note/1'],
];
for (const [kind, path] of items) test('normalizes a Douban ' + kind, async () => {
    const page = '<meta content="A &amp; B" property="og:title"><meta property="og:image" content="https://img2.doubanio.com/test.jpg">'
        + '<div id="info">' + (kind === 'teleplay' ? '集数：12' : '片长：90') + '</div><span class="pub-date">2026-12-01 07:15</span>';
    const { records } = attach({ vault: {} }, async () => ({ status: 200, text: page }));
    const item = await records.services.fetchDoubanItem('https://' + path + '/?from=test');
    assert.deepEqual(item, { id: '1', kind, title: 'A & B', url: 'https://' + path.replace('m.douban.com/movie', 'movie.douban.com') + '/',
        cover: 'https://img2.doubanio.com/test.jpg', date: kind === 'note' ? '2026-12-01' : '' });
});

test('checks the current account before sync and keeps credential values out of failures', async () => {
    const secret = 'dbcl2="42:synthetic-value"';
    for (const [cookie, response] of [['', null], ['unrelated=1', null], [secret, { status: 200, text: '<a class="nav-login">' }],
        [secret, { status: 200, text: '<title>豆瓣安全验证</title>' }], [secret, new Error(secret)]]) {
        let requests = 0;
        const { records } = attach({ vault: {} }, async options => {
            requests++; assert.equal(options.url, 'https://book.douban.com/');
            assert.equal(options.headers.Cookie, cookie);
            if (response instanceof Error) throw response;
            return response;
        }, { doubanCookie: cookie });
        await assert.rejects(records.syncDouban({ kind: 'book', path: 'Books.md', catalogs: [], imageFolder: 'image' }, () => assert.fail()),
            err => /Douban/i.test(err.message) && !err.message.includes('synthetic-value'));
        assert.equal(requests, response ? 1 : 0);
    }
});

test('rejects untrusted item URLs, blocked or unrecognized pages and untrusted covers', async () => {
    let requests = 0, text = '<title>豆瓣安全验证</title>';
    const { records, config } = attach({ vault: {} }, async () => { requests++; return { status: 200, text }; });
    const fetch = records.services.fetchDoubanItem;
    for (const url of ['https://douban.com.evil.test/note/1', 'https://fake@www.douban.com/note/1', 'ftp://book.douban.com/subject/1'])
        await assert.rejects(fetch(url));
    assert.equal(requests, 0);
    const url = 'https://book.douban.com/subject/1';
    await assert.rejects(fetch(url));
    text = '<title>Unknown</title>'; await assert.rejects(fetch(url));
    text = '<title>404 Not Found</title><h1>Not found</h1>'; await assert.rejects(fetch(url));
    text = '<h1>Book</h1><meta property="og:image" content="https://img.doubanio.com.evil.test/cover.jpg">';
    assert.equal((await fetch(url)).cover, '');
    text = '<h1>Book</h1><meta property="og:image" content="https://img.doubanio.com/cover.jpg">';
    await assert.rejects(fetch(url, { imageFolder: 'image' }));
    config.modules.douban = false;
    const before = requests;
    await assert.rejects(fetch(url)); await assert.rejects(records.services.searchDouban('Book'));
    await assert.rejects(records.services.validateDoubanLogin());
    assert.equal(requests, before);
});

test('public search returns unique canonical links and reports unavailable results', async () => {
    const target = 'https://www.douban.com/game/1/';
    let text = '<a href="/link2/?url=' + encodeURIComponent(target) + '">Game</a><a href="' + target + '">Game</a>';
    const { records } = attach({ vault: {} }, async options => {
        assert.equal(options.headers.Cookie, undefined);
        return { status: 200, text };
    });
    assert.deepEqual(await records.services.searchDouban('a & b'), [{ title: 'Game', url: target }]);
    text = '<h1>No results</h1>'; await assert.rejects(records.services.searchDouban('missing'), /Paste/);
});

test('downloads only recognized image bytes without sending the session to the CDN', async () => {
    const writes = [];
    const vault = { getAbstractFileByPath: p => p === 'images' ? {path:p} : null, createBinary: async p => writes.push(p) };
    let bytes = new Uint8Array([60,104,49,62]);
    const {records} = attach({vault}, async options => {
        if (options.url === 'https://img2.doubanio.com/poster.png') {
            assert.equal(options.headers?.Cookie, undefined);
            return {status:200,arrayBuffer:bytes.buffer};
        }
        return {status:200,text:'<h1>Poster</h1><meta property="og:image" content="https://img2.doubanio.com/poster.png">'};
    }, {doubanCookie:'dbcl2="42:sample"'});
    const fetch = () => records.services.fetchDoubanItem('https://www.douban.com/game/1/', {imageFolder:'images'});
    await assert.rejects(fetch()); assert.deepEqual(writes, []);
    bytes = new Uint8Array([0x89,0x50,0x4e,0x47]);
    assert.equal((await fetch()).cover,'images/Poster.png');
    assert.deepEqual(writes, ['images/Poster.png']);
});

test('syncDouban supports theater collect and wish pages under location/people and preserves existing titles and covers', async () => {
    const notePath = 'Tracking/Theater.md';
    let note = [
        '### Theater',
        '<!-- douban:start -->',
        '- 2026-12-01 ![|24](<Tracking/image/边城.jpg>) [自定义边城](<https://www.douban.com/location/drama/10944704/>) <!-- douban-state: 想看 --> ^douban-10944704',
        '<!-- douban:end -->',
    ].join('\n');
    const seenUrls = [];
    const vault = {
        getAbstractFileByPath: p => [notePath, 'Tracking/image', 'Tracking/image/边城.jpg'].includes(p) ? { path: p } : null,
        read: async () => note,
        process: async (_file, fn) => { note = fn(note); },
        createFolder: async () => {},
    };
    const { records } = attach({ vault }, async ({ url }) => {
        seenUrls.push(url);
        if (url === 'https://book.douban.com/') return { status: 200, text: '<div class="nav-user-account"></div>' };
        if (url.includes('/location/people/42/drama/collect?')) {
            return {
                status: 200,
                text: '<title>我看过的舞台剧</title><div class="nav-user-account"></div><h1>我看过的舞台剧(1)</h1>'
                    + '<span class="subject-num">1-1&nbsp;/&nbsp;1</span>'
                    + '<div class="grid-view"><div class="item"><div class="pic"><a title="边城" href="https://www.douban.com/location/drama/10944704/"><img src="https://img3.doubanio.com/pview/drama_subject_poster/small/public/test.jpg"></a></div>'
                    + '<div class="info"><ul><li class="title"><a href="https://www.douban.com/location/drama/10944704/"><em>边城</em> / The Border Town</a></li><li><span class="date">2026-12-19</span></li></ul></div></div></div>',
            };
        }
        if (url.includes('/location/people/42/drama/wish?')) {
            return {
                status: 200,
                text: '<title>我想看的舞台剧</title><div class="nav-user-account"></div><span class="subject-num">1-0&nbsp;/&nbsp;0</span><div class="grid-view"></div>',
            };
        }
        throw new Error('Unexpected URL: ' + url);
    }, { doubanCookie: 'dbcl2="42:sample"' });

    let capturedResult;
    await records.syncDouban(
        { kind: 'theater', path: notePath, catalogs: [{ path: notePath }], imageFolder: 'Tracking/image' },
        (latest, captured) => { capturedResult = captured; return latest; },
    );
    assert(seenUrls.some(u => u.includes('/location/people/42/drama/collect?')));
    assert(seenUrls.some(u => u.includes('/location/people/42/drama/wish?')));
    assert(!seenUrls.some(u => u.includes('/drama/do')));
    assert.equal(capturedResult.entries.length, 1);
    assert.equal(capturedResult.entries[0].id, '10944704');
    assert.equal(capturedResult.entries[0].state, 'collect');
    assert.equal(capturedResult.entries[0].date, '2026-12-19');
    assert.equal(capturedResult.entries[0].label, '自定义边城');
    assert.equal(capturedResult.entries[0].cover, 'Tracking/image/边城.jpg');
});

test('syncDouban theater falls back to mode=list when grid omits an item', async () => {
    const notePath = 'Tracking/Theater.md';
    let note = '### Theater\n<!-- douban:start -->\n<!-- douban:end -->\n';
    const vault = {
        getAbstractFileByPath: p => [notePath, 'Tracking/image'].includes(p) ? { path: p } : null,
        read: async () => note,
        process: async (_file, fn) => { note = fn(note); },
        createFolder: async () => {},
    };
    const { records } = attach({ vault }, async ({ url }) => {
        if (url === 'https://book.douban.com/') return { status: 200, text: '<div class="nav-user-account"></div>' };
        if (url.includes('/drama/collect?') && url.includes('mode=grid')) {
            return { status: 200, text: '<title>我看过的舞台剧</title><div class="nav-user-account"></div><h1>我看过的舞台剧(1)</h1><div class="grid-view"></div>' };
        }
        if (url.includes('/drama/collect?') && url.includes('mode=list')) {
            return {
                status: 200,
                text: '<title>我看过的舞台剧</title><div class="nav-user-account"></div><h1>我看过的舞台剧(1)</h1>'
                    + '<ul class="list-view"><li class="item"><div class="item-show"><div class="title"><a href="https://www.douban.com/location/drama/10944704/">边城</a></div><div class="date">2026-12-19</div></div></li></ul>',
            };
        }
        if (url.includes('/drama/wish?')) {
            return { status: 200, text: '<title>我想看的舞台剧</title><div class="nav-user-account"></div><h1>我想看的舞台剧(0)</h1><div class="grid-view"></div>' };
        }
        throw new Error('Unexpected URL: ' + url);
    }, { doubanCookie: 'dbcl2="42:sample"' });

    let capturedResult;
    await records.syncDouban(
        { kind: 'theater', path: notePath, catalogs: [{ path: notePath }], imageFolder: 'Tracking/image' },
        (latest, captured) => { capturedResult = captured; return latest; },
    );
    assert.equal(capturedResult.entries.length, 1);
    assert.equal(capturedResult.entries[0].title, '边城');
    assert.equal(capturedResult.entries[0].date, '2026-12-19');
});

test('syncDouban supports game collect/do/wish pages, ignores popup template script items, and preserves existing titles and covers', async () => {
    const notePath = 'Tracking/Games.md';
    let note = [
        '### Games',
        '<!-- douban:start -->',
        '- 2026-10-01 ![|24](<Tracking/image/风之旅人.jpg>) [自定义风之旅人](<https://www.douban.com/game/11620741/>) <!-- douban-state: 想玩 --> ^douban-11620741',
        '<!-- douban:end -->',
    ].join('\n');
    const seenUrls = [];
    const vault = {
        getAbstractFileByPath: p => [notePath, 'Tracking/image', 'Tracking/image/风之旅人.jpg'].includes(p) ? { path: p } : null,
        read: async () => note,
        process: async (_file, fn) => { note = fn(note); },
        createFolder: async () => {},
    };
    const popupDecoy = '<script type="text/html" id="template-collect-popup"><div class="item item-tags"></div><div class="item"></div></script>';
    const { records } = attach({ vault }, async ({ url }) => {
        seenUrls.push(url);
        if (url === 'https://book.douban.com/') return { status: 200, text: '<div class="nav-user-account"></div>' };
        if (url.includes('/people/42/games?action=collect&start=0')) {
            return {
                status: 200,
                text: '<title>用户玩过的游戏(1)</title><div class="nav-user-account"></div>'
                    + '<div class="game-list game-interest-list"><ul><li>'
                    + '<a class="game-poster" href="https://www.douban.com/game/11620741/"><img src="https://img3.doubanio.com/lpic/s28395460.jpg" alt="风之旅人 Journey" /></a>'
                    + '<div class="game-info"><div class="game-title"><a href="https://www.douban.com/game/11620741/">风之旅人 Journey</a></div>'
                    + '<div class="rating-info"><span class="date">2026-10-28</span></div></div></li></ul></div>'
                    + popupDecoy,
            };
        }
        if (url.includes('/people/42/games?action=do&start=0')) {
            return {
                status: 200,
                text: '<title>用户在玩的游戏(1)</title><div class="nav-user-account"></div>'
                    + '<div class="game-list game-interest-list"><ul><li>'
                    + '<a class="game-poster" href="https://www.douban.com/game/26366277/"><img src="" alt="太空引擎" /></a>'
                    + '<div class="game-info"><div class="game-title"><a href="https://www.douban.com/game/26366277/">太空引擎 SpaceEngine</a></div>'
                    + '<div class="rating-info"><span class="date">2026-12-20</span></div></div></li></ul></div>'
                    + popupDecoy,
            };
        }
        if (url.includes('/people/42/games?action=wish&start=0')) {
            return {
                status: 200,
                text: '<title>用户想玩的游戏(0)</title><div class="nav-user-account"></div><div class="game-list game-interest-list"><ul></ul></div>' + popupDecoy,
            };
        }
        throw new Error('Unexpected URL: ' + url);
    }, { doubanCookie: 'dbcl2="42:sample"' });

    let capturedResult;
    await records.syncDouban(
        { kind: 'game', path: notePath, catalogs: [{ path: notePath }], imageFolder: 'Tracking/image' },
        (latest, captured) => { capturedResult = captured; return latest; },
    );
    assert(seenUrls.some(u => u.includes('/people/42/games?action=collect&start=0')));
    assert(seenUrls.some(u => u.includes('/people/42/games?action=do&start=0')));
    assert(seenUrls.some(u => u.includes('/people/42/games?action=wish&start=0')));
    assert.equal(capturedResult.entries.length, 2);
    const played = capturedResult.entries.find(e => e.id === '11620741');
    const playing = capturedResult.entries.find(e => e.id === '26366277');
    assert.equal(played.state, 'collect');
    assert.equal(played.label, '自定义风之旅人');
    assert.equal(played.cover, 'Tracking/image/风之旅人.jpg');
    assert.equal(playing.state, 'do');
    assert.equal(playing.title, '太空引擎 SpaceEngine');
});
