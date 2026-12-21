const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { buildSync } = require('esbuild');
const yaml = require('yaml');
const bundle = buildSync({ stdin: { contents: `export * from './src/data-store'; export {CaptureService} from './src/service'; export {noteValues} from './src/note-format'; export {episodeUrl} from './src/core';`,
    resolveDir: path.resolve(__dirname, '..'), loader: 'ts' }, bundle: true, platform: 'browser', format: 'cjs', external: ['obsidian'], write: false }).outputFiles[0].text;
const sandbox = { crypto:require('node:crypto').webcrypto, TextEncoder, TextDecoder, atob, btoa, module: { exports: {} }, URL, URLSearchParams, console, Uint8Array, require: () => ({getLanguage: () => 'zh', normalizePath: p => p.replace(/\\/g, '/'), parseYaml: yaml.parse, stringifyYaml: yaml.stringify}) };
vm.runInNewContext(bundle, sandbox);
const {CaptureDataStore, CaptureService, noteValues, episodeUrl} = sandbox.module.exports;
const recordPath = '.obsidian/plugins/media-capture/records.json';
function fixture() {
    let settings = null, settingsWrites = 0;
    const files = new Map(), writes = [];
    const adapter = {
        exists: async p => files.has(p), read: async p => files.get(p),
        write: async (p, text) => { writes.push(p); files.set(p, text); },
        rename: async (from, to) => { if (files.has(to)) throw new Error("Destination file already exists!"); files.set(to, files.get(from)); files.delete(from); },
        process: async (p, change) => { files.set(p, change(files.get(p))); },
        remove: async p => { files.delete(p); },
    };
    const plugin = {manifest: {id: 'media-capture'}, app: {vault: {configDir: '.obsidian', adapter}},
        loadData: async () => settings, saveData: async value => { settingsWrites++; settings = value; }};
    return {plugin, adapter, files, writes, store: new CaptureDataStore(plugin), settings: () => settings, settingsWrites: () => settingsWrites};
}
const sample = noteValues({...episodeUrl('https://www.douban.com/podcast_episode/123'), title: 'Show · Episode', state: "completed", date: '2026-11-09', description: 'Original description'}, 'douban-123', 'image/Show.jpg', '2026-11-08');

test('retired record schema and localized media states are rejected without migration or writes',async()=>{
    const f=fixture();
    await f.store.save({settings:{},noteMetadata:{'douban-123':sample}});
    const original=f.files.get(recordPath);
    for(const change of [data=>{data.schemaVersion=1;},data=>{data.outputEntries=[{state:'在听'}];}]){
        const data=JSON.parse(original);change(data);
        const raw=JSON.stringify(data);f.files.set(recordPath,raw);
        await assert.rejects(f.store.load());
        await assert.rejects(f.store.save({settings:{},noteMetadata:{'douban-123':sample}}));
        assert.equal(f.files.get(recordPath),raw);
    }
    f.files.set(recordPath,original);
    await assert.rejects(f.store.save({settings:{},noteMetadata:{'douban-123':{...sample,state:'想听'}}}));
    assert.equal(f.files.get(recordPath),original);
});

test('settings and compact capture records persist separately and survive reload', async () => {
    const f = fixture();
    await f.store.save({settings: {playbackIntegration: false}, noteMetadata: {'douban-123': sample}, noteIndex: {'notes::douban-123': 'Media/Episode.md'}});
    assert.deepEqual(Object.keys(f.settings()).sort(), ['schemaVersion', 'settings']);
    const records = JSON.parse(f.files.get(recordPath));
    for (const derived of ['id', 'provider', 'link', 'cover', 'date', 'fulltitle', 'consumed', 'kind', 'mediaurl', 'medialink']) assert.equal(records.noteMetadata['douban-123'][derived], undefined);
    assert.equal(records.noteMetadata['douban-123'].description, 'Original description');
    const loaded = await new CaptureDataStore(f.plugin).load();
    assert.deepEqual(JSON.parse(JSON.stringify(loaded.noteMetadata['douban-123'])), JSON.parse(JSON.stringify(sample)));
    assert.equal(loaded.noteIndex['notes::douban-123'], 'Media/Episode.md');
    assert(!f.files.has(recordPath+'.tmp'));
});

