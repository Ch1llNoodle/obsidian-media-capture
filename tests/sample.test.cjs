const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {attach} = require('./record-fixture.cjs');
const sample = path.join(__dirname, '../sample/Capture Sample');
const source = fs.readFileSync(path.join(sample, 'scripts/demo/view.js'), 'utf8');
const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
const run = new AsyncFunction('app','dv','input',source);
function readDailyTemplate(...segments) {
    const file = path.join(sample, ...segments);
    const source = fs.readFileSync(file, 'utf8');
    const match = /^<%\*\r?\n([\s\S]*?)\r?\n%>[ \t]*(?:\r?\n)?$/.exec(source);
    assert(match, 'Expected a Templater script block in ' + file);
    return match[1];
}
const documentStub = {createElementNS:(_ns,tag)=>element(tag)};
function element(tag='div',options={}) {
    return {tag,children:[],value:'',checked:false,disabled:false,style:{},ownerDocument:documentStub,...options,
        createEl(tag,options={}){const node=element(tag,options);this.children.push(node);return node;},
        createDiv(options={}){return this.createEl('div',options);},empty(){this.children=[];},append(...nodes){this.children.push(...nodes);},getAttribute(name){return this[name];},
        setAttribute(name,value){this[name]=value;},addEventListener(name,work){this[name]=work;}};
}
const all=node=>[node,...node.children.flatMap(all)];
function markdownFiles(directory, prefix='') {
    return fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()
        ? markdownFiles(path.join(directory,entry.name),path.join(prefix,entry.name))
        : entry.name.endsWith('.md') ? [path.join(prefix,entry.name)] : []);
}
function fixture(request=async()=>{throw Error('Unexpected request');}) {
    const files=new Map(),metadata={},opened=[];let requests=0;
    const app={vault:{
        adapter:{read:async p=>fs.readFileSync(path.join(sample,p.slice('Capture Sample/'.length)),'utf8')},
        getAbstractFileByPath:p=>files.has(p)?{path:p,extension:p.endsWith('.md')?'md':'json'}:null,
        read:async file=>files.get(file.path),
        create:async(p,text)=>{assert(!files.has(p));files.set(p,text);return {path:p,extension:'md'};},
        createFolder:async p=>{files.set(p,'');},
        process:async(file,change)=>files.set(file.path,change(files.get(file.path))),
        getMarkdownFiles:()=>[...files.keys()].filter(p=>p.endsWith('.md')).map(p=>({path:p,extension:'md'})),
    },workspace:{trigger(){},getLeaf:()=>({openFile:async file=>opened.push(file.path)})},metadataCache:{getFileCache:file=>({frontmatter:metadata[file?.path]})},
        fileManager:{processFrontMatter:async(file,change)=>change(metadata[file.path]??={})}};
    const api=attach(app,async options=>{requests++;return request(options);},{tmdbToken:'test',amapKey:'test',maimemoToken:'test',doubanCookie:'dbcl2="1:sample"',wereadApiKey:'wrk-synthetic-sample'});
    const doubanPaths={en:'Capture Sample/Douban.md',fr:'Capture Sample/fr/Douban.md',ja:'Capture Sample/ja/Douban.md',de:'Capture Sample/de/Douban.md',zh:'Capture Sample/zh-CN/豆瓣收藏.md'};
    const elCalls=[];
    const view=async (module,lang='zh')=>{const root=element();await run(app,{container:root,paragraph:text=>root.createEl('p',{text}),el:(tag,text,options)=>{elCalls.push({tag,text,options});return (options?.container??root).createEl(tag,{text});},view:async(name,input)=>{const body=fs.readFileSync(path.join(sample,name.slice('Capture Sample/'.length),'view.js'),'utf8');await new AsyncFunction('app','dv','input',body)(app,{container:root},input);}},{module,lang,path:doubanPaths[lang]??doubanPaths.zh});return root;};
    const button=(root,text)=>all(root).find(node=>node.tag==='button'&&node.text===text);
    const input=(root,name)=>all(root).find(node=>node['aria-label']===name);
    return {...api,app,files,metadata,opened,elCalls,view,button,input,requests:()=>requests};
}

test('sample trackers open without requests or new files and explain disabled modules',async()=>{
    const f=fixture();
    for(const module of ['reading','series','courses','places','study','exercise','douban']) {
        await f.view(module);assert.equal(f.requests(),0);assert.equal(f.files.size,0);
    }
    f.config.modules.reading=false;
    const root=await f.view('reading');assert(all(root).some(node=>node.text?.includes('开启')));
    assert.equal(f.files.size,0);
});

test('sample root and omitted language default to English',async()=>{
    assert(!fs.readdirSync(sample).some(name=>name.endsWith('.md')&&/[\u3400-\u9fff]/.test(name)));
    assert(fs.existsSync(path.join(sample,'Reading.md')));
    assert(fs.existsSync(path.join(sample,'zh-CN','阅读记录.md')));
    assert(!fs.existsSync(path.join(sample,'en')));
    assert(fs.readFileSync(path.join(sample,'templates/Daily.md'),'utf8').includes('Location:'));
    const f=fixture(),root=element();
    await run(f.app,{container:root,paragraph:text=>root.createEl('p',{text})},{module:'reading'});
    assert(f.input(root,'Book title'));
    assert(f.button(root,'Save reading progress'));
    assert.equal(f.requests(),0);
    assert.equal(f.files.size,0);
});

test('sample reading and muscle forms save through real Capture APIs and reload their values',async()=>{
    const f=fixture();let root=await f.view('reading');
    f.input(root,'当前页').value='12';
    await f.button(root,'保存阅读页码').click();
    const saved=JSON.parse(f.files.get('Capture Sample/data/reading.json'));
    const [[day,books]]=Object.entries(saved.days);
    assert.equal(books['sample-book'].end,12);assert(f.files.has(day));
    root=await f.view('reading');assert.equal(f.input(root,'当前页').value,'12');
    root=await f.view('exercise');all(root).find(node=>node.type==='checkbox').checked=true;
    await f.button(root,'保存肌群选择').click();
    assert.deepEqual(JSON.parse(f.files.get('Capture Sample/data/exercise.json'))['sample-workout'],['chest']);
    root=await f.view('exercise');assert.equal(all(root).find(node=>node.type==='checkbox').checked,true);
    assert([...f.files.keys()].every(p=>p==='Capture Sample'||p.startsWith('Capture Sample/')));
});

test('sample series can search, link a season, save progress and reload it',async()=>{
    const f=fixture(async options=>({status:200,json:options.url.includes('search/tv')?{results:[{id:42,name:'Example',first_air_date:'2020-01-01'}]}:options.url.includes('/season/')?{episodes:[{episode_number:1,name:'Pilot',air_date:'2020-01-01'}]}:{seasons:[{season_number:1,name:'Season 1',episode_count:1}]}}));
    const root=await f.view('series');f.input(root,'剧集名称').value='Example';
    await f.button(root,'搜索剧集').click();
    await f.button(root,'Example 2020').click();
    await f.button(root,'Season 1（1 集）').click();
    const checkbox=all(root).find(node=>node.type==='checkbox');checkbox.checked=true;await checkbox.change();
    const saved=JSON.parse(f.files.get('Capture Sample/data/series.json'));
    assert.deepEqual(saved.current['42'].seasons['42:1'].watched,[1]);
    const reopened=await f.view('series');assert.equal(all(reopened).find(node=>node.type==='checkbox').checked,true);
});

