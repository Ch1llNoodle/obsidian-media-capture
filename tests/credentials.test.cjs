const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const path = require('node:path');
const {buildSync} = require('esbuild');
const source = buildSync({stdin:{contents:"export {validateSettings} from './src/settings';export * from './src/credentials';export {CredentialSession} from './src/credential-sync';",resolveDir:path.resolve(__dirname,'..'),loader:'ts'},bundle:true,format:'cjs',platform:'browser',external:['obsidian'],write:false}).outputFiles[0].text;
const context = {module:{exports:{}},URL,URLSearchParams,require:()=>({getLanguage: () => 'zh', normalizePath:value=>value})};
vm.runInNewContext(source,context);
const {validateSettings} = context.module.exports;

test('credentials preserve exact values and allow user-defined case-sensitive field names',()=>{
    assert.equal(validateSettings({}).credentials.length,0);
    const value='  Bearer text with spaces  ';
    const settings=validateSettings({credentials:[{name:' serviceToken ',value},{name:'ServiceToken',value:''}]});
    assert.equal(settings.credentials[0].name,'serviceToken');assert.equal(settings.credentials[0].value,value);
    assert.equal(settings.credentials[1].name,'ServiceToken');
});
test('invalid and duplicate credential entries are rejected without including values in errors',()=>{
    for(const credentials of [null,{},[{name:'',value:'private-value'}],[{name:'key',value:3}],[{name:'key\n',value:'private-value'},{name:'key',value:'other'}],[{name:'a',value:'private-value'},{name:'a',value:'other'}],[{name:'a',value:'private-value',extra:true}],Array.from({length:101},(_,i)=>({name:String(i),value:''}))]){
        assert.throws(()=>validateSettings({credentials}),error=>!error.message.includes('private-value'));
    }
    assert.throws(()=>validateSettings({fixedServiceToken:'old'}),/Unknown settings field/);
});
test('default credentials do not leak between fresh settings instances',()=>{
    const first=validateSettings({});first.credentials.push({name:'example',value:'private-value'});
    assert.equal(validateSettings({}).credentials.length,0);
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

test('Douban cookies round-trip without exposing the value in validation errors', () => {
    const pair = { name: 'doubanCookie', value: 'dbcl2="42:synthetic-value"; bid=example' };
    const saved = validateSettings({credentials:[pair]});
    assert.equal(validateSettings(JSON.parse(JSON.stringify(saved))).credentials[0].value, pair.value);
    assert.throws(() => validateSettings({credentials:[{...pair, value:pair.value + '\nX: y'}]}),
        error => !error.message.includes('synthetic-value'));
});

test('local credentials stay out of settings, migrate explicitly and roll back on failure',async()=>{
    const {saveCredential,readCredential}=context.module.exports;
    const vault=new Map();
    const app={secretStorage:{getSecret:id=>vault.get(id)??null,setSecret:(id,value)=>vault.set(id,value)}};
    const service={config:validateSettings({credentials:[{name:'tmdbToken',value:'old'}]}),
        async updateSettings(fn){this.config=validateSettings({...this.config,...fn(this.config)});}};
    const get=()=>readCredential(app,service.config,'tmdbToken');
    assert.equal(get(),'old');
    const save=service.updateSettings;
    service.updateSettings=async()=>{throw Error('disk full');};
    await assert.rejects(saveCredential(app,service,'tmdbToken','new'),/disk full/);
    assert.equal(get(),'old');
    service.updateSettings=save;
    await saveCredential(app,service,'tmdbToken','new');
    assert.equal(get(),'new');
    assert.equal(service.config.credentials.length,0);
    assert.equal(readCredential({secretStorage:{getSecret:()=>null}},service.config,'tmdbToken'),'');
    await assert.rejects(saveCredential({},service,'tmdbToken','not-for-settings'));
    assert.equal(service.config.credentials.length,0);
    await saveCredential(app,service,'tmdbToken','');
    assert.equal(get(),'');
});

test('a host missing Web Crypto reports a capability error before saving or decrypting',async()=>{
    const {CredentialSession}=context.module.exports;
    await assert.rejects(CredentialSession.unlock('test-only passphrase',undefined,[]),/Web Crypto/);
    await assert.rejects(CredentialSession.unlock('test-only passphrase',{version:1},[]),/Web Crypto/);
});
