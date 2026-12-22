const { test } = require('node:test');
const assert = require('node:assert/strict');
const { clients } = require('./record-fixture.cjs');

function load(requestUrl) { return clients(requestUrl).playlist; }

test('Playlist client rejects empty or unsupported URLs before sending requests', async () => {
    const api = load(() => { throw Error('must not request'); });
    await assert.rejects(api.fetchPlaylist(''), /请输入/);
    await assert.rejects(api.fetchPlaylist('https://example.com/course'), /暂仅支持/);
    await assert.rejects(api.fetchPlaylist('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), /暂仅支持/);
});

test('Bilibili multi-P video extracts part numbers and titles without API key', async () => {
    const seen = [];
    const api = load(async request => {
        seen.push(request.url);
        return {
            status: 200,
            json: {
                code: 0,
                data: {
                    bvid: 'BV1xx411c7mD',
                    title: 'Linear Algebra Course',
                    pages: [
                        { page: 1, part: 'Vectors' },
                        { page: 2, part: 'Matrices' },
                    ],
                },
            },
        };
    });
    const result = await api.fetchPlaylist('https://www.bilibili.com/video/BV1xx411c7mD?p=2');
    assert.equal(result.provider, 'bilibili');
    assert.equal(result.key, 'bilibili:BV1xx411c7mD');
    assert.equal(result.title, 'Linear Algebra Course');
    assert.deepEqual(result.episodes, [
        { number: 1, name: 'Vectors' },
        { number: 2, name: 'Matrices' },
    ]);
    assert(seen[0].startsWith('https://api.bilibili.com/x/web-interface/view?bvid=BV1xx411c7mD'));
});

test('Bilibili ugc_season collection extracts all episodes when video has single page', async () => {
    const api = load(async () => ({
        status: 200,
        json: {
            code: 0,
            data: {
                bvid: 'BV1aa411c7mD',
                title: 'Ep 1',
                pages: [{ page: 1, part: 'Ep 1' }],
                ugc_season: {
                    id: 9988,
                    title: 'C++ Modern Course',
                    sections: [
                        { episodes: [{ title: 'Lesson 1' }, { title: 'Lesson 2' }] },
                        { episodes: [{ title: 'Lesson 3' }] },
                    ],
                },
            },
        },
    }));
    const result = await api.fetchPlaylist('BV1aa411c7mD');
    assert.equal(result.key, 'bilibili:season:9988');
    assert.equal(result.title, 'C++ Modern Course');
    assert.equal(result.episodes.length, 3);
    assert.equal(result.episodes[2].name, 'Lesson 3');
});

test('YouTube playlist uses API v3 with pagination when API key is provided', async () => {
    const seen = [];
    const api = load(async request => {
        seen.push(request.url);
        if (request.url.includes('/playlists?')) {
            return { status: 200, json: { items: [{ snippet: { title: 'MIT 6.824' } }] } };
        }
        if (!request.url.includes('pageToken=')) {
            return {
                status: 200,
                json: {
                    nextPageToken: 'page2',
                    items: [{ snippet: { title: 'Lecture 1', publishedAt: '2020-02-01T00:00:00Z' } }],
                },
            };
        }
        return {
            status: 200,
            json: {
                items: [{ snippet: { title: 'Lecture 2', publishedAt: '2020-02-08T00:00:00Z' } }],
            },
        };
    });
    const result = await api.fetchPlaylist('https://www.youtube.com/playlist?list=PLrw6a1wE39_tb2fErI4-WkMbsvGQk9_UB', 'yt-secret');
    assert.equal(result.provider, 'youtube');
    assert.equal(result.key, 'youtube:PLrw6a1wE39_tb2fErI4-WkMbsvGQk9_UB');
    assert.equal(result.title, 'MIT 6.824');
    assert.deepEqual(result.episodes, [
        { number: 1, name: 'Lecture 1', date: '2020-02-01' },
        { number: 2, name: 'Lecture 2', date: '2020-02-08' },
    ]);
    assert.equal(seen.length, 3);
});

test('YouTube playlist falls back to keyless HTML parsing when API key is blank', async () => {
    const html = `<html><script>var ytInitialData = ${JSON.stringify({
        metadata: { playlistMetadataRenderer: { title: 'CS50' } },
        contents: {
            items: [
                { playlistVideoRenderer: { title: { runs: [{ text: 'Week 0' }] } } },
                { playlistVideoRenderer: { title: { simpleText: 'Week 1' } } },
            ],
        },
    })};</script></html>`;
    const api = load(async request => {
        assert(request.url.startsWith('https://www.youtube.com/playlist?list=PLhQjrBD2T380F_inVRXMIHCqLaNUd7bN4'));
        return { status: 200, text: html };
    });
    const result = await api.fetchPlaylist('https://www.youtube.com/watch?v=abc12345678&list=PLhQjrBD2T380F_inVRXMIHCqLaNUd7bN4', '');
    assert.equal(result.provider, 'youtube');
    assert.equal(result.title, 'CS50');
    assert.deepEqual(result.episodes, [
        { number: 1, name: 'Week 0' },
        { number: 2, name: 'Week 1' },
    ]);
});

test('YouTube API key failure reports a clear error', async () => {
    const api = load(async () => ({ status: 403, json: {} }));
    await assert.rejects(
        api.fetchPlaylist('https://www.youtube.com/playlist?list=PLhQjrBD2T380F_inVRXMIHCqLaNUd7bN4', 'bad-key'),
        /YouTube API Key 无效或配额不足/
    );
});

test('playlist pagination rejects repeated tokens and incomplete results, deduplicates item ids',async()=>{
    const link='https://www.youtube.com/playlist?list=PLrw6a1wE39_tb2fErI4-WkMbsvGQk9_UB';
    for(const scenario of ['loop','limit','ok']){
        let calls=0;
        const api=load(async()=>{
            calls++;
            const item={id:'a',snippet:{title:'Entry'}};
            return {status:200,json:{items:[item],nextPageToken:scenario==='loop'?'same':scenario==='ok'&&calls===3?'':String(calls)}};
        });
        if(scenario==='ok')assert.equal((await api.fetchPlaylist(link,'test')).episodes.length,1);
        else await assert.rejects(api.fetchPlaylist(link,'test'),/分页/);
        assert.equal(calls,scenario==='limit'?21:3);
    }
});