test('saving records leaves settings untouched and unchanged records are not rewritten', async () => {
    const f = fixture();
    await f.store.save({settings: {}, noteMetadata: {'douban-123': sample}});
    const writes = f.writes.length;
    await f.store.save(await f.store.load());
    assert.equal(f.writes.length, writes); assert.equal(f.settingsWrites(), 1);
    const next = await f.store.load(); next.noteMetadata['douban-123'].description = 'Updated';
    await f.store.save(next);
    assert.equal(f.settingsWrites(), 1); assert.equal(f.writes.length, writes, 'existing records require no temporary write');
    assert.equal(JSON.parse(f.files.get(recordPath)).noteMetadata['douban-123'].description,'Updated');
});

test('fresh settings need no records file or cache; sequential patches preserve records', async () => {
    const f = fixture(), service = new CaptureService(f.plugin);
    await service.initialize();
    assert.equal(f.settings().schemaVersion, 3); assert.equal(f.files.size, 0);
    await Promise.all([
        service.updateData({noteMetadata: {'douban-123': sample}}),
        service.updateData({noteIndex: {'notes::douban-123': 'Media/Episode.md'}}),
    ]);
    const saved = await service.loadData();
    assert.equal(saved.noteMetadata['douban-123'].title, 'Episode');
    assert.equal(saved.noteIndex['notes::douban-123'], 'Media/Episode.md');
    assert.equal(f.settingsWrites(), 1);
    assert.deepEqual([...f.files.keys()], [recordPath]);
});

test('old combined data and corrupted records fail without overwriting settings or records', async () => {
    const f = fixture();
    await f.plugin.saveData({schemaVersion: 2, settings: {}, noteMetadata: {}});
    await assert.rejects(f.store.load(), /Unsupported saved data/);
    assert.equal(f.settingsWrites(), 1); assert.equal(f.files.size, 0);
    await f.plugin.saveData({schemaVersion: 3, settings: {}});
    f.files.set(recordPath, '{broken');
    await assert.rejects(f.store.save({settings: {dailyIntegration: true}}));
    assert.equal(f.settingsWrites(), 2); assert.equal(f.files.get(recordPath), '{broken');
});

test('failed record replacement preserves the prior record and settings files', async () => {
    const f = fixture();
    await f.store.save({settings: {}, noteMetadata: {'douban-123': sample}});
    const original = f.files.get(recordPath);
    f.adapter.process = async () => { throw new Error('disk failure'); };
    const next = await f.store.load(); next.noteMetadata['douban-123'].description = 'Changed';
    await assert.rejects(f.store.save(next), /disk failure/);
    assert.equal(f.files.get(recordPath), original); assert.equal(f.settingsWrites(), 1);
    assert(!f.files.has(recordPath+'.tmp'));
});

test('overlapping changes preserve both fields and do not access records.json', async () => {
    const f=fixture(), service=new CaptureService(f.plugin);
    await service.initialize();
    await service.updateData({noteMetadata:{'douban-123':sample}});
    const original=f.files.get(recordPath);
    let reads=0;
    const read=f.adapter.read;
    f.adapter.read=async p=>{if(p===recordPath) reads++;return read(p);};
    await Promise.all([
        service.saveSettings({...service.config,downloadCovers:false}),
        service.saveSettings({...service.config,dailyIntegration:true}),
        service.updateSettings(current=>({modules:{...current.modules,reading:true}})),
        service.updateSettings(current=>({modules:{...current.modules,tasks:true}})),
    ]);
    assert.equal(reads,0);
    assert.equal(f.files.get(recordPath),original);
    const settings=f.settings().settings;
    assert.equal(settings.downloadCovers,false);
    assert.equal(settings.dailyIntegration,true);
    assert(settings.modules.reading && settings.modules.tasks);
});

