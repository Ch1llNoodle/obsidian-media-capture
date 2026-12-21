const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const {buildSync} = require('esbuild');
const root = path.resolve(__dirname, '..');
test('release metadata requires the Obsidian version that provides declarative settings',()=>{
    const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
    const minimum=manifest.minAppVersion.split('.').map(Number);
    const required=[1,13,0];
    const difference=minimum.map((value,index)=>value-required[index]).find(value=>value!==0)??0;
    assert(difference>=0,'getSettingDefinitions requires Obsidian 1.13.0');
    const versions=JSON.parse(fs.readFileSync(path.join(root,'versions.json'),'utf8'));
    assert.equal(versions[manifest.version],manifest.minAppVersion);
});
const bundle = buildSync({stdin:{contents: `export * from './src/i18n'; export * from './src/media-state'; export * from './src/help-links'; export {en} from './src/locales/en'; export {fr} from './src/locales/fr'; export {ja} from './src/locales/ja'; export {de} from './src/locales/de';`, resolveDir:root, loader:'ts'},bundle:true,format:'cjs',platform:'browser',external:['obsidian'],write:false}).outputFiles[0].text;
let language = 'en';
const context = {module:{exports:{}},require:()=>({getLanguage:()=>language})};
vm.runInNewContext(bundle,context);
const {translate,t,resolveLocale,manualUrl,en,fr,ja,de} = context.module.exports;

test('media status identifiers stay canonical while podcast and video labels follow the language',()=>{
    const {MEDIA_STATES,isMediaState,mediaStateLabel}=context.module.exports;
    assert.deepEqual(Array.from(MEDIA_STATES),['completed','in-progress','wishlist']);
    for(const value of ['听过','在听','想听','看过','在看','想看','done','doing','wish',null]) assert.equal(isMediaState(value),false);
    for(const value of MEDIA_STATES) assert.equal(isMediaState(value),true);
    language='zh'; assert.equal(mediaStateLabel('completed'),'听过'); assert.equal(mediaStateLabel('completed',true),'看过');
    language='en'; assert.equal(mediaStateLabel('in-progress'),'Listening'); assert.equal(mediaStateLabel('in-progress',true),'Watching');
    language='fr'; assert.equal(mediaStateLabel('wishlist'),'À écouter'); assert.equal(mediaStateLabel('wishlist',true),'À regarder');
    language='ja'; assert.equal(mediaStateLabel('completed'),'聴いた'); assert.equal(mediaStateLabel('completed',true),'見た');
    language='de'; assert.equal(mediaStateLabel('in-progress'),'Höre gerade'); assert.equal(mediaStateLabel('in-progress',true),'Schaue gerade');
});

test('locale follows Obsidian language, handles regional codes and defaults to English',()=>{
    for(const [code,expected] of [['zh-CN','zh'],['zh_TW','zh'],['fr-CA','fr'],['FR','fr'],['ja-JP','ja'],['JA','ja'],['de-AT','de'],['de','de'],['en-GB','en'],['es','en'],['','en']]) assert.equal(resolveLocale(code),expected);
    language='fr'; assert.equal(t('保存'),'Enregistrer');
    language='zh'; assert.equal(t('保存'),'保存');
    language='ja'; assert.equal(t('保存'),'保存'); assert.equal(t('听过'),'聴いた');
    language='de'; assert.equal(t('保存'),'Speichern');
    language='es'; assert.equal(t('保存'),'Save');
    assert.equal(manualUrl('zh-CN').endsWith('/wiki/Home-zh-CN'),true);
    assert.equal(manualUrl('en').endsWith('/wiki/Home'),true);
    assert.equal(manualUrl('fr').endsWith('/wiki/Home-fr'),true);
    assert.equal(manualUrl('ja-JP').endsWith('/wiki/Home-ja'),true);
    assert.equal(manualUrl('de-DE').endsWith('/wiki/Home-de'),true);
    assert.equal(manualUrl('es').endsWith('/wiki/Home'),true);
});

