// Dataview view. Only explicit actions write to the example folder.
await (async () => {
    const { base, root, records, t, locale = 'zh', today, folder, ensureDay, diaryPath, action, status } = input;
    const desk = root.createDiv({ cls: 'cs-desk' });
    const nav = desk.createDiv({ cls: 'cs-nav' });
    const tabsEl = nav.createDiv({ cls: 'cs-tabs' });
    const dates = nav.createDiv({ cls: 'cs-dates' });
    const langBar = desk.createDiv({ cls: 'cs-lang' });
    const body = desk.createDiv({ cls: 'cs-body' });
    const localeSpec = {
        zh: {
            templates: base + '/zh-CN/templates',
            folders: [base + '/zh-CN/templates', base + '/zh-CN'],
            files: [
                'zh-CN/工作台.md', 'zh-CN/开始使用.md', 'zh-CN/阅读记录.md', 'zh-CN/剧集记录.md',
                'zh-CN/课程记录.md', 'zh-CN/地点记录.md', 'zh-CN/运动记录.md', 'zh-CN/学习同步.md',
                'zh-CN/豆瓣收藏.md', 'zh-CN/任务记录.md', 'zh-CN/日记来源.md',
                'zh-CN/templates/Daily.md', 'zh-CN/templates/Task Daily.md',
            ],
        },
        en: {
            templates: base + '/templates',
            folders: [base + '/templates'],
            files: [
                'Workbench.md', 'Start.md', 'Reading.md', 'Series.md',
                'Courses.md', 'Places.md', 'Exercise.md', 'Study.md',
                'Douban.md', 'Tasks.md', 'Daily-sources.md',
                'templates/Daily.md', 'templates/Task Daily.md',
            ],
        },
        fr: {
            templates: base + '/fr/templates',
            folders: [base + '/fr/templates', base + '/fr'],
            files: [
                'fr/Bureau.md', 'fr/Demarrer.md', 'fr/Lecture.md', 'fr/Series.md',
                'fr/Cours.md', 'fr/Lieux.md', 'fr/Sport.md', 'fr/Etudes.md',
                'fr/Douban.md', 'fr/Tasks.md', 'fr/Daily-sources.md',
                'fr/templates/Daily.md', 'fr/templates/Task Daily.md',
            ],
        },
        ja: {
            templates: base + '/ja/templates',
            folders: [base + '/ja/templates', base + '/ja'],
            files: [
                'ja/ワークスペース.md', 'ja/はじめに.md', 'ja/読書記録.md', 'ja/シリーズ記録.md',
                'ja/コース記録.md', 'ja/場所記録.md', 'ja/運動記録.md', 'ja/学習同期.md',
                'ja/Douban.md', 'ja/タスク記録.md', 'ja/デイリーソース.md',
                'ja/templates/Daily.md', 'ja/templates/Task Daily.md',
            ],
        },
        de: {
            templates: base + '/de/templates',
            folders: [base + '/de/templates', base + '/de'],
            files: [
                'de/Arbeitsbereich.md', 'de/Starten.md', 'de/Lesen.md', 'de/Serien.md',
                'de/Kurse.md', 'de/Orte.md', 'de/Training.md', 'de/Lernen.md',
                'de/Douban.md', 'de/Aufgaben.md', 'de/Daily-Quellen.md',
                'de/templates/Daily.md', 'de/templates/Task Daily.md',
            ],
        },
    };
    const icons = {
        now: 'M3 6l2 2 4-4M3 16l2 2 4-4M12 6h9M12 16h9',
        data: 'M5 3h14v18H5zM9 3v18M12 8h4M12 12h4',
        goals: 'M4 20V4m0 1c6-4 10 4 16 0v10c-6 4-10-4-16 0',
        recent: 'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
    };
    function card(parent, kind, label) {
        const section = parent.createDiv({ cls: 'cs-card cs-' + kind });
        const title = section.createEl('h4');
        const ns = 'http://www.w3.org/2000/svg';
        const icon = root.ownerDocument.createElementNS(ns, 'svg');
        icon.setAttribute('viewBox','0 0 24 24');
        icon.setAttribute('aria-hidden','true');
        const path = root.ownerDocument.createElementNS(ns,'path');
        path.setAttribute('d',icons[kind]);
        icon.append(path);
        title.append(icon);
        title.createEl('span',{text:t(label)});
        return section;
    }
    const text = (host, value) => host.createEl('span', { text: String(value) });
    const row = (parent = body) => parent.createDiv({ cls: 'cs-row' });
    function control(host, label, value = '', type = 'text', choices) {
        const wrap = host.createEl('label');
        text(wrap, t(label));
        const el = choices ? wrap.createEl('select') : wrap.createEl('input', {type});
        el.setAttribute('aria-label', t(label));
        for (const [key, name] of choices ?? []) el.createEl('option', {value:key, text:name});
        el.value = String(value);
        return el;
    }
    const pick = (host, key, choices) => control(host, key, choices[0][0], '', choices);
    const files = dir => app.vault.getMarkdownFiles().filter(f => f.path.startsWith(base + '/' + dir + '/'));
    const at = path => app.vault.getAbstractFileByPath(path);
    const name = f => f.path.split('/').pop().replace(/\.md$/, '');
    const open = async (file, split = false) => {
        if (!file || !file.path.startsWith(base + '/')) throw Error(t('找不到示例文件'));
        await app.workspace.getLeaf(split ? 'split' : false).openFile(file);
    };
    const props = async file => records.readFrontmatter(await app.vault.read(file)) ?? {};
    const clean = value => records.markdownText(value).replaceAll('#', '\\#');
    const dirty = () => Error(t('内容已改变，请刷新后重试'));
    const required = value => {
        if (!value.trim()) throw Error(t('请先填写内容'));
        return value.trim();
    };
    const valid = s => /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
    const shift = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0,10);
    const selected = control(dates, '记录日期', today(), 'date');
    const date = () => {
        if (!valid(selected.value)) throw Error(t('请选择有效日期。'));
        return selected.value;
    };
    const periods = [['week','本周'],['month','本月'],['year','全年']];
    function range(mode) {
        const d = date(), y = d.slice(0,4), m = d.slice(0,7);
        if (mode === 'year') return [y + '-01-01', y + '-12-31'];
        if (mode === 'month') return [m+'-01', new Date(Date.UTC(Number(y), Number(m.slice(-2)), 0)).toISOString().slice(0,10)];
        const start = shift(d, -(new Date(d).getUTCDay()+6)%7);
        return [start, shift(start,6)];
    }
    const goals = [['readingMinutes','阅读（分钟）'],['studyMinutes','学习（分钟）'],['exerciseMinutes','运动（分钟）']];
    const types = [['book','书籍'],['movie','电影'],['series','剧集'],['music','音乐'],['game','游戏'],['theater','舞台剧'],
        ['podcast','播客'],['video','视频'],['course','课程']];
    const areas = [['note','笔记'],['reference','资料'],['thinking','思考'],['project','项目']];
    const options = entries => entries.map(([key,label])=>[key,t(label)]);
    const states = [['draft','草稿'],['refined','已整理'],['verified','已验证'],['archived','已归档']];
    const list = value => Array.isArray(value) ? value : value ? [value] : [];
    const days = () => files('daily').filter(f => valid(name(f))).sort((a,b) => name(b).localeCompare(name(a)));
    const total = numbers => numbers.reduce((sum,n) => sum + (Number(n)||0),0);
    const fieldList = [['study','学习'],['exercise','运动'],['routine','日常习惯']];
    function periodFile(mode) {
        const start = range(mode)[0];
        return base + '/reviews/' + (mode === 'week' ? 'W-' + start : start.slice(0,7)) + '.md';
    }
    async function reviewNote(mode) {
        const path = periodFile(mode);
        await folder(base + '/reviews');
        const [start,end] = range(mode);
        const lines = ['### '+start+' → '+end,'','#### '+t('方向'),'','#### '+t('今日亮点')];
        for (const day of days().reverse().filter(f=>name(f)>=start && name(f)<=end)) {
            const fm=await props(day);
            lines.push('- '+wiki(day)+' '+clean(String(fm.highlight || fm.focus || '')));
        }
        lines.push('','#### '+t('待办'),'');
        const file = at(path) ?? await app.vault.create(path,lines.join('\n'));
        await open(file);
    }
    async function diary() {
        const d = date(), file = at(diaryPath(d));
        const fm = file ? await props(file) : {};
        const columns = body.createDiv({cls:'cs-columns'});
        const left = columns.createDiv({cls:'cs-stack'});
        const right = columns.createDiv({cls:'cs-stack'});
        const tasks = card(left,'now','待办');
        const recent = card(left,'recent','最近记录');
        const journal = card(right,'data','日记');
        const targets = card(right,'goals','目标进度');
        const links = row(journal);
        action(links,t('打开日记'),async()=>open(at(await ensureDay(d))));
        for (const [mode,label] of periods.slice(0,2)) action(links,t(label),()=>reviewNote(mode));
        const top = row(journal);
        const focus = control(top,'方向',fm.focus ?? '');
        const highlight = control(top,'今日亮点',fm.highlight ?? '');
        const sleep = row(journal);
        const bed = control(sleep,'入睡',fm.bed ?? '','time');
        const wake = control(sleep,'起床',fm.wake ?? '','time');
        const checks = row(journal);
        const toggles = fieldList.map(([key,label])=>{
            const box = control(checks,label,'','checkbox');
            box.checked = Boolean(fm[key]);
            return [key,box];
        });
        action(checks,t('保存日记'),async()=>{
            if (!!bed.value !== !!wake.value || (bed.value && bed.value === wake.value)) throw Error(t('请检查睡眠时间'));
            const values = {focus:focus.value,highlight:highlight.value,bed:bed.value,wake:wake.value,
                ...Object.fromEntries(toggles.map(([key,box])=>[key,box.checked]))};
            await records.metadata(await ensureDay(d), latest=>{
                for (const key of Object.keys(values)) if (latest[key] !== fm[key]) throw dirty();
                Object.assign(latest,values);
            });
            Object.assign(fm,values);
            await renderRecent();
            status.textContent=t('日记已保存');
        });
        const progress = row(targets);
        const goal = pick(progress,'目标',options(goals));
        const amount = control(progress,'数量',1,'number');
        action(progress,t('增加'),async()=>{
            const n = Number(amount.value), key = goal.value;
            let next;
            if (!Number.isSafeInteger(n) || !n) throw Error(t('请先填写内容'));
            await records.metadata(await ensureDay(d),data=>{
                next = Number(data[key] ?? 0)+n;
                if (!Number.isSafeInteger(next) || next < 0) throw Error(t('请检查数量'));
                data[key] = next;
            });
            counters.get(key).textContent=String(next);
        });
        const counters = new Map();
        const counts = targets.createDiv({cls:'cs-counts'});
        for (const [key,label] of goals) {
            const stat = counts.createDiv();
            text(stat,t(label));
            counters.set(key,stat.createEl('strong',{text:String(fm[key] ?? 0)}));
        }
        const history = () => days().filter(f=>name(f)<=d);
        const summaries = recent.createDiv();
        async function renderRecent() {
            summaries.empty();
            const latest = history().slice(0,3);
            if (!latest.length) text(summaries,'—');
            for (const entry of latest) {
                const dateKey = name(entry);
                const data = await props(entry);
                const group = summaries.createDiv({cls:'cs-summary'});
                const line = row(group);
                action(line,dateKey,async()=>{selected.value=dateKey;await refresh();});
                text(line,data.highlight || data.focus || '—');
                const details = group.createDiv({cls:'cs-facts'});
                for (const [label,value,unit] of [['睡眠',duration(data),' h'],['体重',data.weight,' kg'],['新学',data.new_words,''],['复习',data.review_words,'']]) {
                    if (!Number(value)) continue;
                    const stat = details.createDiv();
                    text(stat,t(label));
                    stat.createEl('strong',{text:String(value)+unit});
                }
            }
        }
        const form = row(tasks);
        const todo = control(form,'新任务');
        action(form,t('添加任务'),async()=>{
            const item = clean(required(todo.value));
            const day = at(await ensureDay(d));
            await app.vault.process(day,src=>src.trimEnd()+'\n\n- [ ] '+item+'\n');
            todo.value='';
            await renderTasks();
        });
        const items = tasks.createDiv();
        async function renderTasks() {
            items.empty();
            for (const day of history()) {
                const lines = (await app.vault.read(day)).split(/\r?\n/);
                let fence = false;
                lines.forEach((line,i)=>{
                    if (/^\s*~~~|^\s*\x60{3}/.test(line)) fence=!fence;
                    const match = !fence && /^- \[([ xX])\] (.+)$/.exec(line);
                    if (!match || (name(day)!==d && match[1]!==' ')) return;
                    const item = row(items);
                    action(item, name(day),()=>open(day));
                    text(item,match[2]);
                    action(item,match[1]===' '?t('完成'):t('撤回'),async()=>{
                        await app.vault.process(day,src=>{
                            const current = src.split(/\r?\n/);
                            if (current[i]!==line) throw dirty();
                            current[i] = line.replace(/^- \[.\]/,match[1]===' '?'- [x]':'- [ ]');
                            return current.join(src.includes('\r\n')?'\r\n':'\n');
                        });
                        await renderTasks();
                    });
                });
            }
        }
        await Promise.all([renderTasks(),renderRecent()]);
    }

    let mode = 'week', metric = 'life';
    const stats = [['life','生活'],['sleep','睡眠'],['new_words','新学'],['review_words','复习'],['pages','阅读页数'],
        ['episodes','剧集'],['lessons','课程'],['exercise','运动'],['weight','体重'],['places','地点'],['routine','日常习惯'],['study','学习'],...types.map(([kind,label])=>['work_'+kind,label]),...goals];
    function duration(fm) {
        const minutes = time => /^\d\d:\d\d$/.test(time) ? Number(time.slice(0,2))*60+Number(time.slice(3)) : NaN;
        const hours = (minutes(fm.wake)-minutes(fm.bed)+1440)%1440/60;
        return hours ? Number(hours.toFixed(2)) : 0;
    }
    // Count new episodes, not previously watched episodes in a later snapshot.
    async function episodes(key) {
        if (!records.moduleEnabled('series')) return {};
        const data = await records.series(base+'/data/'+key+'.json').load();
        const last = new Map(), counts = {};
        for (const path of Object.keys(data.days).sort()) {
            let count = 0;
            for (const [id,work] of Object.entries(data.days[path])) {
                for (const [season,details] of Object.entries(work.seasons)) {
                    const token = JSON.stringify([id,season]);
                    count += details.watched.filter(n=>!last.get(token)?.has(n)).length;
                    last.set(token,new Set(details.watched));
                }
            }
            counts[path] = count;
        }
        return counts;
    }
    async function review() {
        const switches = row();
        for (const [key,label] of periods) {
            const button = action(switches,t(label),async()=>{mode=key;await refresh();});
            button.setAttribute('aria-pressed',String(key===mode));
        }
        const select = control(switches,'指标',metric,'',options(stats));
        select.addEventListener('change',()=>{metric=select.value;return refresh();});
        const [start,end] = range(mode);
        if (mode !== 'year') action(switches,t('打开复盘'),()=>reviewNote(mode));
        const reading = records.moduleEnabled('reading') ? (await records.reading(base+'/data/reading.json').load()).days : {};
        const series = await episodes('series'), courses = await episodes('courses');
        const results = new Map();
        for (const file of days().filter(f=>name(f)>=start && name(f)<=end)) {
            const fm = await props(file);
            const pages = total(Object.values(reading[file.path] ?? {}).map(entry=>entry.end-entry.start));
            const values = { ...fm, sleep:duration(fm),pages,episodes:series[file.path] ?? 0,lessons:courses[file.path] ?? 0,places:list(fm.places).length };
            values.study = Boolean(fm.study || fm.studied || values.lessons);
            const activities = list(fm.activities).filter(item=>item?.kind);
            for (const [kind] of types) values['work_'+kind] = activities.filter(item=>item.kind===kind).length;
            const active = new Set(activities.map(item=>item.kind));
            if (pages) active.add('book');
            if (values.episodes) active.add('series');
            values.life = active.size + [values.study,fm.exercise,values.places,fm.routine].filter(Boolean).length;
            results.set(name(file),{file,values});
        }
        const values = [...results.values()].map(r=>Number(r.values[metric])).filter(Number.isFinite);
        const average = ['weight','sleep'].includes(metric);
        const positive = values.filter(n=>n>0);
        const amount = average ? (total(positive)/(positive.length||1)).toFixed(2) : total(values);
        text(body,start+' → '+end+' · '+t('记录天数')+' '+results.size+' · '+t(average?'平均':'合计')+' '+amount);
        const grid = body.createDiv({cls:'cs-grid cs-'+mode});
        const max = Math.max(1,...positive);
        for (let day=start;day<=end;day=shift(day,1)) {
            const iso=day, entry=results.get(day);
            const n = entry ? Number(entry.values[metric]) || 0 : 0;
            const label = day+' · '+(entry?n:'—');
            const cell = action(grid,mode==='year'?'':day.slice(-2),async()=>{
                selected.value=iso;
                if (entry) await open(entry.file);
                else { section='diary'; await refresh(); }
            });
            if (day===start && mode==='month') cell.style.gridColumnStart=String((new Date(day).getUTCDay()+6)%7+1);
            cell.setAttribute('aria-label',label);
            cell.setAttribute('title',label);
            cell.setAttribute('data-level',String(!entry?0:1+Math.ceil(4*n/max)));
        }
        for (const [day,{file,values:v}] of results) {
            const line=row();
            action(line,day,()=>open(file));
            const labels = stats.filter(([key])=>key!=='life' && Number(v[key])>0).map(([key,label])=>t(label)+' '+Number(v[key]));
            text(line,[v.highlight,...labels,...list(v.activities).map(a=>a.title)].filter(Boolean).join(' · '));
        }
    }
    const directories = ['reading','works','knowledge'];
    const notes = () => directories.flatMap(files);
    async function createNote(dir,title,properties) {
        const path = base+'/'+dir+'/'+records.safeName(required(title))+'.md';
        if (at(path)) throw Error(t('同名笔记已存在'));
        await folder(base+'/'+dir);
        const yaml = Object.entries({title,...properties}).map(([key,value])=>key+': '+JSON.stringify(value)).join('\n');
        return app.vault.create(path,'---\n'+yaml+'\n---\n### Notes\n\n### Quotes\n');
    }
    const wiki = file => '[['+file.path.replace(/\.md$/,'')+']]';
    async function works() {
        const add=row();
        const kind=pick(add,'类型',options(types)), title=control(add,'标题');
        action(add,t('新建作品'),async()=>{
            await createNote(kind.value==='book'?'reading':'works',required(title.value),{kind:kind.value,state:'wishlist'});
            await refresh();
        });
        // Allow capture into the sample by pointing the plugin at either of these logs.
        for (const [key,log] of [['podcast','Podcasts'],['video','Videos']]) {
            const file = at(base+'/'+log+'.md');
            if (!file) continue;
            const source=await app.vault.read(file);
            for (const match of source.matchAll(/(?<!!)\[((?:\\.|[^\]])+)\]\(<https:\/\/[^>]+>\).*? \^([a-zA-Z0-9_-]+)\s*$/gm)) {
                const line=row();
                text(line,match[1]);
                action(line,t('创建摘抄笔记'),async()=>{
                    await createNote('works',match[1],{kind:key,source:'[['+base+'/'+log+'#^'+match[2]+']]',state:'wishlist'});
                    await refresh();
                });
            }
        }
        const catalogFiles = ['Douban','fr/Douban','ja/Douban','de/Douban','zh-CN/豆瓣收藏'];
        const catalog = new Map();
        for (const key of catalogFiles) {
            const file = at(base+'/'+key+'.md');
            if (!file) continue;
            for (const line of (await app.vault.read(file)).split(/\r?\n/)) {
                const entry = /(?<!!)\[((?:\\.|[^\]])+)\]\(<https:\/\/[^>]+>\).*? \^((?:douban|item-\w+)-(\d+))\s*$/.exec(line);
                if (!entry) continue;
                const kind = /douban-type: (\w+)/.exec(line)?.[1] || /^item-(\w+)-/.exec(entry[2])?.[1] || 'book';
                const id = entry[3], title = entry[1], block = entry[2];
                catalog.set(kind+'-'+id,{title,id,kind:kind==='teleplay'?'series':kind,source:'[['+base+'/'+key+'#^'+block+']]'});
            }
        }
        if (catalog.size) {
            const group=row();
            const selected=pick(group,'豆瓣收藏',[...catalog].map(([id,entry])=>[id,entry.title+' · '+id]));
            action(group,t('创建摘抄笔记'),async()=>{
                const {title,kind,id,source}=catalog.get(selected.value);
                for (const file of files(kind==='book'?'reading':'works')) {
                    const fm=await props(file);
                    if ((fm.kind || 'book')===kind && String(fm.douban_id)===id) return open(file);
                }
                await createNote(kind==='book'?'reading':'works',title,{kind,source,douban_id:id,state:'wishlist'});
                await refresh();
            });
        }
        const entries = [...files('reading'),...files('works')];
        if (!entries.length) return;
        const choices = entries.map(f=>[f.path,name(f)]);
        const choose=pick(row(),'作品',choices);
        const panel=body.createDiv();
        const show = async()=>{
            panel.empty();
            const file=entries.find(f=>f.path===choose.value);
            const fm=await props(file);
            const line=row(panel);
            action(line,t('打开笔记'),()=>open(file));
            const states=['wishlist','in-progress','completed'];
            const labels=['想看','进行中','完成'];
            const state=states.includes(fm.state)?fm.state:'wishlist';
            const next=states[(states.indexOf(state)+1)%states.length];
            action(line,t(labels[states.indexOf(state)])+' → '+t(labels[states.indexOf(next)]),async()=>{
                await records.metadata(file.path,latest=>{
                    if (latest.state!==fm.state) throw dirty();
                    latest.state=next;
                });
                await show();
            });
            const d=date();
            const day=at(diaryPath(d));
            const has=day && list((await props(day)).activities).some(a=>a.note===wiki(file));
            action(line,t(has?'取消当天记录':'记录到日记'),async()=>{
                await records.metadata(await ensureDay(d),latest=>{
                    const entries=list(latest.activities).filter(a=>a.note!==wiki(file));
                    if (!has) entries.push({kind:fm.kind??'book',title:name(file),note:wiki(file)});
                    latest.activities=entries;
                });
                await show();
            });
            text(line,[fm.author,fm.translator].filter(Boolean).join(' · '));
            const quote=row(panel), excerpt=control(quote,'摘抄'), page=control(quote,'页码','', 'number');
            action(quote,t('保存摘抄'),async()=>{
                const block='> '+clean(required(excerpt.value))+'\n> —— '+d+(page.value?' · p. '+Number(page.value):'');
                await app.vault.process(file,src=>src.trimEnd()+'\n\n'+(src.includes('### Quotes')?'':'### Quotes\n\n')+block+'\n');
                excerpt.value='';
                status.textContent=t('摘抄已保存');
            });
            const others=choices.filter(([path])=>path!==file.path);
            if (others.length) {
                const links=row(panel), target=pick(links,'关联作品',others);
                action(links,t('添加关联'),async()=>{
                    const to=entries.find(f=>f.path===target.value);
                    await records.metadata(file.path,latest=>{latest.related=[...new Set([...list(latest.related),wiki(to)])];});
                    await show();
                });
                for (const other of entries) {
                    if (other===file) continue;
                    const data=await props(other);
                    const outgoing=list(fm.related).includes(wiki(other));
                    if (outgoing || list(data.related).includes(wiki(file))) {
                        const link=action(row(panel),(outgoing?'→ ':'← ')+name(other),()=>open(other));
                        if (data.state==='completed') link.setAttribute('data-done','true');
                    }
                }
            }
        };
        choose.addEventListener('change',()=>show().catch(e=>{status.textContent=e.message;}));
        await show();
    }

    async function knowledge() {
        const form=row();
        const area=pick(form,'分类',options(areas)), title=control(form,'标题'), topic=control(form,'主题'), source=control(form,'来源');
        action(form,t('新建笔记'),async()=>{
            const note=await createNote('knowledge',required(title.value),{kind:area.value,topic:topic.value,source:clean(source.value),status:'draft'});
            await open(note);
        });
        const filters=row(), query=control(filters,'标题或标签');
        const category=pick(filters,'分类',[['',t('全部')],...options([...areas,...types])]);
        const filter=pick(filters,'状态',[['',t('全部')],...options(states)]);
        const results=body.createDiv();
        const render=async()=>{
            const search=query.value.trim().toLowerCase();
            const rows=[];
            for (const file of notes()) {
                const fm=await props(file);
                const kind=fm.kind??'book', state=fm.status??'draft';
                if (category.value && kind!==category.value || filter.value && state!==filter.value) continue;
                if (![name(file),fm.title,fm.topic,...list(fm.tags)].join(' ').toLowerCase().includes(search)) continue;
                rows.push({file,fm,state});
            }
            results.empty();
            for (const {file,fm,state} of rows) {
                const line=row(results);
                action(line,name(file),()=>open(file));
                action(line,t('分屏研读'),()=>open(file,true));
                text(line,fm.topic??'');
                const next=control(line,'状态',state,'',options(states));
                action(line,t('更新状态'),async()=>{
                    await records.metadata(file.path,data=>{
                        if (data.status!==fm.status) throw dirty();
                        data.status=next.value;
                    });
                    await render();
                });
            }
        };
        action(filters,t('筛选'),render);
        await render();
    }
    const otherLocaleFiles = () => {
        const list = [];
        for (const [lang, spec] of Object.entries(localeSpec)) {
            if (lang === locale) continue;
            for (const rel of spec.files) {
                const file = at(base + '/' + rel);
                if (file && !Array.isArray(file.children)) list.push(file);
            }
        }
        return list;
    };
    const trash = async item => {
        if (typeof app.fileManager?.trashFile === 'function') await app.fileManager.trashFile(item);
        else if (typeof app.vault.trash === 'function') await app.vault.trash(item, false);
        else if (typeof app.vault.delete === 'function') await app.vault.delete(item);
    };
    const syncTemplateConfig = async targetTemplates => {
        const cfgDir = app.vault.configDir;
        const knownTemplates = new Set(Object.values(localeSpec).map(s => s.templates));
        const isKnown = dir => typeof dir === 'string' && knownTemplates.has(dir.replace(/\/+$/, ''));
        const adapter = app.vault.adapter;
        const patchJson = async (rel, mutate) => {
            if (!cfgDir || !adapter?.exists || !adapter?.read || !adapter?.write) return;
            const full = cfgDir + '/' + rel;
            try {
                if (!(await adapter.exists(full))) return;
                const data = JSON.parse(await adapter.read(full));
                if (!data || typeof data !== 'object' || !mutate(data)) return;
                await adapter.write(full, JSON.stringify(data, null, 2) + '\n');
            } catch { /* ignore absent or unreadable config */ }
        };
        await patchJson('daily-notes.json', data => {
            if (typeof data.template !== 'string') return false;
            const slash = data.template.lastIndexOf('/');
            if (slash < 0 || !isKnown(data.template.slice(0, slash))) return false;
            const next = targetTemplates + data.template.slice(slash);
            if (data.template === next) return false;
            data.template = next;
            return true;
        });
        const dailyOpts = app.internalPlugins?.getPluginById?.('daily-notes')?.instance?.options;
        if (dailyOpts && typeof dailyOpts.template === 'string') {
            const slash = dailyOpts.template.lastIndexOf('/');
            if (slash >= 0 && isKnown(dailyOpts.template.slice(0, slash))) {
                dailyOpts.template = targetTemplates + dailyOpts.template.slice(slash);
            }
        }
        await patchJson('plugins/templater-obsidian/data.json', data => {
            if (!isKnown(data.templates_folder) || data.templates_folder === targetTemplates) return false;
            data.templates_folder = targetTemplates;
            return true;
        });
        const templater = app.plugins?.plugins?.['templater-obsidian'];
        if (templater?.settings && isKnown(templater.settings.templates_folder)) {
            templater.settings.templates_folder = targetTemplates;
        }
    };
    let confirmingCleanup = false;
    function renderLangCleanup() {
        langBar.empty();
        const targets = otherLocaleFiles();
        if (!targets.length || !localeSpec[locale]) return;
        if (!confirmingCleanup) {
            action(langBar, t('仅保留当前语言'), () => {
                confirmingCleanup = true;
                renderLangCleanup();
            });
            return;
        }
        text(langBar, t('将其他语言示例（{0} 个文件）移至回收站？', targets.length));
        action(langBar, t('确认移至回收站'), async () => {
            const existing = otherLocaleFiles();
            let removed = 0;
            for (const file of existing) {
                await trash(file);
                removed++;
            }
            for (const [lang, spec] of Object.entries(localeSpec)) {
                if (lang === locale) continue;
                for (const dirPath of spec.folders) {
                    const dir = at(dirPath);
                    if (dir && Array.isArray(dir.children) && dir.children.length === 0) {
                        await trash(dir);
                    }
                }
            }
            await syncTemplateConfig(localeSpec[locale].templates);
            confirmingCleanup = false;
            renderLangCleanup();
            status.textContent = t('已将其他语言示例（{0} 个文件）移至回收站。', removed);
        });
        action(langBar, t('取消'), () => {
            confirmingCleanup = false;
            renderLangCleanup();
        });
    }
    const screens = {diary,review,works,knowledge};
    let section='diary';
    const tabs=new Map();
    async function refresh() {
        try {
            date();
            body.empty();
            body.setAttribute('data-screen',section);
            for (const [key,btn] of tabs) btn.setAttribute('aria-pressed',String(section===key));
            await screens[section]();
            status.textContent='';
        } catch(error) { status.textContent=error.message; }
    }
    for (const [key,label] of [['diary','日记'],['review','回顾'],['works','作品'],['knowledge','知识库']]) {
        tabs.set(key,action(tabsEl,t(label),async()=>{section=key;await refresh();}));
    }
    for (const [label,getDate] of [['示例日期',()=> '2026-01-06'],['今天',today]]) {
        action(dates,t(label),async()=>{selected.value=getDate();await refresh();});
    }
    selected.addEventListener('change',refresh);
    renderLangCleanup();
    await refresh();
})();