test('a record received from sync survives a settings change and blocks a stale record write', async () => {
    const f=fixture(), service=new CaptureService(f.plugin);
    await service.initialize();
    const external=JSON.stringify({schemaVersion:2,noteIndex:{'notes::douban-123':'Synced.md'}});
    f.files.set(recordPath,external);
    await service.saveSettings({...service.config,dailyProperty:'activity'});
    assert.equal(f.files.get(recordPath),external);
    await assert.rejects(service.updateData({noteIndex:{'notes::douban-123':'Old.md'}}),/records.json/);
    assert.equal(f.files.get(recordPath),external);
});

test('external credential changes cannot be reverted by a local setting edit',async()=>{
    const f=fixture(), service=new CaptureService(f.plugin);
    await service.initialize();
    const external={schemaVersion:3,settings:{credentials:[{name:'tmdbToken',value:'external'}]}};
    await f.plugin.saveData(external);
    await assert.rejects(service.updateSettings(()=>({downloadCovers:false})),/重新加载/);
    assert.deepEqual(f.settings(),external);
    assert.equal(service.config.downloadCovers,true);
});

test('synced settings reload without writing back or accepting external record edits',async()=>{
    const f=fixture(), service=new CaptureService(f.plugin);
    await service.initialize();
    const external=JSON.stringify({schemaVersion:2,noteIndex:{'notes::douban-123':'Synced.md'}});
    f.files.set(recordPath,external);
    await f.plugin.saveData({schemaVersion:3,settings:{dailyProperty:'activity'}});
    const before=f.settingsWrites();
    await service.reloadSettings();
    const config=service.config;
    assert.equal(config.dailyProperty,'activity');
    await service.reloadSettings();
    assert.equal(service.config,config);
    assert.equal(f.settingsWrites(),before);
    await service.updateSettings(()=>({downloadCovers:false}));
    assert.equal(f.settings().settings.dailyProperty,'activity');
    await assert.rejects(service.updateData({noteIndex:{}}),/records.json/);
    assert.equal(f.files.get(recordPath),external);
});

test('an invalid sync does not replace valid settings or permit overwriting the new file',async()=>{
    const f=fixture(), service=new CaptureService(f.plugin);
    await service.initialize();
    const invalid={schemaVersion:3,settings:{credentials:'invalid'}};
    await f.plugin.saveData(invalid);
    const original=service.config;
    await assert.rejects(service.reloadSettings());
    assert.equal(service.config,original);
    await assert.rejects(service.updateSettings(()=>({downloadCovers:false})),/重新加载/);
    assert.deepEqual(f.settings(),invalid);
});

