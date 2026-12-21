const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { buildSync } = require('esbuild');
const yaml = require('yaml');

for (const language of ['zh', 'en', 'fr', 'ja', 'de']) test(`media settings and associations work in ${language}`, async () => {
    const bundle = buildSync({ stdin: { contents: `export {default} from './src/main'; export {translate} from './src/i18n';`, resolveDir: path.resolve(__dirname, '..'), loader: 'ts' }, bundle: true,
        external: ['obsidian', '@codemirror/state', '@codemirror/view'], platform: 'browser', format: 'cjs', target: 'es2021', minify: true, write: false }).outputFiles[0].text;
    const all = node => [node, ...node.children.flatMap(all)];
    function element(tag = 'div', options = {}) {
        const node = { tag, children: [], style: {}, value: options.value ?? '', textContent: options.text ?? '', classList: { add() {} }, ...options,
            setAttribute(key, value) { this[key] = value; }, focus() {}, addClass() {}, setText(value) { this.text = value; }, empty() { this.children = []; },
            createEl(tag, options = {}) {
                const child = element(tag, options); this.children.push(child);
                if (this.tag === 'select' && !this.value) this.value = child.value;
                return child;
            }, createSpan(options) { return this.createEl('span', options); },
            createDiv(options) { return this.createEl('div', options); },
            addEventListener(name, fn) { this[name] = fn; },
            querySelector(selector) { return all(this).find(node => selector.startsWith('#') && node.id === selector.slice(1)) ?? null; },
            querySelectorAll() { return all(this).filter(n => ['input', 'select', 'textarea', 'button'].includes(n.tag)); },
            remove() { this.removed = true; },
        };
        return node;
    }
    const editorInfo = Symbol('editorInfo');
    const livePreviewInfo = Symbol('livePreview');
    const commands = [];
    const events = new Map();
    const modals = [];
    const files = new Map([['Podcasts.md', { path: 'Podcasts.md', extension: 'md' }]]);
    const content = new Map([['Podcasts.md', '- [节目 · 单集](<https://www.douban.com/podcast_episode/123>) <!-- media-state: in-progress --> ^douban-123\n- [另一个节目 · 单集](<https://podcasts.apple.com/us/podcast/id12?i=456>) <!-- media-state: in-progress --> ^apple-456'], ['Recommendations/Movies.md', '- [电影](<https://movie.douban.com/subject/100/>) <!-- douban-state: 想看 --> ^douban-100\n- [已完成](<https://movie.douban.com/subject/200/>) <!-- douban-state: 看过 --> ^douban-200\n- [正在看](<https://movie.douban.com/subject/300/>) <!-- douban-state: 在看 --> ^douban-300']]);
    files.set('Recommendations/Movies.md', { path: 'Recommendations/Movies.md', extension: 'md' });
    const stored = new Map();
    const app = { vault: {
        configDir: '.obsidian',
        adapter: { exists: async p => stored.has(p), read: async p => stored.get(p), write: async (p, s) => stored.set(p,s), remove: async p => { stored.delete(p); }, process: async (p, change) => { const value = change(stored.get(p)); stored.set(p, value); return value; }, rename: async (a,b) => { stored.set(b,stored.get(a)); stored.delete(a); } },
        on: () => ({}),
        getMarkdownFiles: () => [...files.values()].filter(file => file.extension === 'md'),
        getAbstractFileByPath: p => files.get(p) ?? null,
        read: async file => content.get(file.path),
        createFolder: async p => { files.set(p, { path: p }); },
        create: async (p, text) => { const file = { path: p, extension: p.split('.').at(-1) }; files.set(p, file); content.set(p, text); return file; },
        process: async (file, fn) => { content.set(file.path, fn(content.get(file.path))); },
    }, workspace: {
        trigger() {},
        getActiveFile: () => null,
        getLeaf: () => ({ openFile: async () => {} }),
        onLayoutReady: fn => fn(),
        on: (name, fn) => { events.set(name, fn); return { name }; },
    } };
    class Plugin {
        constructor() { this.app = app; this.manifest = {id: 'media-capture'}; }
        data = { schemaVersion: 3, settings: { downloadCovers: false } };
        async loadData() { return this.data; }
        async saveData(value) { this.data = value; }
        addRibbonIcon(icon,label,click) { this.ribbon={icon,label,click}; }
        addSettingTab(tab) { this.settingsTab = tab; tab.update(); }
        addCommand(command) { commands.push(command); }
        registerEvent() {}
        register() {}
        addChild() {}
        removeChild() {}
        registerEditorExtension(extension) { this.editorExtension = extension; }
        registerMarkdownPostProcessor(callback) { this.processor = callback; }
    }
    class Modal {
        constructor(app) { this.app = app; this.contentEl = element(); }
        onOpen() {}
        onClose() {}
        open() { modals.push(this); this.onOpen(); }
        close() { this.onClose(); }
    }
    class MarkdownRenderChild {
        constructor(container) { this.containerEl = container; }
        registerDomEvent(node, name, fn) { node[name] = fn; }
    }
    class Setting {
        constructor(container) { this.row = container.createDiv(); this.settingEl = this.row; }
        setName(name) { this.row.name = name; return this; }
        setDesc() { return this; }
        setHeading() { return this; }
        setDisabled(disabled) { this.row.disabled=disabled; return this; }
        addText(callback) { return this.input(callback, 'input'); }
        addTextArea(callback) { return this.input(callback, 'textarea'); }
        input(callback, tag) {
            const node = this.row.createEl(tag);
            const component = { inputEl: node, setPlaceholder: () => component, setValue: value => { node.value = value; return component; }, getValue: () => node.value, setDisabled: value => { node.disabled=value; return component; } };
            callback(component); return this;
        }
        addDropdown(callback) {
            const node = this.row.createEl('select');
            const component = { addOptions: values => { node.options = values; return component; }, setValue: value => { node.value = value; return component; }, onChange: fn => { node.change = fn; return component; } };
            callback(component); return this;
        }
        addToggle(callback) {
            const node=this.row.createEl('input',{type:'checkbox'});
            const component = { setValue: value => {node.value=value;return component;}, setDisabled: value => {node.disabled=value;return component;}, onChange: fn => {node.change=fn;return component;} }; callback(component); return this;
        }
        addButton(callback) { return this.button(callback); }
        addExtraButton(callback) { return this.button(callback); }
        button(callback) {
            const node = this.row.createEl('button');
            const component = { setCta: () => component, setButtonText: text => { node.text = text; return component; }, setIcon: () => component, setTooltip: text => { node.tooltip=text; return component; }, setDisabled: value => {node.disabled=value;return component;}, onClick: fn => { node.click = fn; return component; } };
            callback(component); return this;
        }
    }
    // Exercise the native page tree. Registration indexes definitions but does not render child pages.
    class PluginSettingTab {
        containerEl = element();
        path = [];
        update() {
            this.settingItems = this.getSettingDefinitions();
            this.containerEl.empty();
            const draw = (items, depth = 0) => {
                for (const def of items) {
                    if (def.type === 'group') {
                        if (depth === this.path.length) for (const button of def.extraButtons ?? []) new Setting(this.containerEl).addExtraButton(button);
                        draw(def.items,depth);
                    } else if (def.type === 'page') {
                        if (depth === this.path.length) this.containerEl.createEl('button',{text:def.name,click:()=>this.open(...this.path,def.name)});
                        else if (this.path[depth] === def.name) draw(def.items,depth+1);
                    } else if (depth === this.path.length) {
                        const row=new Setting(this.containerEl).setName(def.name).setDesc(def.desc);
                        def.render?.(row);
                    }
                }
            };
            draw(this.settingItems);
        }
        open(...path) {
            this.path=path;
            this.update();
            assert(this.containerEl.children.length,'missing settings page '+path.join(' / '));
        }
        find(term) {
            const results=[];
            function walk(items,path) {
                for(const def of items){
                    if(def.type==='page') walk(def.items,[...path,def.name]);
                    else if(def.type==='group') walk(def.items,path);
                    else if(def.searchable!==false && [def.name,...(def.aliases??[])].includes(term)) results.push({path,name:def.name});
                }
            }
            walk(this.settingItems,[]);
            return results;
        }
    }
    const sandbox = { crypto:require('node:crypto').webcrypto, TextEncoder, TextDecoder, atob, btoa, module: { exports: {} }, URL, URLSearchParams, Uint8Array, Date, console, createEl: element,
        require: name => {
            if (name === '@codemirror/view') return {
                WidgetType: class {}, ViewPlugin: { fromClass: cls => ({ cls }) },
                Decoration: { none: [], set: ranges => ranges, replace: () => ({ range: (from, to) => ({ from, to, hidden: true }) }), widget: spec => ({ range: from => ({ from, widget: spec.widget }) }) },
            };
            if (name === '@codemirror/state') return {};
            assert.equal(name, 'obsidian');
            return { Component: class {}, getLanguage: () => language, editorInfoField: editorInfo, editorLivePreviewField: livePreviewInfo, Plugin, Modal,
                FuzzySuggestModal: class extends Modal { setPlaceholder() {} onOpen() {} }, MarkdownRenderChild, Notice: class {},
                PluginSettingTab,
                parseYaml: yaml.parse, stringifyYaml: yaml.stringify,
                Setting, normalizePath: p => p, requestUrl: async () => { throw new Error('Unexpected request'); } };
        } };
    vm.runInNewContext(bundle, sandbox);
    const label = key => sandbox.module.exports.translate(language, key);
    const secrets=new Map();
    app.secretStorage={getSecret:key=>secrets.get(key)??null,setSecret:(key,value)=>secrets.set(key,value)};
    const plugin = new sandbox.module.exports.default();
    assert.equal(plugin.getCredential, undefined);
    await plugin.onload();
    await plugin.service.setCredential('tmdbToken','test-secret');
    assert.equal(plugin.fetchStudyProgress, undefined);
    assert.equal(plugin.searchPlaces, undefined);
    assert.equal(plugin.searchTv, undefined);
    const settings=plugin.settingsTab;
    const openPage=(...names)=>settings.open(...names.map(label));
    const search=key=>settings.find(label(key));
    assert.equal(settings.settingItems[0].items.filter(item=>item.type==='page').length,1);
    for (const key of ['常用预设','播客清单','视频清单','媒体采集','任务完成记录','写入日记属性','启动时补全封面']) {
        assert.deepEqual(search(key)[0].path,[],key);
    }
    const podcastInput=all(settings.containerEl).find(node=>node.name===label('播客清单')).children.find(node=>node.tag==='input');
    for (const path of ['Logs/Audio.md','Podcasts.md']) {
        podcastInput.value=path; podcastInput.change(); await plugin.service.dataQueue;
        assert.equal(plugin.service.config.catalogPath,path);
    }
    assert.deepEqual(search('封面目录')[0].path,[]);
    assert.deepEqual(search('补全封面')[0].path,[]);
    assert.deepEqual(search('启用加密同步')[0].path,[label('服务连接')]);
    assert.equal(search('任务记录标题').length,0);
    settings.open(...search('封面目录')[0].path);
    const folderRow=()=>all(settings.containerEl).find(node=>node.name===label('封面目录'));
    const coverToggle=()=>all(settings.containerEl).find(node=>node.name===label('保存本地封面')).children.find(node=>node.type==='checkbox');
    assert.equal(folderRow().disabled,true);
    await coverToggle().change(true);
    assert.equal(folderRow().disabled,false);
    await coverToggle().change(false);
    settings.open();
    assert.equal(search('TMDB')[0].name,label('剧集记录'));
    assert(!JSON.stringify(settings.getSettingDefinitions()).includes('test-secret'));
    assert(!all(plugin.settingsTab.containerEl).some(node=>node.name===label('记录会保存在哪里')));
    assert(!all(plugin.settingsTab.containerEl).some(node=>node.text===label('怎么使用')));
    const helpButton=all(plugin.settingsTab.containerEl).find(node=>node.tooltip===label('打开使用指南'));
    helpButton.click();assert(all(modals.at(-1).contentEl).some(node=>node.text===label('各功能用法')));modals.pop().close();
    const beforeGuideFiles=files.size;
    commands.find(command=>command.id==='getting-started').callback();
    const guide=modals.pop();
    assert(all(guide.contentEl).some(node=>node.text===label('打开 sample 示例文件夹')));
    guide.close();
    plugin.ribbon.click();const firstCapture=modals.pop();
    assert(all(firstCapture.contentEl).some(node=>node.text===label('保存并打开')));
    assert(all(firstCapture.contentEl).some(node=>node.text===label('支持哪些链接？')));
    firstCapture.close();assert.equal(files.size,beforeGuideFiles,'opening guide or capture creates no notes');
    const countBeforeGuide=files.size;
    commands.find(command=>command.id==='getting-started').callback();
    assert(all(modals.at(-1).contentEl).some(node=>node.text===label('开始使用 Capture')));
    modals.pop().close();
    plugin.ribbon.click();
    assert(all(modals.at(-1).contentEl).some(node=>node.text===label('保存并打开')));
    modals.pop().close();
    assert.equal(files.size,countBeforeGuide,'opening guidance or capture does not create files');
    openPage('服务连接');
    assert.equal(all(plugin.settingsTab.containerEl).filter(node=>node.type==='password').length,0);
    openPage();
    const moduleToggle = name => all(plugin.settingsTab.containerEl).find(node => node.name === label(name)).children.find(node=>node.type==='checkbox');
    await moduleToggle('豆瓣同步').change(true);
    openPage('服务连接');
    assert.equal(all(plugin.settingsTab.containerEl).filter(node => node.type === 'password').length, 0, 'Douban uses QR login rather than a cookie text box');
    const qrButton = all(plugin.settingsTab.containerEl).find(node => node.text === label('扫码登录'));
    assert(qrButton, 'Douban row provides QR sign-in button');
    qrButton.click();
    const qrModal = modals.pop();
    assert(all(qrModal.contentEl).some(node => node.text === label('豆瓣扫码登录')));
    qrModal.close();
    await plugin.service.setCredential('doubanCookie', 'dbcl2="42:sample"');
    settings.update();
    assert.equal(all(plugin.settingsTab.containerEl).filter(node => node.type === 'password').length, 0);
    assert(all(plugin.settingsTab.containerEl).some(node => node.text === label('重新登录')));
    assert(all(plugin.settingsTab.containerEl).some(node => node.text === label('校验登录状态')));
    assert(!all(plugin.settingsTab.containerEl).some(node => String(node.text ?? '').includes('42:sample')));
    const signOutButton = all(plugin.settingsTab.containerEl).find(node => node.text === label('退出登录'));
    assert(signOutButton);
    await signOutButton.click();
    assert.equal(plugin.service.getCredential('doubanCookie'), '');
    assert(all(plugin.settingsTab.containerEl).some(node => node.text === label('扫码登录')));
    openPage(); await moduleToggle('豆瓣同步').change(false);
    await moduleToggle('剧集记录').change(true);
    const savedRead=app.secretStorage.getSecret;
    app.secretStorage.getSecret=()=>{throw Error('indexing must not access local secrets');};
    assert(!JSON.stringify(settings.getSettingDefinitions()).includes('test-secret'));
    app.secretStorage.getSecret=savedRead;
    assert.equal(search('TMDB').length,1);
    assert.deepEqual(search('TMDB')[0].path,[label('服务连接')]);
    openPage('服务连接');
    const credentialInputs = all(plugin.settingsTab.containerEl).filter(node=>node.type==='password');
    assert.equal(credentialInputs.length,2);
    assert.equal(credentialInputs[0].autocomplete,'off');
    const tmdb = credentialInputs[0];
    tmdb.value='tv-token';tmdb.change();await new Promise(resolve=>setImmediate(resolve));
    assert.equal(plugin.service.getCredential('tmdbToken'),'tv-token');
    const yt = credentialInputs[1];
    yt.value='yt-key';yt.change();await new Promise(resolve=>setImmediate(resolve));
    assert.equal(plugin.service.getCredential('youtubeApiKey'),'yt-key');
    openPage();
    await moduleToggle('剧集记录').change(false);
    openPage('服务连接');
    assert.equal(all(plugin.settingsTab.containerEl).filter(node=>node.type==='password').length,0);
    assert.equal(plugin.service.getCredential('tmdbToken'),'tv-token');
    openPage();
    assert(!all(plugin.settingsTab.containerEl).some(node=>node.name===label('任务记录标题')));
    await moduleToggle('任务完成记录').change(true);
    assert.equal(search('任务记录标题').length,1);
    assert(all(plugin.settingsTab.containerEl).some(node=>node.name===label('任务记录标题')));
    await moduleToggle('任务完成记录').change(false);
    assert.equal(search('任务记录标题').length,0);
    assert.deepEqual(search('凭证同步')[0].path,[label('服务连接')]);
    openPage();
    assert(all(plugin.settingsTab.containerEl).some(node=>node.text===label('补全封面')&&node.disabled));
    openPage();
    await moduleToggle('地点记录').change(true);
    await moduleToggle('日记信息').change(true);
    const weather = all(plugin.settingsTab.containerEl).find(node=>node.name===label('天气')).children.find(node=>node.tag==='select');
    await weather.change('amap');
    openPage('服务连接');
    assert.equal(all(plugin.settingsTab.containerEl).filter(node=>node.type==='password').length,1,'shared Amap credential appears once');
    openPage();await moduleToggle('地点记录').change(false);
    openPage('服务连接');assert.equal(all(plugin.settingsTab.containerEl).filter(node=>node.type==='password').length,1);
    openPage();await moduleToggle('日记信息').change(false);
    await moduleToggle('媒体采集').change(false);
    assert.equal(search('封面目录').length,0);
    assert.equal(search('补全封面').length,0);
    openPage();assert(!all(plugin.settingsTab.containerEl).some(node=>node.text===label('补全封面')));
    assert.equal(commands.find(command=>command.id==='capture-media').checkCallback(true),false);
    openPage();await moduleToggle('媒体采集').change(true);
    assert.equal(commands.find(command=>command.id==='capture-media').checkCallback(true),true);
    assert.equal(commands.length, 7);
    assert.equal(plugin.supportsRecommendations, true);
    events.get('media-capture:recommend')({ path: 'Podcasts.md', blockId: 'douban-123' });
    await new Promise(resolve => setImmediate(resolve));
    const modal = modals[0];
    assert.equal(modal.source.blockId, 'douban-123');
    assert.equal(all(modal.contentEl).filter(node => node.tag === 'select').length, 1);
    assert.equal(all(modal.contentEl).filter(node => node.type === 'search').length, 0);
    assert(!('sourceInput' in modal));
    assert.equal(modal.workInput.children.filter(node => node.value !== '').length, 1);
    modal.workInput.value = '0';
    modal.reasonInput.value = '这期节目推荐';
    await modal.save();
    const saved = content.get('Recommendations/Movies.md');
    assert(saved.includes('[[Podcasts#^douban-123|节目 · 单集]]'));
    assert(saved.includes('这期节目推荐'));
    assert(saved.includes('douban-state: 想看'));
    assert(content.get('Podcasts.md').includes('[[Recommendations/Movies#^douban-100|电影]]'));
    assert(content.get('Podcasts.md').includes('这期节目推荐'));
    // Reading-mode rows receive an inline action which is removed on unload.
    const row = element('li');
    row.querySelector = () => null;
    const anchor = { href: 'https://podcasts.apple.com/us/podcast/id12?i=456', closest: () => row };
    const container = element(); container.querySelectorAll = () => [anchor];
    let component;
    plugin.processor(container, { sourcePath: 'Podcasts.md', addChild: child => { component = child; child.onload(); } });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(row.children[0].text, label('添加关联'));
    row.children[0].click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(modals[1].source.blockId, 'apple-456');
    modals[1].workInput.value = '0';
    await modals[1].save();
    assert(content.get('Recommendations/Movies.md').includes('[[Podcasts#^apple-456|另一个节目 · 单集]]'));
    let unexpectedChild = false;
    plugin.processor(container, { sourcePath: 'Recommendations/Movies.md', addChild: () => { unexpectedChild = true; } });
    assert.equal(unexpectedChild, false);
    assert.equal(files.size, 2);
    component.onunload();
    assert.equal(row.children[0].removed, true);
    // The same row action is present in CodeMirror without requiring Live Preview.
    const text = content.get('Podcasts.md');
    const view = { dom: { ownerDocument: { createElement: element } }, visibleRanges: [{ from: 0, to: text.length }], state: {
        field: field => field === editorInfo ? { file: { path: 'Podcasts.md' } } : true,
        doc: { lineAt(position) {
            const from = text.lastIndexOf('\n', position - 1) + 1;
            const end = text.indexOf('\n', position); const to = end < 0 ? text.length : end;
            return { from, to, text: text.slice(from, to) };
        } },
    } };
    const editor = new plugin.editorExtension.cls(view);
    assert.equal(editor.decorations.filter(range => range.widget).length, 4);
    assert(editor.decorations.filter(range => range.hidden).length >= 3);
    const widget = editor.decorations.find(range => range.widget).widget;
    const editorButton = widget.toDOM(view);
    assert.equal(editorButton.textContent, label('添加关联'));
    editorButton.onclick({ preventDefault() {} });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(modals.at(-1).source.blockId, 'douban-123');
    widget.destroy(editorButton);
    assert.equal(editorButton.onclick, null);
    view.state.field = field => field === editorInfo ? { file: { path: 'Podcasts.md' } } : false;
    editor.update({ view });
    assert.equal(editor.decorations.filter(range => range.hidden).length, 0);
    assert.equal(editor.decorations.filter(range => range.widget).length, 4);
    const bookText = '- [书名](<https://book.douban.com/subject/36728477/>) <!-- douban-state: 在读 --> <!-- douban-type: book --> ^douban-36728477';
    view.visibleRanges = [{ from: 0, to: bookText.length }];
    view.state.doc = { lineAt: () => ({ from: 0, to: bookText.length, text: bookText }) };
    view.state.field = field => field === editorInfo ? { file: { path: 'Recommendations/Books.md' } } : true;
    editor.update({ view });
    assert.equal(editor.decorations.length, 0, '作品清单的显示不由播客插件接管');
    assert.equal(view.state.doc.lineAt(0).text, bookText);
    view.state.field = field => field === editorInfo ? { file: { path: 'Recommendations/Books.md' } } : false;
    editor.update({ view });
    assert.equal(editor.decorations.length, 0);
    view.state.field = () => ({ file: { path: 'Other.md' } });
    editor.update({ view });
    assert.equal(editor.decorations.length, 0);
    commands.find(command => command.id === 'create-media-note').callback();
    assert.equal(modals.at(-1).outputInput.value, 'note');
    assert.equal(modals.at(-1).urlInput.value, '');
    assert.equal(row.children[1].text, label('写笔记'));
    // A row opens a prefilled note dialog without choosing the episode again.
    await row.children[1].click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(modals.at(-1).urlInput.value, 'https://podcasts.apple.com/us/podcast/id12?i=456');
    assert.equal(modals.at(-1).showInput.value, '另一个节目');
    assert.equal(modals.at(-1).outputInput.value, 'note');
    const noteDialog = modals.at(-1);
    await noteDialog.save();
    assert(files.has('Media/另一个节目/单集.md'));
    settings.update();
    openPage();
    const ruleRows = () => all(settings.containerEl).filter(node =>
        node.children?.some(child => child.text === label('编辑') || child.text === label('收起')) &&
        node.children.some(child => child.type === 'checkbox'));
    const edit = i => ruleRows()[i].children.find(child => child.tag === 'button').click();
    assert.equal(ruleRows().length,3);
    assert.equal(search('文件路径模板').length,3);
    assert.equal(search('自动清理版本后缀').length,0);
    await moduleToggle('阅读记录').change(true);
    await moduleToggle('豆瓣同步').change(true);
    assert.equal(search('自动清理版本后缀').length,1);
    assert.equal(search('自动补全作者与译者').length,1);
    await moduleToggle('阅读记录').change(false);
    assert.equal(search('自动补全作者与译者').length,1);
    await moduleToggle('豆瓣同步').change(false);
    edit(1);
    assert.equal(all(settings.containerEl).filter(node => node.name === label('文件路径模板')).length,1);
    const noteSettings=settings.containerEl;
    const nameInput = all(noteSettings).find(node => node.name === label('名称')).children.find(node => node.tag === 'input');
    const folderInput = all(noteSettings).find(node => node.name === label('目录')).children.find(node => node.tag === 'input');
    nameInput.value = 'Episode notes'; nameInput.change();
    folderInput.value = 'Episodes'; folderInput.change();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(plugin.service.config.writeRules.find(rule => rule.id === 'notes').name, 'Episode notes');
    assert.equal(plugin.service.config.writeRules.find(rule => rule.id === 'notes').folder, 'Episodes');
    const templateSetting = all(noteSettings).find(node => node.name === label('Markdown 模板文件'));
    templateSetting.children.find(node => node.text === label('选择')).click();
    const picker = modals.at(-1);
    assert(picker.getItems().some(file => file.path === 'Media/另一个节目/单集.md'));
    picker.onChooseItem(files.get('Media/另一个节目/单集.md'));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(plugin.service.config.writeRules.find(rule => rule.id === 'notes').templateFile, 'Media/另一个节目/单集.md');
    await plugin.service.saveSettings({ ...plugin.service.config, writeRules: plugin.service.config.writeRules.map(rule => rule.id === 'notes' ? { ...rule, templateFile: '', template: 'Changed {{title}}' } : rule) });
    commands.find(command => command.id === 'apply-note-template').callback();
    await new Promise(resolve => setImmediate(resolve));
    const refresh = modals.at(-1);
    assert.equal(refresh.selected.size, 0, 'template replacement requires explicit selection');
    assert(refresh.entries.find(entry => entry.path === "Podcasts.md").error.includes(label("Missing captured metadata for {0}. Old notes are not reconstructed from body text or log headings.").split("{0}")[0]));
    const checkboxes = all(refresh.contentEl).filter(node => node.type === 'checkbox');
    for (const checkbox of checkboxes) { checkbox.checked = false; checkbox.change(); }
    assert.equal(refresh.applyButton.disabled, true);
    const entryRow = refresh.list.children.find(node => all(node).some(child => child.text === 'Media/另一个节目/单集.md'));
    const checkbox = all(entryRow).find(node => node.type === 'checkbox');
    checkbox.checked = true; checkbox.change();
    assert.equal(refresh.applyButton.disabled, false);
    const originalNote = content.get('Media/另一个节目/单集.md');
    await refresh.apply();
    assert(content.get('Media/另一个节目/单集.md').includes('Changed 单集'));
    assert(all(refresh.contentEl).some(node => node.tag === 'textarea' && node.value.includes(label('已更新'))));
    all(refresh.contentEl).find(node => node.tag === 'button' && node.text === label('查看备份')).click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(all(modals.at(-1).contentEl).find(node => node.tag === 'textarea').value, originalNote);
    await plugin.service.saveSettings({ ...plugin.service.config, writeRules: plugin.service.config.writeRules.map(rule => ({ ...rule, enabled: rule.id === 'show' })) });
    const grouped = await plugin.service.capture({ url: 'https://podcasts.apple.com/us/podcast/id12?i=456', title: '另一个节目 · 单集', id: '456', state: "completed", date: '2026-11-03' });
    const groupText = content.get(grouped.notePath);
    view.visibleRanges = [{ from: 0, to: groupText.length }];
    view.state.field = field => field === editorInfo ? { file: { path: grouped.notePath } } : true;
    view.state.doc = { lineAt(position) {
        const from = groupText.lastIndexOf('\n', position - 1) + 1;
        const end = groupText.indexOf('\n', position); const to = end < 0 ? groupText.length : end;
        return { from, to, text: groupText.slice(from, to) };
    } };
    editor.update({ view });
    assert.equal(editor.decorations.filter(range => range.widget).length, 0);
    assert.equal(editor.decorations.filter(range => range.hidden).length, 3, 'show files hide their own management markers in Live Preview');
    const config = plugin.service.config;
    await plugin.service.saveSettings({
        ...config,
        modules: { ...config.modules, series: true, study: true, places: true, daily: true },
        dailySources: { ...config.dailySources, location: 'tencent', greeting: 'deepseek', poetry: 'jinrishici' },
    });
    openPage('服务连接');
    const manualServices = [
        ['TMDB', 'tmdbToken'], ['YouTube', 'youtubeApiKey'], ['墨墨背单词', 'maimemoToken'],
        ['高德地图', 'amapKey'], ['腾讯地图', 'tencentMapKey'], ['DeepSeek', 'deepseekKey'], ['今日诗词', 'jinrishiciToken'],
    ];
    for (const [name, key] of manualServices) {
        const row = all(plugin.settingsTab.containerEl).find(node => node.name === label(name));
        assert(row, key);
        const input = row.children.find(node => node.tag === 'input');
        assert.equal(input.type, 'password', key);
        const toggle = row.children.find(node => node.tooltip === label('显示凭证'));
        toggle.click();
        assert.equal(input.type, 'text', key);
        toggle.click();
        assert.equal(input.type, 'password', key);
        input.value = 'test-' + key;
        input.change();
    }
    await new Promise(resolve => setImmediate(resolve));
    for (const [, key] of manualServices) assert.equal(plugin.service.getCredential(key), 'test-' + key);
    assert.equal(plugin.service.getCredential('tmdbToken'),'test-tmdbToken');
    assert(!JSON.stringify(plugin.data).includes('test-tmdbToken'));
    all(plugin.settingsTab.containerEl).find(node=>node.text===label('启用加密同步')).click();
    const setup=modals.at(-1).contentEl;
    const fields=all(setup).filter(node=>node.type==='password');
    assert.equal(fields.length,2);
    for(const field of fields) field.value='test-only passphrase';
    await all(setup).find(node=>node.tag==='button' && node.text===label('启用加密同步')).click();
    assert(plugin.data.settings.credentialSync);
    assert.equal(plugin.service.getCredential('tmdbToken'),'test-tmdbToken');
    assert(!JSON.stringify(plugin.data).includes('test-'));
    const savedGetter=app.secretStorage.getSecret;
    app.secretStorage.getSecret=()=>{throw Error('search must not read credentials');};
    const index=JSON.stringify(settings.getSettingDefinitions());
    assert(!index.includes('test-tmdbToken') && !index.includes(plugin.data.settings.credentialSync.ciphertext));
    app.secretStorage.getSecret=savedGetter;
    const previous=JSON.stringify(plugin.data);
    await plugin.service.setCredential('tmdbToken','updated');
    plugin.data=JSON.parse(previous);
    await plugin.onExternalSettingsChange();
    assert.equal(plugin.service.getCredential('tmdbToken'),'test-tmdbToken');
    assert(all(plugin.settingsTab.containerEl).some(node=>node.value==='test-tmdbToken'));
    openPage();
    edit(0);
    assert(!all(settings.containerEl).some(node=>node.name===label('写入方式')));
    openPage();
    const extra={...plugin.service.config.writeRules[1],id:'extra',folder:'Custom',enabled:true};
    await plugin.service.updateSettings(current=>({writeRules:[...current.writeRules,extra]}));
    settings.update();
    edit(0);
    assert.equal(ruleRows().length,4);
    assert.equal(search('文件路径模板').length,4);
    assert.equal(search('移除此规则').length,1);
    assert(!JSON.stringify(settings.settingItems).includes('Changed {{title}}'));
    const preset=all(plugin.settingsTab.containerEl).find(node=>node.name===label('常用预设'));
    preset.children.find(node=>node.tag==='select').change('both');
    preset.children.find(node=>node.tag==='button').click();
    await plugin.service.dataQueue;
    const savedRule=plugin.service.config.writeRules.find(rule=>rule.id==='extra');
    assert.equal(savedRule.folder,'Custom');
    assert.equal(savedRule.enabled,false);
    plugin.onunload();
    assert.equal(plugin.service.unloaded, true);
    assert.throws(() => plugin.service.getCredential('example'), /Media Capture/);

    const other=new sandbox.module.exports.default();
    const deviceKeys=new Map();
    other.app={...app,secretStorage:{getSecret:key=>deviceKeys.get(key)??null,setSecret:(key,value)=>deviceKeys.set(key,value)}};
    other.data=JSON.parse(previous);
    await other.onload();
    const locked=other.settingsTab;
    assert.equal(locked.find(label('TMDB')).length,1);
    assert.equal(locked.find(label('TMDB'))[0].name,label('凭证同步'));
    locked.open(...locked.find(label('TMDB'))[0].path);
    assert(!all(locked.containerEl).some(node=>node.type==='password'));
    all(locked.containerEl).find(node=>node.text===label('解锁凭证')).click();
    const unlock=modals.at(-1).contentEl;
    all(unlock).find(node=>node.type==='password').value='test-only passphrase';
    await all(unlock).find(node=>node.tag==='button' && node.text===label('解锁凭证')).click();
    assert.equal(locked.find(label('TMDB'))[0].name,label('TMDB'));
    assert.equal(other.service.getCredential('tmdbToken'),'test-tmdbToken');
    other.onunload();
});
