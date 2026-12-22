const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { buildSync } = require('esbuild');
const bundle = buildSync({ stdin: { contents: "export * from './src/task-completion'; export * from './src/task-completion-model'; export * from './src/task-daily-note'; export {validateSettings} from './src/settings';", resolveDir: path.resolve(__dirname, '..'), loader: 'ts' }, bundle: true, format: 'cjs', platform: 'browser', external: ['obsidian'], write: false }).outputFiles[0].text;

function fixture() {
    const files = new Map();
    const content = new Map();
    const add = (name, text) => { const file = { path: name, basename: name.split('/').at(-1).replace(/\.md$/, ''), extension: 'md' }; files.set(name, file); content.set(name, text); return file; };
    const config = { modules: {tasks: true}, taskLogHeading: '## Notes', skipTodayTaskLog: false };
    let failWrite = '';
    const clock = () => ({ format: format => format === 'HH:mm' ? '14:30' : format === 'YYYY/MM/YYYY-MM-DD' ? '2026/11/2026-11-16' : '2026-11-16' });
    class Component {
        registerEvent() {}
        addChild(child) { return child; }
        removeChild(child) { child.cleanup(); }
        registerDomEvent(doc, type, handler) {
            doc.listeners.add(handler);
            this.cleanup=()=>doc.listeners.delete(handler);
        }
    }
    const context = { module: { exports: {} }, console, require: () => ({ Component, Notice: class {}, moment: clock, normalizePath: value => value, getLanguage: () => 'en' }) };
    vm.runInNewContext(bundle, context);
    const api = context.module.exports;
    const app = { vault: {
        configDir: '.obsidian',
        adapter: { exists: async () => true, read: async () => JSON.stringify({ folder: 'Journal', format: 'YYYY/MM/YYYY-MM-DD', template: 'Template/Daily' }) },
        getMarkdownFiles: () => [...files.values()], getAbstractFileByPath: name => files.get(name),
        cachedRead: async file => content.get(file.path), read: async file => content.get(file.path),
        process: async (file, fn) => { if (file.path === failWrite) throw new Error('disk full'); content.set(file.path, fn(content.get(file.path))); },
        create: async (name, text) => add(name, text), createFolder: async name => files.set(name, { path: name }),
    } };
    const plugin = { app, children: [], addChild(child) { this.children.push(child); }, removeChild(child) { this.children = this.children.filter(item => item !== child); child.onunload(); } };
    const session = new api.TaskCompletionSession(plugin, () => config);
    return { api, app, plugin, session, files, content, config, add, fail: name => { failWrite = name; } };
}

test('optional task logging defaults off, validates heading and has one removable session', () => {
    const { api, plugin, config } = fixture();
    assert.equal(api.validateSettings({}).modules.tasks, false);
    assert.equal(api.validateSettings({}).skipTodayTaskLog, false);
    assert.equal(api.validateSettings({ skipTodayTaskLog: true }).skipTodayTaskLog, true);
    assert.throws(() => api.validateSettings({ skipTodayTaskLog: 'yes' }), /boolean/);
    assert.throws(() => api.validateSettings({ taskLogHeading: 'text' }), /Markdown/);
    config.modules.tasks = false;
    const feature = new api.TaskCompletionLog(plugin, () => config);
    feature.configure(); assert.equal(plugin.children.length, 0);
    config.modules.tasks = true;
    feature.configure(); feature.configure(); assert.equal(plugin.children.length, 1);
    config.modules.tasks = false;
    feature.configure(); assert.equal(plugin.children.length, 0);
});

test('task transitions exclude YAML, code, imported completions and distinguish duplicate names', () => {
    const { api } = fixture();
    assert.equal(api.parseTasks('---\n- [x] yaml\n---\n```md\n- [x] code\n```\n- [ ] real').length, 1);
    assert.equal(api.completedTasks(api.parseTasks(''), api.parseTasks('- [x] imported')).length, 0);
    const changes = api.completedTasks(api.parseTasks('- [ ] Read\n- [ ] Read'), api.parseTasks('- [ ] Read\n- [x] Read ✅ 2026-11-16'));
    assert.equal(changes.length, 1); assert.equal(changes[0].line, 1);
    assert.equal(api.completedTasks(api.parseTasks('- [ ] A ^task-one'), api.parseTasks('- [x] B ^task-one')).length, 1);
});