test('two devices sync encrypted credentials, including replacement and removal, without a local fallback',async()=>{
    const first=fixture(), second=fixture();
    const primary=new Map();
    first.plugin.app.secretStorage={getSecret:k=>primary.get(k)??null,setSecret:(k,v)=>primary.set(k,v)};
    const store=new Map([['media-capture-tmdbtoken','local-only']]);
    second.plugin.app.secretStorage={getSecret:k=>store.get(k)??null,setSecret:(k,v)=>store.set(k,v)};
    const a=new CaptureService(first.plugin), b=new CaptureService(second.plugin);
    const pass='sample test passphrase';
    const sync=async(from,to,target)=>{
        await to.plugin.saveData(JSON.parse(JSON.stringify(from.settings())));
        await target.reloadSettings();
    };
    await Promise.all([a.initialize(),b.initialize()]);
    await a.setCredential('tmdbToken','synthetic-key');
    await a.setCredential('doubanCookie','dbcl2=synthetic');
    await a.setCredential('wereadApiKey','wrk-synthetic');
    await assert.rejects(a.unlockCredentials('short'),/12/);
    assert.equal(await a.unlockCredentials(pass),true);
    const restarted=new CaptureService(first.plugin);
    await restarted.initialize();
    assert.equal(restarted.getCredential('tmdbToken'),'synthetic-key');
    assert(!Array.from(primary.values()).includes(pass));
    const raw=JSON.stringify(first.settings());
    assert(!raw.includes('synthetic') && !raw.includes(pass));
    assert(!('credentials' in first.settings().settings));
    assert(!primary.get('media-capture-tmdbtoken'));
    await sync(first,second,b);
    assert(b.credentialsLocked);
    assert.throws(()=>b.getCredential('tmdbToken'),/解锁/);
    await assert.rejects(b.setCredential('tmdbToken','stale'),/解锁/);
    await assert.rejects(b.unlockCredentials('another passphrase'),/口令/);
    await b.updateSettings(()=>({downloadCovers:false}));
    assert.deepEqual(JSON.parse(JSON.stringify(second.settings().settings.credentialSync)),JSON.parse(raw).settings.credentialSync);
    assert.equal(await b.unlockCredentials(pass),true);
    assert.equal(b.getCredential('tmdbToken'),'synthetic-key');
    assert(!store.get('media-capture-tmdbtoken'));
    assert.equal(b.getCredential('wereadApiKey'),'wrk-synthetic');
    const reloaded=new CaptureService(second.plugin);
    await reloaded.initialize();
    assert.equal(reloaded.getCredential('doubanCookie'),'dbcl2=synthetic');
    await Promise.all([b.setCredential('tmdbToken','new-synthetic'),b.setCredential('doubanCookie','')]);
    assert.notEqual(second.settings().settings.credentialSync.iv,first.settings().settings.credentialSync.iv);
    assert(!JSON.stringify(second.settings()).includes('synthetic'));
    await sync(second,first,a);
    assert.equal(a.getCredential('tmdbToken'),'new-synthetic');
    assert.equal(a.getCredential('doubanCookie'),'');
    const saved=first.plugin.saveData;
    first.plugin.saveData=async()=>{throw Error('disk full');};
    await assert.rejects(a.setCredential('tmdbToken','not-persisted'),/disk full/);
    assert.equal(a.getCredential('tmdbToken'),'new-synthetic');
    first.plugin.saveData=saved;
    await a.setCredential('tmdbToken','');
    await sync(first,second,b);
    assert.equal(b.getCredential('tmdbToken'),'');
    const stale={schemaVersion:3,settings:{credentials:[{name:'tmdbToken',value:'stale-plaintext'}]}};
    await second.plugin.saveData(stale);
    await assert.rejects(b.reloadSettings(),/缺少加密凭证/);
    assert.equal(b.getCredential('tmdbToken'),'');
    await assert.rejects(b.updateSettings(()=>({downloadCovers:true})),/重新加载/);
    assert.deepEqual(second.settings(),stale);
    const damaged=JSON.parse(JSON.stringify(first.settings()));
    const box=damaged.settings.credentialSync;
    box.ciphertext=(box.ciphertext.startsWith('A')?'B':'A')+box.ciphertext.slice(1);
    await second.plugin.saveData(damaged);
    await b.reloadSettings();
    assert(b.credentialsLocked);
    await assert.rejects(b.unlockCredentials(pass),/密文/);
    await assert.rejects(b.setCredential('tmdbToken','replacement'),/解锁/);
    assert.deepEqual(second.settings(),damaged);
    assert.equal(first.files.size+second.files.size,0);
});

