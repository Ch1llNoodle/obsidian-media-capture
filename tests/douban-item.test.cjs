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
            requests++; assert.equal(options.url, 'https://www.douban.com/mine/');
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
