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
        '- 2026-12-01 ![|24](<Tracking/image/sample-play.jpg>) [Custom Play Title](<https://www.douban.com/location/drama/10001/>) <!-- douban-state: 想看 --> ^douban-10001',
        '<!-- douban:end -->',
    ].join('\n');
    const seenUrls = [];
    const vault = {
        getAbstractFileByPath: p => [notePath, 'Tracking/image', 'Tracking/image/sample-play.jpg'].includes(p) ? { path: p } : null,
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
                    + '<div class="grid-view"><div class="item"><div class="pic"><a title="Sample Play" href="https://www.douban.com/location/drama/10001/"><img src="https://img3.doubanio.com/pview/drama_subject_poster/small/public/sample.jpg"></a></div>'
                    + '<div class="info"><ul><li class="title"><a href="https://www.douban.com/location/drama/10001/"><em>Sample Play</em> / Original Title</a></li><li><span class="date">2026-12-19</span></li></ul></div></div></div>',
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
    assert.equal(capturedResult.entries[0].id, '10001');
    assert.equal(capturedResult.entries[0].state, 'collect');
    assert.equal(capturedResult.entries[0].date, '2026-12-19');
    assert.equal(capturedResult.entries[0].label, 'Custom Play Title');
    assert.equal(capturedResult.entries[0].cover, 'Tracking/image/sample-play.jpg');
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
                    + '<ul class="list-view"><li class="item"><div class="item-show"><div class="title"><a href="https://www.douban.com/location/drama/10001/">Sample Play</a></div><div class="date">2026-12-19</div></div></li></ul>',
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
    assert.equal(capturedResult.entries[0].title, 'Sample Play');
    assert.equal(capturedResult.entries[0].date, '2026-12-19');
});