test('bad metadata is isolated and survives unrelated writes while invalid new rows are rejected', async () => {
    const f=fixture();
    await f.store.save({settings:{},noteMetadata:{'douban-123':sample}});
    const raw=JSON.parse(f.files.get(recordPath));
    const broken={state:'completed',url:sample.url};
    raw.noteMetadata['douban-456']=broken;
    f.files.set(recordPath,JSON.stringify(raw));
    const data=await f.store.load();
    assert.equal(data.noteMetadata['douban-123'].title,'Episode');
    assert.equal(data.noteMetadata['douban-456'],undefined);
    data.noteMetadata['douban-123'].description='Updated';
    await f.store.save(data,'records');
    assert.deepEqual(JSON.parse(f.files.get(recordPath)).noteMetadata['douban-456'],broken);
    const original=f.files.get(recordPath);
    for (const invalid of [{title:' '},{url:''},{state:'invalid'}]) {
        await assert.rejects(f.store.save({noteMetadata:{'douban-123':{...sample,...invalid}}},'records'));
        assert.equal(f.files.get(recordPath),original);
    }
});

test('failed sync setup preserves local values and cold rollback cannot resurrect a cleared key',async()=>{
    const f=fixture(), keys=new Map();
    f.plugin.app.secretStorage={getSecret:id=>keys.get(id)??null,setSecret:(id,v)=>keys.set(id,v)};
    const service=new CaptureService(f.plugin);
    await service.initialize();
    const plain=JSON.parse(JSON.stringify(f.settings()));
    await service.setCredential('tmdbToken','dummy');
    const save=f.plugin.saveData;
    f.plugin.saveData=async()=>{throw Error('disk error');};
    await assert.rejects(service.unlockCredentials('temporary sample'),/disk error/);
    assert.equal(service.getCredential('tmdbToken'),'dummy');
    f.plugin.saveData=save;
    await service.unlockCredentials('temporary sample');
    await service.setCredential('tmdbToken','');
    const encrypted=f.settings();
    keys.set('media-capture-tmdbtoken','stale');
    for (const data of [plain,null]) {
        await save(data);
        const cold=new CaptureService(f.plugin);
        await cold.initialize();
        assert(cold.credentialsMissing);
        assert.throws(()=>cold.getCredential('tmdbToken'),/缺少加密凭证/);
        await assert.rejects(cold.setCredential('tmdbToken','replacement'));
        assert.equal(f.settings(),data);
        await save(encrypted);
        await cold.reloadSettings();
        assert.equal(cold.getCredential('tmdbToken'),'');
    }
});

test('record replacement aborts an edit arriving between read and process',async()=>{
    const f=fixture();
    await f.store.save({settings:{},noteMetadata:{'douban-123':sample}});
    const data=await f.store.load();
    data.noteMetadata['douban-123'].title='Revised';
    const process=f.adapter.process;
    const external=JSON.stringify({schemaVersion:2,noteIndex:{'notes::douban-123':'Remote.md'}});
    f.adapter.process=async(path,change)=>{f.files.set(path,external);await process(path,change);};
    await assert.rejects(f.store.save(data,'records'),/records.json/);
    assert.equal(f.files.get(recordPath),external);
    assert(!f.files.has(recordPath+'.tmp'));
});

test('incomplete local cleanup locks the durable encrypted copy and can be retried',async()=>{
    const f=fixture(), keys=new Map();
    let blocked=true;
    f.plugin.app.secretStorage={getSecret:id=>keys.get(id)??null,setSecret:(id,v)=>{
        if (blocked && v==='') return;
        keys.set(id,v);
    }};
    const service=new CaptureService(f.plugin);
    await service.initialize();
    await service.setCredential('tmdbToken','synthetic-secret');
    await assert.rejects(service.unlockCredentials('temporary sample'),/保存失败/);
    assert(service.credentialsLocked);
    assert(f.settings().settings.credentialSync);
    assert(!JSON.stringify(f.settings()).includes('synthetic-secret'));
    assert.throws(()=>service.getCredential('tmdbToken'),/解锁/);
    blocked=false;
    await service.unlockCredentials('temporary sample');
    assert.equal(service.getCredential('tmdbToken'),'synthetic-secret');
    assert(!keys.get('media-capture-tmdbtoken'));
});
