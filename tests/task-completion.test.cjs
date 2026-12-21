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
    const config = { modules: {tasks: true}, taskLogHeading: '## Notes' };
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
    assert.equal(api.completedTasks('', '- [x] imported').length, 0);
    const changes = api.completedTasks('- [ ] Read\n- [ ] Read', '- [ ] Read\n- [x] Read ✅ 2026-11-16');
    assert.equal(changes.length, 1); assert.equal(changes[0].line, 1);
    assert.equal(api.completedTasks('- [ ] A ^task-one', '- [x] B ^task-one').length, 1);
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
    session.snapshots.set(source.path, before);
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
    session.snapshots.set(source.path, '- [ ] Read ^task-one');
    await session.changed(source, false);
    assert.equal(content.get(daily.path), '## Notes');
    session.snapshot(prior.path, content.get(prior.path));
    fail(daily.path);
    await assert.rejects(session.record(source, { id: 'task-one', text: 'Read' }), /disk full/);
    assert.ok(content.get(prior.path).includes('10:00'));
    fail('');
    await session.record(source, { id: 'task-one', text: 'Read' });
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
    await session.record(source, {id:'done',text:'A'});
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