test('all static translated messages have complete English, French, Japanese and German catalogs and matching placeholders',()=>{
    const catalogs = {fr,ja,de};
    for(const [locale,catalog] of Object.entries(catalogs)) {
        assert.deepEqual(Object.keys(catalog).sort(),Object.keys(en).sort(),locale);
    }
    const placeholders = text => [...text.matchAll(/\{\d+\}/g)].map(match=>match[0]).sort();
    for(const [key,value] of Object.entries(en)) {
        assert(value.trim(),key);
        assert.deepEqual(placeholders(value),placeholders(key),key);
        for(const [locale,catalog] of Object.entries(catalogs)) {
            assert(catalog[key].trim(),`${locale}: ${key}`);
            assert.deepEqual(placeholders(catalog[key]),placeholders(key),`${locale}: ${key}`);
        }
        assert(!/[\u3400-\u9fff]/.test(de[key]),`de contains CJK: ${key} -> ${de[key]}`);
    }
    for(const file of fs.readdirSync(path.join(root,'src')).filter(name=>name.endsWith('.ts'))) {
        const source=ts.createSourceFile(file,fs.readFileSync(path.join(root,'src',file),'utf8'),ts.ScriptTarget.Latest,true);
        function visit(node) {
            if(ts.isCallExpression(node)&&node.expression.getText(source)==='t'&&ts.isStringLiteral(node.arguments[0])) assert(Object.hasOwn(en,node.arguments[0].text),`${file}: ${node.arguments[0].text}`);
            ts.forEachChild(node,visit);
        }
        visit(source);
    }
});

test('substitution preserves user text and template variables without a second translation pass',()=>{
    const text='Personal {{link}} {1} <title> / private note';
    assert.equal(translate('fr','目标不是 Markdown 文件：{0}',text),'La cible n’est pas un fichier Markdown : '+text);
    assert.equal(translate('ja','目标不是 Markdown 文件：{0}',text),'対象は Markdown ファイルではありません：'+text);
    assert.equal(translate('de','目标不是 Markdown 文件：{0}',text),'Ziel ist keine Markdown-Datei: '+text);
    for(const locale of ['fr','ja','de']) {
        assert(translate(locale,'集中清单需要含 {{link}} 的单行列表模板。').includes('{{link}}'),locale);
        assert.equal(translate(locale,'unknown message {0}',text),'unknown message '+text,locale);
        assert.equal(translate(locale,'toString'),'toString',locale);
    }
});

const starts={zh:'zh-CN/开始使用',en:'Start',fr:'fr/Demarrer',de:'de/Starten',ja:'ja/はじめに'};

test('credential sync guides use the actual controls in all five languages',()=>{
    for(const [language,start] of Object.entries(starts)){
        const suffix=language==='en'?'':language==='zh'?'zh-CN':language;
        const paths=[
            'README'+(suffix?'.'+suffix:'')+'.md',
            'docs/wiki/Service-connections'+(suffix?'-'+suffix:'')+'.md',
            'sample/Capture Sample/'+start+'.md',
        ];
        for(const file of paths){
            const text=fs.readFileSync(path.join(root,file),'utf8');
            assert(text.includes('.obsidian/plugins/media-capture/data.json'),file);
            const controls=['服务连接','启用加密同步','解锁凭证'];
            if(file!==paths[0]) controls.push('校验登录状态','校验 Key');
            for(const key of controls) assert(text.includes(translate(language,key)),file+' / '+key);
        }
    }
});

test('settings search examples match the minimum version and localized controls',()=>{
    const {minAppVersion}=require('../manifest.json');
    for(const [language,start] of Object.entries(starts)){
        const suffix=language==='en'?'':language==='zh'?'zh-CN':language;
        const wiki=name=>'docs/wiki/'+name+(suffix?'-'+suffix:'')+'.md';
        const guides=['README'+(suffix?'.'+suffix:'')+'.md',wiki('Getting-started')];
        const samples=[wiki('Sample-vault'),'sample/Capture Sample/'+start+'.md'];
        for(const file of [...guides,...samples]){
            const text=fs.readFileSync(path.join(root,file),'utf8');
            if(guides.includes(file)) assert(text.includes('Obsidian '+minAppVersion),file);
            const controls=['常用预设','封面目录','TMDB'];
            if(samples.includes(file)) controls.push('保存本地封面','应用预设','剧集记录');
            for(const key of controls) assert(text.includes(translate(language,key)),file+' / '+key);
        }
    }
});
