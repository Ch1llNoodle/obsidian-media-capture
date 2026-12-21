const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const path = require('node:path');
const {buildSync} = require('esbuild');
const source = buildSync({stdin:{contents:"export {validateSettings} from './src/settings';export * from './src/credentials';export {CredentialSession,validateCredentials} from './src/credential-sync';",resolveDir:path.resolve(__dirname,'..'),loader:'ts'},bundle:true,format:'cjs',platform:'browser',external:['obsidian'],write:false}).outputFiles[0].text;
const context = {module:{exports:{}},URL,URLSearchParams,require:()=>({getLanguage: () => 'zh', normalizePath:value=>value})};
vm.runInNewContext(source,context);
const {validateSettings} = context.module.exports;

test('settings reject plaintext credentials without echoing values', () => {
    for (const credentials of [null, {}, [{name:'tmdbToken',value:'private-value'}]]) {
        assert.throws(()=>validateSettings({credentials}),e=>!e.message.includes('private-value'));
    }
    assert(!('credentials' in validateSettings({})));
    assert(!('credentials' in validateSettings({credentials:[]})));
});

test('feature settings default to media only and reject retired or invalid configuration',()=>{
    const first=validateSettings({});
    assert.deepEqual(Object.entries(first.modules).filter(([,enabled])=>enabled).map(([id])=>id),['media']);
    assert(Object.values(first.dailySources).every(source=>source==='none'));
    first.modules.series=true;first.dailySources.weather='amap';
    assert.equal(validateSettings({}).modules.series,false);
    assert.equal(validateSettings({}).dailySources.weather,'none');
    for(const settings of [{taskCompletionLog:true},{modules:null},{modules:[]},{modules:{unknown:true}},{modules:{media:1}},{dailySources:[]},{dailySources:{weather:'tencent'}},{dailySources:{unknown:'none'}}]) assert.throws(()=>validateSettings(settings));
});

test('only registered, unique credentials with single-line values are accepted', () => {
    const { validateCredentials } = context.module.exports;
    const pair={name:'doubanCookie',value:'dbcl2="42:synthetic-value"; bid=example'};
    assert.equal(validateCredentials([pair])[0].value,pair.value);
    for (const entries of [[pair,pair],[{...pair,name:'other'}],[{...pair,extra:1}],
        [{...pair,value:pair.value+'\ninvalid'}],[{name:'tmdbToken',value:'a\rb'}]]) {
        assert.throws(()=>validateCredentials(entries),e=>!e.message.includes('synthetic-value'));
    }
});

test('local storage verifies writes without a settings fallback', async () => {
    const { CredentialStore }=context.module.exports;
    const values=new Map();
    const storage={getSecret:id=>values.get(id)??null,setSecret:(id,value)=>values.set(id,value)};
    const store=new CredentialStore({secretStorage:storage},()=>assert.fail('settings write'));
    await store.restore();
    await store.set('tmdbToken','local');
    assert.equal(store.read('tmdbToken'),'local');
    await store.set('tmdbToken','');
    assert.equal(store.read('tmdbToken'),'');
    storage.setSecret=()=>{};
    await assert.rejects(store.set('tmdbToken','lost'),/保存失败/);
    await assert.rejects(store.set('unknown','bad'));
});

test('a host missing Web Crypto reports a capability error before saving or decrypting',async()=>{
    const {CredentialSession}=context.module.exports;
    await assert.rejects(CredentialSession.unlock('test-only passphrase',undefined,[]),/Web Crypto/);
    await assert.rejects(CredentialSession.unlock('test-only passphrase',{version:1},[]),/Web Crypto/);
});