test('syncDouban supports game collect/do/wish pages, ignores popup template script items, and preserves existing titles and covers', async () => {
    const notePath = 'Tracking/Games.md';
    let note = [
        '### Games',
        '<!-- douban:start -->',
        '- 2026-10-01 ![|24](<Tracking/image/sample-game.jpg>) [Custom Game Title](<https://www.douban.com/game/20001/>) <!-- douban-state: 想玩 --> ^douban-20001',
        '<!-- douban:end -->',
    ].join('\n');
    const seenUrls = [];
    const vault = {
        getAbstractFileByPath: p => [notePath, 'Tracking/image', 'Tracking/image/sample-game.jpg'].includes(p) ? { path: p } : null,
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
                    + '<a class="game-poster" href="https://www.douban.com/game/20001/"><img src="https://img3.doubanio.com/lpic/sample1.jpg" alt="Sample Game" /></a>'
                    + '<div class="game-info"><div class="game-title"><a href="https://www.douban.com/game/20001/">Sample Game</a></div>'
                    + '<div class="rating-info"><span class="date">2026-10-28</span></div></div></li></ul></div>'
                    + popupDecoy,
            };
        }
        if (url.includes('/people/42/games?action=do&start=0')) {
            return {
                status: 200,
                text: '<title>用户在玩的游戏(1)</title><div class="nav-user-account"></div>'
                    + '<div class="game-list game-interest-list"><ul><li>'
                    + '<a class="game-poster" href="https://www.douban.com/game/20002/"><img src="" alt="Second Game" /></a>'
                    + '<div class="game-info"><div class="game-title"><a href="https://www.douban.com/game/20002/">Second Game</a></div>'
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
    const played = capturedResult.entries.find(e => e.id === '20001');
    const playing = capturedResult.entries.find(e => e.id === '20002');
    assert.equal(played.state, 'collect');
    assert.equal(played.label, 'Custom Game Title');
    assert.equal(played.cover, 'Tracking/image/sample-game.jpg');
    assert.equal(playing.state, 'do');
    assert.equal(playing.title, 'Second Game');
});

test('fetchDoubanItem and syncDouban extract book author and optionally strip edition suffixes', async () => {
    const notePath = 'Tracking/Reading.md';
    let note = '### Reading\n<!-- douban:start -->\n<!-- douban:end -->\n';
    const vault = {
        getAbstractFileByPath: p => [notePath, 'Tracking/image'].includes(p) ? { path: p } : null,
        read: async () => note,
        process: async (_file, fn) => { note = fn(note); },
        createFolder: async () => {},
    };
    const { records, config } = attach({ vault }, async ({ url }) => {
        if (url === 'https://book.douban.com/') return { status: 200, text: '<div class="nav-user-account"></div>' };
        if (url === 'https://book.douban.com/subject/36000001/') {
            return {
                status: 200,
                text: '<title>大唐气象（全三册） (豆瓣)</title><meta property="og:title" content="大唐气象（全三册）"><meta property="og:url" content="https://book.douban.com/subject/36000001/">'
                    + '<script type="application/ld+json">{"@type":"Book","name":"大唐气象（全三册）","author":[{"@type":"Person","name":"渤海小吏"}]}</script>',
            };
        }
        if (url === 'https://book.douban.com/subject/36000002/') {
            return {
                status: 200,
                text: '<title>失控（全人类的最终命运和结局） (豆瓣)</title><meta property="og:title" content="失控（全人类的最终命运和结局）"><meta property="og:url" content="https://book.douban.com/subject/36000002/">'
                    + '<div id="info"><span><span class="pl"> 作者</span>: <a href="/author/1/">[美] 凯文·凯利</a></span><br/><span><span class="pl"> 译者</span>: <a href="/t/1/">东西文库</a> / <a href="/t/2/">张行舟</a></span><br/><span class="pl">出版社:</span> 新星出版社<br/></div>',
            };
        }
        if (url.includes('book.douban.com/people/42/do?')) {
            return {
                status: 200,
                text: '<title>我在读的书(1)</title><div class="nav-user-account"></div>'
                    + '<ul class="interest-list"><li class="subject-item"><div class="info"><h2><a href="https://book.douban.com/subject/36000001/" title="大唐气象（精装版）（全三册）">大唐气象（精装版）（全三册）</a></h2>'
                    + '<div class="pub">渤海小吏 / 天津人民出版社 / 2024-7 / 168.00元</div><span class="date">2026-12-20 在读</span></div></li></ul>',
            };
        }
        if (url.includes('book.douban.com/people/42/collect?') || url.includes('book.douban.com/people/42/wish?')) {
            return { status: 200, text: '<title>我的书(0)</title><div class="nav-user-account"></div><ul class="interest-list"></ul>' };
        }
        throw new Error('Unexpected URL: ' + url);
    }, { doubanCookie: 'dbcl2="42:sample"' });

    // Default: both stripBookEditionSuffix and includeBookCredits are false.
    assert.equal(records.bookCreditsEnabled(), false);
    const rawBook = await records.services.fetchDoubanItem('https://book.douban.com/subject/36000001/');
    assert.equal(rawBook.title, '大唐气象（全三册）');
    assert.equal(rawBook.author, undefined);
    assert.equal(rawBook.translator, undefined);

    // Enabled: strips edition/volume suffixes, preserves genuine subtitle, extracts author & translator.
    config.stripBookEditionSuffix = true;
    config.includeBookCredits = true;
    assert.equal(records.bookCreditsEnabled(), true);
    const cleanedBook = await records.services.fetchDoubanItem('https://book.douban.com/subject/36000001/');
    assert.equal(cleanedBook.title, '大唐气象');
    assert.equal(cleanedBook.author, '渤海小吏');
    assert.equal(cleanedBook.translator, undefined);

    const subtitleBook = await records.services.fetchDoubanItem('https://book.douban.com/subject/36000002/');
    assert.equal(subtitleBook.title, '失控（全人类的最终命运和结局）');
    assert.equal(subtitleBook.author, '[美] 凯文·凯利');
    assert.equal(subtitleBook.translator, '东西文库 / 张行舟');

    let capturedResult;
    await records.syncDouban(
        { kind: 'book', path: notePath, catalogs: [{ path: notePath }], imageFolder: 'Tracking/image' },
        (latest, captured) => { capturedResult = captured; return latest; },
    );
    assert.equal(capturedResult.entries.length, 1);
    assert.equal(capturedResult.entries[0].title, '大唐气象');
    assert.equal(capturedResult.entries[0].label, '大唐气象');
    assert.equal(capturedResult.entries[0].author, '渤海小吏');
    assert.equal(capturedResult.entries[0].originalTitle, '大唐气象（精装版）（全三册）');
});

test('Douban validate, item fetch, and sync send unified Chrome User-Agent and persist refreshed auth cookies without clobbering concurrent logins', async () => {
    const notePath = 'Tracking/Reading.md';
    let note = '### Reading\n<!-- douban:start -->\n<!-- douban:end -->\n';
    const vault = {
        getAbstractFileByPath: p => [notePath, 'Tracking/image'].includes(p) ? { path: p } : null,
        read: async () => note,
        process: async (_file, fn) => { note = fn(note); },
        createFolder: async () => {},
    };
    const keys = { doubanCookie: 'bid=b0; dbcl2="42:v1"; ck=c1' };
    const seen = [];
    const { records } = attach({ vault }, async ({ url, headers }) => {
        seen.push({ url, ua: headers['User-Agent'], cookie: headers.Cookie });
        if (url === 'https://book.douban.com/') {
            return {
                status: 200,
                headers: { 'set-cookie': 'dbcl2="42:v2"; Path=/; HttpOnly, ck=c2; Path=/, ap_v=0,6.0; Path=/' },
                text: '<div class="nav-user-account"></div>',
            };
        }
        if (url.includes('/people/42/collect?')) {
            return {
                status: 200,
                headers: { 'x-douban-newbid': 'b1', 'set-cookie': 'ck=c3; Path=/' },
                text: '<title>我的书(0)</title><div class="nav-user-account"></div><ul class="interest-list"></ul>',
            };
        }
        if (url.includes('/people/42/do?') || url.includes('/people/42/wish?')) {
            return { status: 200, headers: {}, text: '<title>我的书(0)</title><div class="nav-user-account"></div><ul class="interest-list"></ul>' };
        }
        if (url === 'https://book.douban.com/subject/123/') {
            return {
                status: 200,
                headers: { 'set-cookie': 'dbcl2="42:v3"; Path=/' },
                text: '<h1>Sample Book</h1>',
            };
        }
        throw new Error('Unexpected URL: ' + url);
    }, keys);

    // Explicit cookie validation (e.g. from QR login modal) must NOT mutate stored credential
    await records.services.validateDoubanLogin('dbcl2="42:candidate"');
    assert.equal(keys.doubanCookie, 'bid=b0; dbcl2="42:v1"; ck=c1');

    // Sync refreshes cookie from validate response into collect, then from collect into do/wish, and persists latest cookie
    await records.syncDouban(
        { kind: 'book', path: notePath, catalogs: [{ path: notePath }], imageFolder: 'Tracking/image' },
        latest => latest,
    );
    assert.equal(keys.doubanCookie, 'bid=b1; dbcl2="42:v2"; ck=c3');
    const syncCalls = seen.slice(1);
    const expectedUa = syncCalls[0].ua;
    assert(expectedUa.includes('Chrome/120.0.0.0'));
    assert(syncCalls.every(call => call.ua === expectedUa), 'all Douban requests should share the same desktop User-Agent');
    assert.equal(syncCalls.find(c => c.url.includes('/collect?')).cookie, 'bid=b0; dbcl2="42:v2"; ck=c2');
    assert.equal(syncCalls.find(c => c.url.includes('/do?')).cookie, 'bid=b1; dbcl2="42:v2"; ck=c3');

    // fetchDoubanItem also persists refreshed cookies
    await records.services.fetchDoubanItem('https://book.douban.com/subject/123/');
    assert.equal(keys.doubanCookie, 'bid=b1; dbcl2="42:v3"; ck=c3');

    // Concurrent credential change mid-request must not be overwritten by a stale refresh
    const raceKeys = { doubanCookie: 'dbcl2="42:before-logout"' };
    const { records: raceRecords } = attach({ vault }, async () => {
        raceKeys.doubanCookie = '';
        return {
            status: 200,
            headers: { 'set-cookie': 'dbcl2="42:stale-refresh"; Path=/' },
            text: '<div class="nav-user-account"></div>',
        };
    }, raceKeys);
    await raceRecords.services.validateDoubanLogin();
    assert.equal(raceKeys.doubanCookie, '');
});