test('sample Douban sync preserves text outside its managed region, same-day order, and completes finished series',async()=>{
    const musicHtml=(state)=>state==='collect'
        ? '<title>Music (2)</title><div class="grid-view"><div class="item"><div class="pic"><a href="https://music.douban.com/subject/25920195/"><img src="https://img9.doubanio.com/a.jpg"></a></div><div class="info"><ul><li class="title"><a href="https://music.douban.com/subject/25920195/"><em>0</em></a></li><li><span class="date">2026-12-04</span></li></ul></div></div><div class="item"><div class="pic"><a href="https://music.douban.com/subject/5342124/"><img src="https://img9.doubanio.com/b.jpg"></a></div><div class="info"><ul><li class="title"><a href="https://music.douban.com/subject/5342124/"><em>Implode</em></a></li><li><span class="date">2026-12-04</span></li></ul></div></div></div>'
        : '<title>Music (0)</title>';
    const tvHtml=(state)=>state==='collect'
        ? '<title>TV (1)</title><div class="grid-view"><div class="item"><div class="pic"><a href="https://movie.douban.com/subject/26838164/"><img src="https://img9.doubanio.com/c.jpg"></a></div><div class="info"><ul><li class="title"><a href="https://movie.douban.com/subject/26838164/"><em>Fleabag</em></a></li><li><span class="date">2026-12-10</span></li></ul></div></div></div>'
        : '<title>TV (0)</title>';
    const f=fixture(async options=>{
        if(options.url==='https://book.douban.com/') return {status:200,text:'<div class="nav-user-account">'};
        if(options.url.includes('music.douban.com')) return {status:200,text:musicHtml(options.url.includes('/collect')?'collect':'other')};
        if(options.url.includes('movie.douban.com/subject/26838164/')) return {status:200,text:'<script type="application/ld+json">{"@type":"TVSeries","name":"Fleabag"}</script>'};
        if(options.url.includes('movie.douban.com')) return {status:200,text:tvHtml(options.url.includes('/collect')?'collect':'other')};
        if(options.url.includes('doubanio.com')) return {status:404,arrayBuffer:new ArrayBuffer(0)};
        return {status:200,text:'<title>Book collection (0)</title>'};
    });
    const p='Capture Sample/zh-CN/豆瓣收藏.md',original=fs.readFileSync(path.join(sample,'zh-CN','豆瓣收藏.md'),'utf8');f.files.set(p,original);
    const root=await f.view('douban');await f.button(root,'同步豆瓣收藏').click();
    const updated=f.files.get(p);
    assert.equal(updated.split('<!-- douban:start -->')[0],original.split('<!-- douban:start -->')[0]);
    assert.equal(updated.split('<!-- douban:end -->')[1],original.split('<!-- douban:end -->')[1]);
    assert(updated.includes('### 读过'));assert.equal(f.requests(),4);
    // Switch to music and verify newest-first same-day order (0 stays above Implode)
    f.input(root,'收藏类型').value='music';
    await f.button(root,'同步豆瓣收藏').click();
    const musicUpdated=f.files.get(p);
    assert(musicUpdated.includes('### 听过'));
    assert(musicUpdated.indexOf('^douban-25920195')<musicUpdated.indexOf('^douban-5342124'));
    // Switch to teleplay and verify finished series completes active progress on completion diary
    const day='Capture Sample/daily/2026-12-10.md';
    f.files.set(day,'---\ndate: 2026-12-10\n---\n');
    const store=f.records.series('Capture Sample/data/series.json');
    await store.change({id:'26838164',path:null,syncCurrent:true},{type:'season',seriesId:67070,season:1,name:'S1',episodes:[{number:1,name:'E1'},{number:2,name:'E2'}]});
    f.input(root,'收藏类型').value='teleplay';
    await f.button(root,'同步豆瓣收藏').click();
    assert(f.files.get(p).includes('^douban-25920195'), 'syncing TV preserves music');
    assert(f.files.get(p).includes('^douban-26838164'));
    const seriesSaved=JSON.parse(f.files.get('Capture Sample/data/series.json'));
    assert.equal('26838164' in seriesSaved.current,false);
    assert.deepEqual(seriesSaved.days[day]['26838164'].seasons['67070:1'].watched,[1,2]);
});

test('sample Douban sync supports games and theater collections with synthetic fixtures',async()=>{
    const f=fixture(async options=>{
        if(options.url==='https://book.douban.com/') return {status:200,text:'<div class="nav-user-account">'};
        if(options.url.includes('/games?action=collect')) return {status:200,text:'<title>Games (1)</title><div class="nav-user-account"></div><div class="game-list game-interest-list"><ul><li><div class="game-title"><a href="https://www.douban.com/game/20001/">Sample Game</a></div><div class="rating-info"><span class="date">2026-12-20</span></div></li></ul></div>'};
        if(options.url.includes('/games?action=')) return {status:200,text:'<title>Games (0)</title><div class="nav-user-account"></div><div class="game-list game-interest-list"><ul></ul></div>'};
        if(options.url.includes('/drama/collect')) return {status:200,text:'<title>Theater</title><div class="nav-user-account"></div><h1>Theater(1)</h1><div class="grid-view"><div class="item"><a href="https://www.douban.com/location/drama/10001/"><em>Sample Play</em></a><span class="date">2026-12-19</span></div></div>'};
        if(options.url.includes('/drama/wish')) return {status:200,text:'<title>Theater</title><div class="nav-user-account"></div><span class="subject-num">1-0&nbsp;/&nbsp;0</span><div class="grid-view"></div>'};
        return {status:200,text:'<title>Empty (0)</title>'};
    });
    const p='Capture Sample/Douban.md',original=fs.readFileSync(path.join(sample,'Douban.md'),'utf8');f.files.set(p,original);
    const root=await f.view('douban','en');
    f.input(root,'Collection type').value='game';
    await f.button(root,'Sync Douban collection').click();
    const gameText=f.files.get(p);
    assert(gameText.includes('### Played'));
    assert(gameText.includes('[Sample Game](<https://www.douban.com/game/20001/>) <!-- douban-state: 玩过 --> <!-- douban-type: game --> ^douban-20001'));
    f.input(root,'Collection type').value='theater';
    await f.button(root,'Sync Douban collection').click();
    const theaterText=f.files.get(p);
    assert(theaterText.includes('### Watched'));
    assert(!theaterText.includes('### Watching'));
    assert(theaterText.includes('[Sample Play](<https://www.douban.com/location/drama/10001/>) <!-- douban-state: 看过 --> <!-- douban-type: theater --> ^douban-10001'));
    assert.equal(theaterText.split('<!-- douban:end -->')[1],original.split('<!-- douban:end -->')[1]);
});