test('daily note creation uses the core folder, format and template without opening another leaf', async () => {
    const { api, app, content, add } = fixture();
    add('Template/Daily.md', '{{title}}\n{{date}} {{time}}\n<% templater %>\n## Notes');
    const result = await api.taskDailyNote(app);
    assert.equal(result.file.path, 'Journal/2026/11/2026-11-16.md');
    assert.match(content.get(result.file.path), /2026-11-16\n2026-11-16 14:30\n<% templater %>/);
});

test('completed source receives a stable link and one diary log across repeated completions', async () => {
    const { session, content, add } = fixture();
    const before = '- [ ] Read 📅 2026-11-20';
    const source = add('Projects/Book.md', '- [x] Read 📅 2026-11-20 ✅ 2026-11-16');
    const daily = add('Journal/2026/11/2026-11-16.md', '## Notes\n\nPersonal\n\n## Retake\nQuery');
    session.snapshot(source.path, before);
    await session.changed(source, true);
    assert.match(content.get(source.path), /📅 2026-11-20 ✅ 2026-11-16 \^task-/);
    assert.match(content.get(daily.path), /\[\[Projects\/Book#\^task-[\w-]+\|Book\]\]\) - 14:30/);
    assert.ok(content.get(daily.path).indexOf('☑️') < content.get(daily.path).indexOf('## Retake'));
    const done = content.get(source.path);
    content.set(source.path, done.replace('[x]', '[ ]'));
    await session.changed(source, true);
    content.set(source.path, done);
    await session.changed(source, true);
    assert.equal(content.get(daily.path).split('☑️').length - 1, 1);
});

test('remote sync updates the baseline; a failed diary write preserves the older log', async () => {
    const { session, content, add, fail } = fixture();
    const source = add('Book.md', '- [x] Read ^task-one');
    const prior = add('Journal/2026/11/2026-11-15.md', '☑️Read ([[Book#^task-one|Book]]) - 10:00');
    const daily = add('Journal/2026/11/2026-11-16.md', '## Notes');
    session.snapshot(source.path, '- [ ] Read ^task-one');
    await session.changed(source, false);
    assert.equal(content.get(daily.path), '## Notes');
    session.snapshot(prior.path, content.get(prior.path));
    fail(daily.path);
    await assert.rejects(session.record(source, [{ id: 'task-one', text: 'Read' }]), /disk full/);
    assert.ok(content.get(prior.path).includes('10:00'));
    fail('');
    await session.record(source, [{ id: 'task-one', text: 'Read' }]);
    assert.ok(!content.get(prior.path).includes('☑️'));
    assert.ok(content.get(daily.path).includes('14:30'));
    session.onunload();
    content.set(source.path, '- [ ] Read ^task-one');
    await session.changed(source, true);
    assert.equal(content.get(daily.path).split('☑️').length - 1, 1);
});

test('identical block IDs in different files keep separate logs', async () => {
    const { session, content, add } = fixture();
    const source = add('Projects/A.md', '- [x] A ^done');
    const yesterday = add('Journal/2026/11/2026-11-15.md', '☑️B ([[Projects/B#^done|B]]) - 10:01');
    const today = add('Journal/2026/11/2026-11-16.md', '## Notes\n☑️C ([[Projects/C#^done|C]]) - 10:02');
    session.snapshot(yesterday.path,content.get(yesterday.path));
    session.plugin.app.vault.getMarkdownFiles=()=>{throw Error('unexpected full vault scan');};
    await session.record(source, [{id:'done',text:'A'}]);
    assert.match(content.get(yesterday.path), /Projects\/B/);
    assert.match(content.get(today.path), /Projects\/C/);
    assert.match(content.get(today.path), /Projects\/A/);
});

test('desktop task clicks use each window’s input constructor and release closed documents',async()=>{
    const {app,session,add}=fixture();
    const source=add('A.md','- [ ] A');
    const events=new Map();
    const doc=()=>({listeners:new Set(), defaultView:{HTMLInputElement:class {
        type='checkbox';
        checked=true;
        closest(selector){return selector.startsWith('.task-list-item')?this:null;}
    }}});
    const main=doc(), existing=doc(), later=doc();
    app.workspace={
        rootSplit:{doc:main},getActiveFile:()=>source,
        iterateAllLeaves:fn=>[main,existing,existing].forEach(d=>fn({getContainer:()=>({doc:d})})),
        on:(name,fn)=>events.set(name,fn),
    };
    app.vault.on=()=>{};
    await session.start();
    events.get('window-open')({doc:later});
    for(const target of [main,existing,later]){
        assert.equal(target.listeners.size,1);
        session.editorChanges.clear();
        for(const fn of target.listeners) fn({target:new target.defaultView.HTMLInputElement()});
        assert(session.editorChanges.has(source.path));
    }
    events.get('window-close')({doc:later});
    assert.equal(later.listeners.size,0);
    assert.equal(main.listeners.size,1);
});

test('skipTodayTaskLog skips tasks in today’s daily note while still logging previous daily notes and other files', async () => {
    const { session, content, config, add } = fixture();
    const today = add('Journal/2026/11/2026-11-16.md', '## Notes\n- [x] Same day task ✅ 2026-11-16');
    session.snapshot(today.path, '## Notes\n- [ ] Same day task');

    // Enabled: checking a task in today's daily note neither adds a block ID nor logs a duplicate line.
    config.skipTodayTaskLog = true;
    await session.changed(today, true);
    assert.equal(content.get(today.path), '## Notes\n- [x] Same day task ✅ 2026-11-16');
    await session.record(today, [{ id: '', key: 'same day task', line: 1, state: 'x', text: 'Same day task' }]);
    assert.equal(content.get(today.path), '## Notes\n- [x] Same day task ✅ 2026-11-16');

    // Still logs tasks checked off in yesterday's daily note or other vault notes.
    const yesterday = add('Journal/2026/11/2026-11-15.md', '- [x] Carryover task ✅ 2026-11-16');
    session.snapshot(yesterday.path, '- [ ] Carryover task');
    await session.changed(yesterday, true);
    assert.match(content.get(yesterday.path), /\^task-/);
    assert.match(content.get(today.path), /☑️Carryover task \(\[\[Journal\/2026\/11\/2026-11-15#\^task-[\w-]+\|2026-11-15\]\]\) - 14:30/);

    // Disabled (default): checking a task in today's daily note still logs as before.
    config.skipTodayTaskLog = false;
    const beforeSecond = content.get(today.path) + '\n- [ ] Logged today task';
    session.snapshot(today.path, beforeSecond);
    content.set(today.path, content.get(today.path) + '\n- [x] Logged today task');
    await session.changed(today, true);
    assert.match(content.get(today.path), /- \[x\] Logged today task \^task-/);
    assert.match(content.get(today.path), /☑️Logged today task \(\[\[Journal\/2026\/11\/2026-11-16#\^task-[\w-]+\|2026-11-16\]\]\) - 14:30/);
});

test('cross-file clicks in Tasks queries, embeds and unfocused panes log while dataviewjs remains ignored', async () => {
    const { app, session, content, config, add } = fixture();
    config.skipTodayTaskLog = true;
    const today = add('Journal/2026/11/2026-11-16.md', '## Notes');
    const yesterday = add('Journal/2026/11/2026-11-15.md', '- [ ] Carryover from Retake');
    const embedded = add('Journal/weekly/2026-W47.md', '- [ ] Weekly goal');
    const sidePane = add('Projects/Side.md', '- [ ] Side task');
    const remote = add('Projects/Remote.md', '- [ ] Remote synced task');
    const vaultEvents = new Map();
    const doc = {
        listeners: new Set(),
        defaultView: {
            HTMLInputElement: class {
                constructor(selectors, embedSrc = null) {
                    this.type = 'checkbox';
                    this.checked = true;
                    this.selectors = selectors;
                    this.embedSrc = embedSrc;
                }
                querySelector() { return { textContent: this.label ?? 'Carryover from Retake' }; }
                closest(query) {
                    const tokens = query.split(',').map(s => s.trim());
                    if (!tokens.some(token => this.selectors.includes(token))) return null;
                    if (tokens.includes('.internal-embed') && this.embedSrc) return { getAttribute: name => name === 'src' ? this.embedSrc : null };
                    return this;
                }
            },
        },
    };
    const sideInput = new doc.defaultView.HTMLInputElement(['.task-list-item']);
    app.metadataCache = {
        getFirstLinkpathDest: link => link === 'Journal/weekly/2026-W47' ? embedded : null,
    };
    app.workspace = {
        rootSplit: { doc },
        getActiveFile: () => today,
        iterateAllLeaves: fn => {
            fn({ getContainer: () => ({ doc }), view: { file: today, containerEl: { contains: () => false } } });
            fn({ getContainer: () => ({ doc }), view: { file: sidePane, containerEl: { contains: el => el === sideInput } } });
        },
        on: () => {},
    };
    app.vault.on = (name, fn) => vaultEvents.set(name, fn);
    await session.start();

    const dispatchClick = input => { for (const fn of doc.listeners) fn({ target: input }); };
    const modify = async (file, next) => {
        content.set(file.path, next);
        vaultEvents.get('modify')(file);
        await session.queue;
    };

    // 1. DataviewJS widget checkbox stays ignored.
    dispatchClick(new doc.defaultView.HTMLInputElement(['.task-list-item', '.block-language-dataviewjs']));
    await modify(remote, '- [x] Remote synced task');
    assert.equal(content.get(today.path), '## Notes');

    // 2. Embedded note checkbox targets only the embedded file (not unrelated remote files).
    dispatchClick(new doc.defaultView.HTMLInputElement(['.task-list-item', '.internal-embed'], 'Journal/weekly/2026-W47#This Week'));
    await modify(embedded, '- [x] Weekly goal');
    assert.match(content.get(embedded.path), /\^task-/);
    assert.match(content.get(today.path), /☑️Weekly goal \(\[\[Journal\/weekly\/2026-W47#\^task-[\w-]+\|2026-W47\]\]\)/);

    // 3. Unfocused split pane checkbox targets that pane's file directly.
    dispatchClick(sideInput);
    await modify(sidePane, '- [x] Side task');
    assert.match(content.get(sidePane.path), /\^task-/);
    assert.match(content.get(today.path), /☑️Side task \(\[\[Projects\/Side#\^task-[\w-]+\|Side\]\]\)/);

    // Two identical query labels cannot authorize either note.
    await modify(remote, '- [ ] Same');
    await modify(sidePane, '- [ ] Same');
    session.editorChanges.clear();
    const duplicate = new doc.defaultView.HTMLInputElement(['.task-list-item', '.block-language-dataview']);
    duplicate.label='Same';
    dispatchClick(duplicate);
    await modify(remote, '- [x] Same');
    assert.equal(content.get(remote.path), '- [x] Same');
    assert(!content.get(today.path).includes('☑️Same'));

    // 4. Tasks query block (e.g. Retake) logs the modified source file into today's note.
    dispatchClick(new doc.defaultView.HTMLInputElement(['.task-list-item', '.block-language-tasks', '.plugin-tasks-list-item']));
    await modify(remote, '- [ ] Remote synced task');
    await modify(remote, '- [x] Remote synced task');
    assert.equal(content.get(remote.path), '- [x] Remote synced task');
    assert(!content.get(today.path).includes('Remote synced task'));
    await modify(yesterday, '- [x] Carryover from Retake ✅ 2026-11-16');
    assert.match(content.get(yesterday.path), /\^task-/);
    await modify(yesterday, '- [ ] Another task');
    const dvClick = new doc.defaultView.HTMLInputElement(['.task-list-item', '.block-language-dataview']);
    dvClick.label='Another task';
    dispatchClick(dvClick);
    await modify(yesterday, '- [x] Another task');
    assert.match(content.get(today.path), /☑️Another task/);
    assert.match(content.get(today.path), /☑️Carryover from Retake \(\[\[Journal\/2026\/11\/2026-11-15#\^task-[\w-]+\|2026-11-15\]\]\)/);
});

test('one daily configuration read per batch, and a missing template leaves the source unchanged',async()=>{
    const {app,add,content,session,config}=fixture();
    config.skipTodayTaskLog=true;
    const note=add('A.md','- [x] First\n- [x] Second');
    const before='- [ ] First\n- [ ] Second';
    session.snapshot(note.path,before);
    await assert.rejects(session.changed(note,true),/template/i);
    assert.equal(content.get(note.path),'- [x] First\n- [x] Second');
    const today=add('Journal/2026/11/2026-11-16.md','## Notes');
    const read=app.vault.adapter.read;
    let count=0;
    app.vault.adapter.read=async()=>{count++;return read();};
    session.snapshot(note.path,before);
    await session.changed(note,true);
    assert.equal(count,1);
    assert.equal(content.get(today.path).split('☑️').length,3);
});