test('sample links, view paths and Daily template work without private configuration',async()=>{
    for(const name of markdownFiles(sample)) {
        const text=fs.readFileSync(path.join(sample,name),'utf8');
        for(const match of text.matchAll(/\[\[(.*?)(?:\\?\|.*?)?\]\]/g)) assert(fs.existsSync(path.join(sample,'..',match[1]+'.md')),match[1]);
        for(const match of text.matchAll(/dv\.view\("([^"]+)"/g)) assert(fs.existsSync(path.join(sample,'..',match[1],'view.js')));
    }
    const f=fixture();Object.keys(f.config.dailySources).forEach(key=>{f.config.dailySources[key]='none';});
    const template=readDailyTemplate('templates/Daily.md');
    const render=new AsyncFunction('app','tp','let tR="";'+template+';return tR;');
    const result=await render(f.app,{file:{title:'2026-11-16'}});
    assert(result.includes('### 2026-11-16'));assert(result.includes('## Notes'));assert.equal(f.requests(),0);
});

test('sample controls and saved identifiers work across English, French, Japanese and German',async()=>{
    const f=fixture();
    let root=await f.view('reading','en');
    f.input(root,'Current page').value='18';
    await f.button(root,'Save reading progress').click();
    for(const [lang,pageLabel] of [['fr','Page actuelle'],['ja','現在ページ'],['de','Aktuelle Seite']]) {
        root=await f.view('reading',lang);
        assert.equal(f.input(root,pageLabel).value,'18',lang);
    }
    root=await f.view('exercise','en');
    all(root).find(node=>node.type==='checkbox').checked=true;
    await f.button(root,'Save muscle selections').click();
    for(const lang of ['fr','ja','de']) {
        root=await f.view('exercise',lang);
        assert.equal(all(root).find(node=>node.type==='checkbox').checked,true,lang);
    }
    assert.deepEqual(JSON.parse(f.files.get('Capture Sample/data/exercise.json'))['sample-workout'],['chest']);
    for(const lang of ['en','fr','ja','de']) for(const module of ['reading','series','courses','places','study','exercise','douban']) {
        const page=await f.view(module,lang);
        const labels=all(page).flatMap(node=>[node.text??'',node.textContent??'',node['aria-label']??'']).join(' ');
        if(lang!=='ja') assert(!/[\u3400-\u9fff]/.test(labels),`${lang}/${module}: ${labels}`);
    }
});

test('sample translations preserve placeholders and translated Daily templates run offline',async()=>{
    const dictionaries=JSON.parse(fs.readFileSync(path.join(sample,'scripts/strings.json'),'utf8'));
    for(const locale of ['fr','ja','de']) assert.deepEqual(Object.keys(dictionaries[locale]).sort(),Object.keys(dictionaries.en).sort(),locale);
    const placeholders=text=>[...text.matchAll(/\{\d+\}/g)].map(match=>match[0]).sort();
    for(const locale of ['en','fr','ja','de']) for(const [key,text] of Object.entries(dictionaries[locale])) {
        assert(text.trim(),`${locale}: ${key}`);
        assert.deepEqual(placeholders(text),placeholders(key),`${locale}: ${key}`);
        if(locale!=='ja') assert(!/[\u3400-\u9fff]/.test(text),`${locale}: ${key} -> ${text}`);
    }
    const f=fixture();Object.keys(f.config.dailySources).forEach(key=>{f.config.dailySources[key]='none';});
    for(const lang of ['en','fr','ja','de']) {
        const template=readDailyTemplate(lang==='en'?'':lang,'templates/Daily.md');
        const render=new AsyncFunction('app','tp','let tR="";'+template+';return tR;');
        const result=await render(f.app,{file:{title:'2026-11-16'}});
        assert(result.includes('## Notes'),lang);
        assert(/[🌑🌒🌓🌔🌕🌖🌗🌘]/u.test(result),`${lang}: expected offline fallback moon`);
        if(lang!=='ja') assert(!/[\u3400-\u9fff]/.test(result),lang);
    }
    assert.equal(f.requests(),0);
});

test('bundled body map switches all views and saves diagram and checkbox selections together',async()=>{
    const f=fixture();const root=await f.view('exercise','en');
    const shapes=JSON.parse(fs.readFileSync(path.join(sample,'assets/body-paths.json'),'utf8'));
    const svg=()=>all(root).find(node=>node.tag==='svg');
    const group=name=>all(root).find(node=>node.tag==='g'&&node['data-muscle']===name);
    const checks=()=>all(root).filter(node=>node.type==='checkbox');
    assert.equal(svg().viewBox,shapes['male-front'].viewBox);
    group('chest').click();assert.equal(checks()[0].checked,true);assert.equal(group('chest')['aria-pressed'],'true');
    f.button(root,'Female').click();assert.equal(svg().viewBox,shapes['female-front'].viewBox);assert.equal(checks()[0].checked,true);
    f.button(root,'Back').click();assert.equal(svg().viewBox,shapes['female-back'].viewBox);assert.equal(checks()[0].checked,true);
    group('back').keydown({key:'Enter',preventDefault(){}});assert.equal(checks()[1].checked,true);
    f.button(root,'Male').click();assert.equal(svg().viewBox,shapes['male-back'].viewBox);assert.equal(group('back')['aria-pressed'],'true');
    f.button(root,'Front').click();checks()[2].checked=true;checks()[2].change();assert.equal(group('shoulders')['aria-pressed'],'true');
    await f.button(root,'Save muscle selections').click();
    assert.deepEqual(JSON.parse(f.files.get('Capture Sample/data/exercise.json'))['sample-workout'],['chest','back','shoulders']);
    const reloaded=await f.view('exercise','fr');
    assert.equal(all(reloaded).find(node=>node.tag==='g'&&node['data-muscle']==='chest')['aria-pressed'],'true');
    assert(fs.readFileSync(path.join(sample,'assets/LICENSE.body-highlighter.txt'),'utf8').includes('Copyright (c) 2022 ELABBASSI Hicham'));
    assert.equal(f.requests(),0);
});


test('sample Places saves visits and reuses the same place across languages',async()=>{
    const f=fixture(async()=>({status:200,json:{status:'1',pois:[{id:'sample-place',name:'Example Park',pname:'',cityname:'Beijing',adname:'',address:'Sample road',location:'116.4,39.9'}]}}));
    for(const lang of ['en','fr','ja','de','zh']) {
        const root=await f.view('places',lang);
        all(root).find(node=>node.tag==='input').value='Example Park';
        await all(root).find(node=>node.tag==='button').click();
        const choice=all(root).find(node=>node.tag==='button'&&node.text==='Example Park Beijing');
        assert(choice);await choice.click();
        const day=f.opened.at(-1);assert(day?.startsWith('Capture Sample/daily/'));
        const notes=[...f.files.keys()].filter(p=>p.startsWith('Capture Sample/places/')&&p.endsWith('.md'));
        assert.equal(notes.length,1);assert(f.files.get(notes[0]).includes('amap_id: "sample-place"'));
        assert.deepEqual(f.metadata[day].places,['[['+notes[0].slice(0,-3)+'|Example Park]]']);
        assert.equal(choice.disabled,false);
    }
    assert.equal(f.requests(),5);
});

test('sample Study replaces counts, preserves activity at zero and retains data on failure',async()=>{
    let failed=false,finished=2;
    const f=fixture(async options=>failed?{status:401,json:{}}:{status:200,json:{data:options.url.endsWith('get_today_items')
        ? {today_items:[{voc_id:'new',is_new:true,is_finished:true},{voc_id:'review',is_new:false,is_finished:true}]}
        : {progress:{finished,total:10,study_time:30}}}});
    for(const lang of ['en','fr','ja','de','zh']) {
        const root=await f.view('study',lang),button=all(root).find(node=>node.tag==='button');
        await button.click();
        const day=f.opened.at(-1);assert(day?.startsWith('Capture Sample/daily/'));
        assert.deepEqual(f.metadata[day],{new_words:1,review_words:1,studied:true});
        finished=0;await button.click();
        assert.deepEqual(f.metadata[day],{new_words:0,review_words:0,studied:true});
        failed=true;const opened=f.opened.length;await button.click();
        assert.equal(f.opened.length,opened);
        assert.deepEqual(f.metadata[day],{new_words:0,review_words:0,studied:true});
        assert(all(root).some(node=>/Token|トークン/.test(node.textContent??'')),lang);
        assert.equal(button.disabled,false);failed=false;finished=2;
    }
});

test('sample Daily source guides point to the template directory of their language',()=>{
    for(const [page,directory] of [['Daily-sources.md','templates'],['fr/Daily-sources.md','fr/templates'],['ja/デイリーソース.md','ja/templates'],['de/Daily-Quellen.md','de/templates'],['zh-CN/日记来源.md','zh-CN/templates']]) {
        assert(fs.readFileSync(path.join(sample,page),'utf8').includes('Capture Sample/'+directory),page);
        assert(fs.existsSync(path.join(sample,directory,'Daily.md')));
    }
});

test('sample Exercise saves daily weights, renders trend chart with range filters and opens daily notes across languages',async()=>{
    const f=fixture();
    const root=await f.view('exercise','en');
    assert.equal(all(root).filter(n=>n.tag==='svg'&&n.class==='capture-weight-svg').length,0);
    f.input(root,'Weight date').value='2026-10-01';
    f.input(root,'Weight (kg)').value='68.0';
    await f.button(root,'Save weight').click();
    assert.equal(f.metadata['Capture Sample/daily/2026-10-01.md'].weight,68);
    f.input(root,'Weight date').value='2026-12-04';
    f.input(root,'Weight (kg)').value='65.4';
    await f.button(root,'Save weight').click();
    assert.equal(f.metadata['Capture Sample/daily/2026-12-04.md'].weight,65.4);
    const chart=()=>all(root).find(n=>n.tag==='svg'&&n.class==='capture-weight-svg');
    assert(chart(),'Expected weight trend SVG after saving weights');
    assert.equal(all(chart()).filter(n=>n.tag==='circle').length,2);
    f.button(root,'30D').click();
    assert.equal(all(chart()).filter(n=>n.tag==='circle').length,1);
    await all(chart()).find(n=>n.tag==='circle').click();
    await Promise.resolve();await Promise.resolve();
    assert.equal(f.opened.at(-1),'Capture Sample/daily/2026-12-04.md');
    for(const lang of ['fr','ja','de']) {
        const langRoot=await f.view('exercise',lang);
        const langChart=all(langRoot).find(n=>n.tag==='svg'&&n.class==='capture-weight-svg');
        assert.equal(all(langChart).filter(n=>n.tag==='circle').length,2,lang);
        if(lang!=='ja') {
            const labels=all(langRoot).flatMap(n=>[n.text??'',n.textContent??'',n['aria-label']??'']).join(' ');
            assert(!/[\u3400-\u9fff]/.test(labels),`${lang}: ${labels}`);
        }
    }
    const frRoot=await f.view('exercise','fr');
    f.input(frRoot,'Date du poids').value='2026-12-04';
    f.input(frRoot,'Poids (kg)').value='';
    await f.button(frRoot,'Enregistrer le poids').click();
    assert.equal('weight' in f.metadata['Capture Sample/daily/2026-12-04.md'],false);
    assert.equal(f.requests(),0);
});

test('sample Courses fetches Bilibili playlists, checks episodes, refreshes and unlinks',async()=>{
    const f=fixture(async()=>({status:200,json:{code:0,data:{bvid:'BV1xx411c7mD',title:'Sample Course',pages:[{page:1,part:'Intro'},{page:2,part:'Core'}]}}}));
    const root=await f.view('courses','en');
    f.input(root,'Course playlist URL').value='https://www.bilibili.com/video/BV1xx411c7mD';
    await f.button(root,'Fetch playlist').click();
    const saved=JSON.parse(f.files.get('Capture Sample/data/courses.json'));
    assert.equal(saved.catalog['bilibili:BV1xx411c7mD'].episodes.length,2);
    assert.deepEqual(saved.current['bilibili:BV1xx411c7mD'].seasons['bilibili:BV1xx411c7mD'].episodeNumbers,[1,2]);
    const checks=all(root).filter(n=>n.type==='checkbox');
    assert.equal(checks.length,2);
    checks[1].checked=true;await checks[1].change();
    assert.deepEqual(JSON.parse(f.files.get('Capture Sample/data/courses.json')).current['bilibili:BV1xx411c7mD'].seasons['bilibili:BV1xx411c7mD'].watched,[1,2]);
    await f.button(root,'Refresh episodes').click();
    assert.equal(f.requests(),2);
    await f.button(root,'Unlink').click();
    assert.equal(JSON.parse(f.files.get('Capture Sample/data/courses.json')).current['bilibili:BV1xx411c7mD'].seasons['bilibili:BV1xx411c7mD'].active,false);
});

test('sample Places supports reordering, removing visits, reusing saved notes and bundles Places.base',async()=>{
    const f=fixture(async options=>({status:200,json:{status:'1',pois:[options.url.includes('Park')
        ? {id:'p1',name:'Park',pname:'',cityname:'Beijing',adname:'',address:'Road 1',location:'116.4,39.9'}
        : {id:'p2',name:'Museum',pname:'',cityname:'Beijing',adname:'',address:'Road 2',location:'116.5,39.9'}]}}));
    const root=await f.view('places','en');
    f.input(root,'Place keywords').value='Park';
    await f.button(root,'Search places').click();
    await f.button(root,'Park Beijing').click();
    f.input(root,'Place keywords').value='Museum';
    await f.button(root,'Search places').click();
    await f.button(root,'Museum Beijing').click();
    const day=f.opened.at(-1);
    assert.equal(f.metadata[day].places.length,2);
    const mapsBeforeReorder=f.elCalls.length;
    assert.equal(mapsBeforeReorder,2);
    assert(f.elCalls.at(-1).text.includes('type: map'));
    await f.button(root,'Down').click();
    assert(f.metadata[day].places[0].includes('Museum'));
    assert.equal(f.elCalls.length,mapsBeforeReorder);
    await f.button(root,'Remove').click();
    assert.equal(f.metadata[day].places.length,1);
    const baseText=fs.readFileSync(path.join(sample,'Places.base'),'utf8');
    assert(baseText.includes('Capture Sample/places'));
    assert.deepEqual([...baseText.matchAll(/file\.inFolder\("([^"]+)"\)/g)].map(match=>match[1]), ['Capture Sample/places']);
});

test('sample Series and Courses mark finished atomically via completeCurrent and hide active checkboxes',async()=>{
    const f=fixture(async options=>options.url.includes('bilibili')
        ? {status:200,json:{code:0,data:{bvid:'BV1xx411c7mD',title:'Sample Course',pages:[{page:1,part:'Intro'},{page:2,part:'Core'}]}}}
        : {status:200,json:options.url.includes('search/tv')?{results:[{id:42,name:'Example',first_air_date:'2020-01-01'}]}:options.url.includes('/season/')?{episodes:[{episode_number:1,name:'Pilot',air_date:'2020-01-01'},{episode_number:2,name:'Finale',air_date:'2020-01-08'}]}:{seasons:[{season_number:1,name:'Season 1',episode_count:2}]}});
    const sRoot=await f.view('series','en');
    f.input(sRoot,'Series title').value='Example';
    await f.button(sRoot,'Search series').click();
    await f.button(sRoot,'Example 2020').click();
    await f.button(sRoot,'Season 1 (2 episodes)').click();
    await f.button(sRoot,'Mark finished').click();
    const seriesSaved=JSON.parse(f.files.get('Capture Sample/data/series.json'));
    assert.equal('42' in seriesSaved.current,false);
    const [[,seriesDay]]=Object.entries(seriesSaved.days);
    assert.deepEqual(seriesDay['42'].seasons['42:1'].watched,[1,2]);
    assert.equal(all(sRoot).filter(n=>n.type==='checkbox').length,0);
    assert(all(sRoot).some(n=>n.text==='Completed today:'));

    const cRoot=await f.view('courses','en');
    f.input(cRoot,'Course playlist URL').value='https://www.bilibili.com/video/BV1xx411c7mD';
    await f.button(cRoot,'Fetch playlist').click();
    await f.button(cRoot,'Mark finished').click();
    const coursesSaved=JSON.parse(f.files.get('Capture Sample/data/courses.json'));
    assert.equal('bilibili:BV1xx411c7mD' in coursesSaved.current,false);
    const [[,courseDay]]=Object.entries(coursesSaved.days);
    assert.deepEqual(courseDay['bilibili:BV1xx411c7mD'].seasons['bilibili:BV1xx411c7mD'].watched,[1,2]);
    assert.equal(all(cRoot).filter(n=>n.type==='checkbox').length,0);
});

test('sample link import deduplicates and preserves the sample on a blocked response in all five languages', async () => {
    let html = '<h1>Test game</h1>';
    const f = fixture(async () => ({status:200, text:html}));
    for (const [lang, note, label, add] of [
        ['zh','zh-CN/豆瓣收藏','豆瓣条目链接','添加条目'], ['en','Douban','Douban item link','Add item'],
        ['fr','fr/Douban','Lien Douban','Ajouter une entrée'], ['ja','ja/Douban','豆瓣の項目リンク','項目を追加'],
        ['de','de/Douban','Douban-Link','Eintrag hinzufügen'],
    ]) {
        const p = 'Capture Sample/' + note + '.md';
        const original = fs.readFileSync(path.join(sample, note + '.md'), 'utf8');
        f.files.set(p, original); html = '<h1>Test game</h1>';
        const root = await f.view('douban', lang);
        f.input(root,label).value = 'https://www.douban.com/game/7/';
        await f.button(root,add).click(); await f.button(root,add).click();
        const saved = f.files.get(p);
        assert.equal(saved.split('^item-game-7').length,2);
        assert.equal(saved.split('<!-- douban:items -->')[0], original.split('<!-- douban:items -->')[0]);
        assert.equal(saved.split('<!-- douban:/items -->')[1], original.split('<!-- douban:/items -->')[1]);
        html = '<title>安全验证</title>'; await f.button(root,add).click(); assert.equal(f.files.get(p),saved);
    }
});

test('sample reading syncs WeRead highlights non-destructively and deduplicates on repeat sync', async () => {
    const t1 = Math.floor(Date.UTC(2026, 4, 15, 12, 0, 0) / 1000);
    const f = fixture(async options => {
        const body = JSON.parse(options.body);
        if (body.api_name === '/user/notebooks') {
            return {
                status: 200,
                json: {
                    hasMore: 0,
                    books: [
                        { book: { bookId: '9001', title: 'Sample Novel', author: 'Author X', cover: '', type: 0 }, noteCount: 1, reviewCount: 1, sort: t1 },
                        { book: { bookId: '9002', title: 'Sample Feed', author: '', cover: '', type: 3 }, noteCount: 3, reviewCount: 0, sort: t1 },
                    ],
                },
            };
        }
        if (body.api_name === '/book/bookmarklist') {
            return {
                status: 200,
                json: {
                    chapters: [{ chapterUid: 1, chapterIdx: 1, title: 'Chapter 1' }],
                    updated: [{ bookmarkId: 'bm-1', chapterUid: 1, range: '10-40', markText: 'A synthetic highlight line.', createTime: t1 }],
                },
            };
        }
        if (body.api_name === '/review/list/mine') {
            return {
                status: 200,
                json: {
                    hasMore: 0,
                    reviews: [{ reviewId: 'rv-1', review: { reviewId: 'rv-1', chapterUid: 1, range: '10-40', abstract: 'A synthetic highlight line.', content: 'Synthetic note.', type: 1, createTime: t1 } }],
                },
            };
        }
        throw new Error(`Unexpected WeRead call: ${body.api_name}`);
    });
    const notePath = 'Capture Sample/reading/Sample Novel.md';
    f.files.set(notePath, '---\ntitle: "Sample Novel"\n---\n\n### Notes\n\nKeep handwritten note.\n\n### Quotes\n');
    const root = await f.view('reading', 'en');
    await f.button(root, 'Sync WeRead highlights').click();
    const afterFirst = f.files.get(notePath);
    assert(afterFirst.includes('Keep handwritten note.'));
    assert(afterFirst.includes('> A synthetic highlight line.\n>\n> Note: Synthetic note.\n> —— 2026-05-15 · WeRead'));
    assert(!f.files.has('Capture Sample/reading/Sample Feed.md'));
    await f.button(root, 'Sync WeRead highlights').click();
    assert.equal(f.files.get(notePath), afterFirst);
    const legacy = afterFirst.replace(/^<!-- weread-(?:book|quote):.* -->\n+/gm,'');
    f.files.set(notePath,legacy);
    await f.button(root, 'Sync WeRead highlights').click();
    assert.equal(f.files.get(notePath).split('A synthetic highlight line.').length,2);
    assert(f.files.get(notePath).includes('<!-- weread-quote:'));
    const adopted=f.files.get(notePath);
    await f.button(root, 'Sync WeRead highlights').click();
    assert.equal(f.files.get(notePath),adopted);
});

test('reading lists saved books and isolates same-title WeRead books and revised thoughts', async () => {
    let thought='First thought';
    const f=fixture(async options=>{
        const request=JSON.parse(options.body);
        const json=request.api_name==='/user/notebooks'
            ? {books:['a','b'].map(bookId=>({book:{title:'Novel',bookId},noteCount:1}))}
            : request.api_name==='/book/bookmarklist'
                ? {updated:[{bookmarkId:'mark',range:'0-1',markText:'Text '+request.bookId}]}
                : {reviews:[{review:{range:'0-1',content:thought}}]};
        return {status:200,json};
    });
    const root=await f.view('reading');
    f.input(root,'当前页').value='20';
    await f.button(root,'保存阅读页码').click();
    assert(all(root).some(node=>node.tag==='button' && node.text.includes('sample-book') && node.text.includes('20')));
    const sync=()=>f.button(root,'同步微信读书划线').click();
    await sync();
    const first='Capture Sample/reading/Novel.md', second='Capture Sample/reading/Novel (b).md';
    assert(f.files.get(first).includes('Text a'));
    assert(!f.files.get(first).includes('Text b'));
    assert(f.files.get(second).includes('Text b'));
    f.files.set(first, f.files.get(first)+'\nHandwritten\n');
    thought='Updated thought';
    await sync();
    const result=f.files.get(first);
    assert(result.includes('Handwritten') && result.includes(thought));
    await sync();
    assert.equal(f.files.get(first),result);
});

test('daily templates keep network data on a single escaped line in every language',async()=>{
    const f=fixture();
    const value='Text\n### extra\n~~~sample\n`inline` [[link]] <tag>';
    f.records.daily=()=>({
        location:async()=>({city:value}),weather:async()=>({dayweather:value,nightweather:value}),
        moon:async()=>null,greeting:async()=>value,poetry:async()=>({title:value,content:value}),
    });
    for(const lang of ['','zh-CN','fr','ja','de']){
        const template=readDailyTemplate(lang,'templates/Daily.md');
        const render=new AsyncFunction('app','tp','let tR="";'+template+';return tR;');
        const text=await render(f.app,{file:{title:'2026-11-16'}});
        assert(!text.includes('\n### extra') && !text.includes('~~~') && !text.includes('[[link]]') && !text.includes('`inline`'),lang);
        assert(text.includes('&lt;tag&gt;') && text.includes('## Notes'),lang);
    }
});

function deskFixture() {
    const f=fixture();
    const yaml=require('yaml');
    for (const path of ['daily/2026-01-05.md','daily/2026-01-06.md','reading/Orbit.md','works/Signal.md','knowledge/Parallax.md','places/Greenwich.md','data/reading.json','data/series.json','data/courses.json']) {
        f.files.set('Capture Sample/'+path,fs.readFileSync(require('path').join(sample,path),'utf8'));
    }
    f.app.fileManager.processFrontMatter=async(file,fn)=>f.app.vault.process(file,src=>{
        const data=f.records.readFrontmatter(src) ?? {};
        fn(data);
        return '---\n'+yaml.stringify(data)+'---\n'+src.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/,'');
    });
    f.fm=path=>f.records.readFrontmatter(f.files.get('Capture Sample/'+path+'.md'));
    return f;
}

test('sample workbench loads five locales offline with no writes or optional modules',async()=>{
    const f=deskFixture(), saved=[...f.files];
    for(const id of Object.keys(f.config.modules)) f.config.modules[id]=false;
    for(const [lang,labels] of Object.entries({
        zh:['回顾','作品','知识库','日记'], en:['Review','Works','Knowledge','Journal'],
        de:['Rückblick','Werke','Wissen','Tagebuch'], ja:['振り返り','作品','知識','日記'], fr:['Bilan','Œuvres','Connaissances','Journal'],
    })) {
        const root=await f.view('desk',lang);
        for (const label of labels) {
            await f.button(root,label).click();
            assert.equal(all(root).find(el=>el.attr?.role==='status').textContent,'');
            if (!['zh','ja'].includes(lang)) assert(!all(root).some(el=>/[\u3400-\u9fff]/.test(el.text??'')),lang);
        }
    }
    assert.deepEqual([...f.files],saved);
    assert.equal(f.requests(),0);
});

test('sample dashboard joins page deltas, sleep, tasks, goals and yearly heatmap without touching other folders',async()=>{
    const f=deskFixture();
    const outside='daily/2026-01-05.md';
    f.files.set(outside,'- [ ] private');
    const root=await f.view('desk');
    const click=async label=>f.button(root,label).click();
    await click('示例日期');
    assert(!all(root).some(n=>n.text==='private'));
    await click('完成');
    assert(f.files.get('Capture Sample/daily/2026-01-05.md').includes('- [x] Orbit'));
    f.input(root,'新任务').value='[[link]]';
    await click('添加任务');
    assert(f.files.get('Capture Sample/daily/2026-01-06.md').includes('- [ ] \\[\\[link\\]\\]'));
    f.input(root,'方向').value='New';
    await click('保存日记');
    await click('增加');
    assert.equal(f.fm('daily/2026-01-06').readingMinutes,1);
    assert.equal(f.fm('daily/2026-01-06').focus,'New');
    await click('回顾');
    const metric=async value=>{const field=f.input(root,'指标');field.value=value;await field.change();};
    await metric('pages');
    assert(all(root).some(x=>x.text?.includes('合计 19')));
    for (const key of ['episodes','lessons','places']) {
        await metric(key);
        assert(all(root).some(x=>x.text?.includes('合计 1')),key);
    }
    await metric('sleep');
    assert(all(root).some(x=>x.text?.includes('平均 7.25')));
    await click('本月');
    await click('打开复盘');
    assert(f.files.has('Capture Sample/reviews/2026-01.md'));
    await click('全年');
    assert.equal(all(root).filter(el=>el['data-level']!==undefined).length,365);
    assert.equal(f.files.get(outside),'- [ ] private');
    assert.equal(f.requests(),0);
});

test('sample works support completion, links, daily selection, excerpts, knowledge filtering and note creation',async()=>{
    const f=deskFixture(), root=await f.view('desk');
    const click=async label=>f.button(root,label).click();
    await click('示例日期');
    await click('作品');
    await click('进行中 → 完成');
    assert.equal(f.fm('reading/Orbit').state,'completed');
    await click('记录到日记');
    assert.equal(f.fm('daily/2026-01-06').activities.length,2);
    await click('取消当天记录');
    assert.equal(f.fm('daily/2026-01-06').activities.length,1);
    f.input(root,'摘抄').value='Excerpt\n### Heading';
    await click('保存摘抄');
    assert(f.files.get('Capture Sample/reading/Orbit.md').includes('> Excerpt \\#\\#\\# Heading'));
    await click('添加关联');await click('添加关联');
    assert.deepEqual(f.fm('reading/Orbit').related,['[[Capture Sample/works/Signal]]']);
    await click('知识库');
    f.input(root,'标题或标签').value='optics';
    await click('筛选');await click('分屏研读');
    assert.equal(f.opened.at(-1),'Capture Sample/knowledge/Parallax.md');
    f.input(root,'标题').value='Notes';
    await click('新建笔记');
    assert.equal(f.fm('knowledge/Notes').kind,'note');
    assert.equal(f.opened.at(-1),'Capture Sample/knowledge/Notes.md');
    assert.equal(f.requests(),0);
});

test('sample links book identities across services, preserves manual credits and follows renamed notes',async()=>{
    const f=deskFixture();
    f.files.set('Capture Sample/reading/Orbit.md','---\ntitle: Orbit\nauthor:\n  - A\n  - B\n---\n### Notes\nKeep\n');
    const p='Capture Sample/zh-CN/豆瓣收藏.md';
    f.files.set(p,fs.readFileSync(path.join(sample,'zh-CN/豆瓣收藏.md'),'utf8'));
    f.records.services.fetchDoubanItem=async()=>({title:'Orbit',id:'123',kind:'book',author:'Remote',translator:'C',url:'https://book.douban.com/subject/123/'});
    await f.button(await f.view('douban'),'添加条目').click();
    f.records.services.fetchWereadNotebooks=async()=>[{bookId:'w',title:'Orbit',author:'Remote',noteCount:1}];
    f.records.services.fetchWereadHighlights=async()=>({highlights:[{id:'x',text:'Text'}]});
    const sync=async()=>f.button(await f.view('reading'),'同步微信读书划线').click();
    await sync();
    const fm=f.fm('reading/Orbit');
    assert.equal(fm.douban_id,'123');
    assert.equal(fm.weread_id,'w');
    assert.deepEqual(fm.author,['A','B']);
    assert.equal(fm.translator,'C');
    f.files.set('Capture Sample/reading/Renamed.md',f.files.get('Capture Sample/reading/Orbit.md'));
    f.files.delete('Capture Sample/reading/Orbit.md');
    await sync();
    assert(!f.files.has('Capture Sample/reading/Orbit.md'));
    assert(f.files.get('Capture Sample/reading/Renamed.md').includes('Keep'));
});

test('bundled offline series, courses and place can be reused without credentials', async()=>{
    const f=deskFixture();
    for (const key of ['series','courses']) {
        const page=await f.view(key);
        const boxes=all(page).filter(n=>n.type==='checkbox');
        assert.equal(boxes.length,3);
        assert.equal(boxes[0].checked,true);
        boxes[1].checked=true;
        await boxes[1].change();
        const data=JSON.parse(f.files.get('Capture Sample/data/'+key+'.json'));
        assert.deepEqual(data.current['sample-'+key].seasons['sample-'+key].watched,[1,2]);
    }
    const page=await f.view('places');
    await f.button(page,'Greenwich').click();
    assert([...f.files.keys()].some(p=>p.startsWith('Capture Sample/daily/') && f.fm(p.slice(15,-3)).places?.some(place=>place.includes('Greenwich|'))));
    assert.equal(f.requests(),0);
});

test('sample workbench creates linked notes from sample catalogs and refuses to overwrite an existing note',async()=>{
    const f=deskFixture();
    f.files.set('Capture Sample/Podcasts.md','- 2026-01-06 [Wave](<https://example.org/>) <!-- media-state: completed --> ^apple-42\n');
    f.files.set('Capture Sample/Douban.md','- 2026-01-06 [Book](<https://book.douban.com/subject/123/>) <!-- douban-state: 在读 --> ^douban-123');
    const root=await f.view('desk');
    await f.button(root,'作品').click();
    const buttons=()=>all(root).filter(n=>n.tag==='button'&&n.text==='创建摘抄笔记');
    await buttons()[0].click();
    assert.equal(f.fm('works/Wave').source,'[[Capture Sample/Podcasts#^apple-42]]');
    await buttons()[1].click();
    assert.equal(f.fm('reading/Book').douban_id,'123');
    const initial=f.files.get('Capture Sample/reading/Book.md');
    f.input(root,'标题').value='Book';
    await f.button(root,'新建作品').click();
    assert.equal(f.files.get('Capture Sample/reading/Book.md'),initial);
    assert.equal(f.requests(),0);
});

test('sample desk rejects invalid dates and stale edits', async()=>{
    const f=deskFixture(), root=await f.view('desk');
    await f.button(root,'示例日期').click();
    const path='Capture Sample/daily/2026-01-06.md';
    f.files.set(path,f.files.get(path).replace('focus: Signal','focus: Manual'));
    await f.button(root,'保存日记').click();
    assert.equal(f.fm('daily/2026-01-06').focus,'Manual');
    const before=[...f.files],date=f.input(root,'记录日期');
    date.value='2026-02-30';await date.change();
    assert.equal(all(root).find(n=>n.attr?.role==='status').textContent,'请选择有效日期。');
    assert.deepEqual([...f.files],before);
});

test('workbench preserves unsaved journal fields and goal selection while adding tasks and progress', async()=>{
    const f=deskFixture(), root=await f.view('desk');
    const click=async label=>f.button(root,label).click();
    await click('示例日期');
    assert.equal(all(root).filter(el=>el.cls?.startsWith('cs-card ')).length,4);
    assert.equal(all(root).filter(el=>el.cls==='cs-summary').length,2);
    f.input(root,'方向').value='Draft';
    f.input(root,'目标').value='exerciseMinutes';
    f.input(root,'数量').value='10';
    await click('增加');
    f.input(root,'新任务').value='Review';
    await click('添加任务');
    assert.equal(f.input(root,'方向').value,'Draft');
    assert.equal(f.input(root,'目标').value,'exerciseMinutes');
    assert.equal(f.fm('daily/2026-01-06').exerciseMinutes,10);
    assert.equal(f.input(root,'新任务').value,'');
    await click('保存日记');
    assert.equal(f.fm('daily/2026-01-06').focus,'Draft');
    assert.equal(f.requests(),0);
});

test('tracker controls precede collapsible help in every language',()=>{
    let count=0;
    for (const name of markdownFiles(sample)) {
        const page=fs.readFileSync(path.join(sample,name),'utf8');
        if (!page.includes('dv.view("Capture Sample/scripts/demo"')) continue;
        assert(page.indexOf('dv.view(')<page.search(/^> \[!(?:example|info)\]-/m),name);
        assert(!page.split(/\r?\n/).some(line=>line.startsWith('> ')&&((line.match(/\*\*/g)??[]).length%2)),name);
        count++;
    }
    assert.equal(count,40);
});

test('sample weight and place controls show committed changes before Obsidian refreshes its metadata cache',async()=>{
    const f=fixture();
    f.app.metadataCache.getFileCache=()=>({frontmatter:{weight:68}});
    const exercise=await f.view('exercise');
    f.input(exercise,'体重日期').value='2026-01-06';
    f.input(exercise,'体重（kg）').value='62.2';
    await f.button(exercise,'保存体重').click();
    assert.equal(f.input(exercise,'体重（kg）').value,'62.2');
    f.input(exercise,'体重（kg）').value='';
    await f.button(exercise,'保存体重').click();
    assert.equal(f.input(exercise,'体重（kg）').value,'');
    f.files.set('Capture Sample/places/Greenwich.md','');
    const places=await f.view('places');
    await f.button(places,'Greenwich').click();
    assert(f.button(places,'移除'));
    await f.button(places,'移除').click();
    assert(!f.button(places,'移除'));
    assert.equal(f.requests(),0);
});

test('sample workbench uses the same generic fields and activities in every locale', async()=>{
    const f=deskFixture();
    for(const [lang,knowledge] of Object.entries({zh:'知识库',en:'Knowledge',fr:'Connaissances',ja:'知識',de:'Wissen'})){
        const root=await f.view('desk',lang);
        const options=()=>all(root).filter(node=>node.tag==='select')[0].children.map(node=>node.value);
        assert.deepEqual(options(),['readingMinutes','studyMinutes','exerciseMinutes']);
        await f.button(root,knowledge).click();
        assert.deepEqual(options(),['note','reference','thinking','project']);
    }
    const root=await f.view('desk');
    for (const label of ['示例日期','回顾']) await f.button(root,label).click();
    const metric=f.input(root,'指标');
    metric.value='readingMinutes';
    await metric.change();
    assert(all(root).some(n=>n.text?.includes('合计 25')));
    assert.equal(f.requests(),0);
});

test('sample workbench trashes other language examples on confirmation and silently updates sample template config', async()=>{
    const f=deskFixture();
    const manifestFiles=fs.readFileSync(path.join(sample,'../../scripts/sample-files.txt'),'utf8').trim().split(/\r?\n/);
    for (const rel of manifestFiles) {
        const full='Capture Sample/'+rel;
        if (!f.files.has(full)) f.files.set(full,'sample:'+rel);
    }
    f.files.set('Capture Sample/fr/Personal.md','user note');
    const folders=new Set(['Capture Sample/zh-CN','Capture Sample/zh-CN/templates','Capture Sample/templates',
        'Capture Sample/fr','Capture Sample/fr/templates','Capture Sample/ja','Capture Sample/ja/templates',
        'Capture Sample/de','Capture Sample/de/templates']);
    const trashed=[];
    const configFiles=new Map([
        ['.obsidian/daily-notes.json', JSON.stringify({ folder:'Capture Sample/daily', format:'YYYY-MM-DD', template:'Capture Sample/zh-CN/templates/Task Daily', autorun:false }, null, 2)+'\n'],
        ['.obsidian/plugins/templater-obsidian/data.json', JSON.stringify({ templates_folder:'Capture Sample/zh-CN/templates', trigger_on_file_creation:false }, null, 2)+'\n'],
    ]);
    const dailyOpts={ template:'Capture Sample/zh-CN/templates/Task Daily' };
    const templaterPlugin={ settings:{ templates_folder:'Capture Sample/zh-CN/templates' } };
    f.app.vault.configDir='.obsidian';
    f.app.internalPlugins={ getPluginById: id => id==='daily-notes' ? { instance:{ options: dailyOpts } } : null };
    f.app.plugins.plugins['templater-obsidian']=templaterPlugin;
    const origRead=f.app.vault.adapter.read;
    f.app.vault.adapter={
        exists: async p => configFiles.has(p),
        read: async p => configFiles.has(p) ? configFiles.get(p) : origRead(p),
        write: async (p, text) => { configFiles.set(p, text); },
    };
    const origGet=f.app.vault.getAbstractFileByPath;
    f.app.vault.getAbstractFileByPath=p=>{
        if (folders.has(p)) {
            const prefix=p+'/';
            const children=[...[...f.files.keys()].filter(k=>k.startsWith(prefix)), ...[...folders].filter(k=>k.startsWith(prefix))];
            return { path:p, children };
        }
        return origGet(p);
    };
    f.app.fileManager.trashFile=async item=>{
        trashed.push(item.path);
        if (Array.isArray(item.children)) folders.delete(item.path);
        else f.files.delete(item.path);
    };
    const root=await f.view('desk','en');
    assert(f.button(root,'Keep only this language'));
    await f.button(root,'Keep only this language').click();
    assert(all(root).some(n=>n.text==='Move other language examples (52 files) to trash?'));
    await f.button(root,'Cancel').click();
    assert.equal(trashed.length,0);
    await f.button(root,'Keep only this language').click();
    await f.button(root,'Move to trash').click();
    assert.equal(trashed.filter(p=>p.endsWith('.md')).length,52);
    assert(!f.files.has('Capture Sample/zh-CN/工作台.md'));
    assert(!f.files.has('Capture Sample/ja/ワークスペース.md'));
    assert(!f.files.has('Capture Sample/de/Arbeitsbereich.md'));
    assert(!folders.has('Capture Sample/zh-CN'));
    assert(!folders.has('Capture Sample/ja'));
    assert(!folders.has('Capture Sample/de'));
    assert(f.files.has('Capture Sample/fr/Personal.md'));
    assert(folders.has('Capture Sample/fr'));
    assert(f.files.has('Capture Sample/Workbench.md'));
    assert(f.files.has('Capture Sample/templates/Task Daily.md'));
    assert(f.files.has('Capture Sample/Places.base'));
    assert(f.files.has('Capture Sample/reading/Orbit.md'));
    assert.equal(JSON.parse(configFiles.get('.obsidian/daily-notes.json')).template,'Capture Sample/templates/Task Daily');
    assert.equal(JSON.parse(configFiles.get('.obsidian/plugins/templater-obsidian/data.json')).templates_folder,'Capture Sample/templates');
    assert.equal(dailyOpts.template,'Capture Sample/templates/Task Daily');
    assert.equal(templaterPlugin.settings.templates_folder,'Capture Sample/templates');
    assert(!f.button(root,'Keep only this language'));
    assert.equal(all(root).find(n=>n.attr?.role==='status').textContent,'Moved other language examples (52 files) to trash.');

    // Personal vault template configs outside Capture Sample remain untouched.
    const f2=deskFixture();
    f2.files.set('Capture Sample/Workbench.md','en');
    const personalDaily=JSON.stringify({ template:'Template/Daily' }, null, 2)+'\n';
    const personalTemplater=JSON.stringify({ templates_folder:'Template' }, null, 2)+'\n';
    const cfg2=new Map([['.obsidian/daily-notes.json', personalDaily], ['.obsidian/plugins/templater-obsidian/data.json', personalTemplater]]);
    f2.app.vault.configDir='.obsidian';
    const origRead2=f2.app.vault.adapter.read;
    f2.app.vault.adapter={ exists: async p=>cfg2.has(p), read: async p=>cfg2.has(p)?cfg2.get(p):origRead2(p), write: async (p,text)=>{cfg2.set(p,text);} };
    f2.app.fileManager.trashFile=async item=>{ f2.files.delete(item.path); };
    const root2=await f2.view('desk','zh');
    await f2.button(root2,'仅保留当前语言').click();
    await f2.button(root2,'确认移至回收站').click();
    assert.equal(cfg2.get('.obsidian/daily-notes.json'), personalDaily);
    assert.equal(cfg2.get('.obsidian/plugins/templater-obsidian/data.json'), personalTemplater);
});
