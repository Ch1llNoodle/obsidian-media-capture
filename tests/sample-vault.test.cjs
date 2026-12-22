const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');
const vault = import('../scripts/sample-vault.mjs');
const root = path.resolve(__dirname, '..');
const source = name => fs.readFileSync(path.join(root, name), 'utf8');

test('sample settings load through the plugin with all modules, local targets and no credentials', async () => {
    const { vaultConfig } = await vault;
    const cfg = vaultConfig();
    const raw = cfg['plugins/media-capture/data.json'];
    const code = buildSync({ stdin: {contents: "export { CaptureDataStore } from './src/data-store'; export { validateSettings } from './src/settings';",
        resolveDir: root, loader: 'ts' }, bundle: true, format: 'cjs', external: ['obsidian'], write: false }).outputFiles[0].text;
    const mod = {exports:{}};
    require('node:vm').runInNewContext(code, { module: mod, TextEncoder, TextDecoder, URL, require: () => ({normalizePath: p => p, getLanguage: () => 'en'}) });
    const store = new mod.exports.CaptureDataStore({ manifest: {id:'media-capture'}, loadData:async()=>raw,
        app: {vault:{configDir:'.obsidian',adapter:{exists:async()=>false}}} });
    const settings = mod.exports.validateSettings((await store.load()).settings, '.obsidian');
    assert(Object.values(settings.modules).every(Boolean));
    assert(Object.values(settings.dailySources).every(x => x === 'none'));
    assert.equal(settings.credentialSync, undefined);
    assert.equal(settings.catalogPath, 'Capture Sample/Podcasts.md');
    assert.equal(settings.videoCatalogPath, 'Capture Sample/Videos.md');
    assert.equal(settings.dailyFolder, cfg['daily-notes.json'].folder);
    assert.equal(settings.taskLogHeading, '## Notes');
    assert(!JSON.stringify(cfg).match(/token|cookie|credential|apiKey|[a-z]:[\\/]/i));
});

test('sample startup page, templates and five localized workbenches ship in the offline vault', async () => {
    const cfg = (await vault).vaultConfig();
    const home = cfg['workspace.json'].main.children[0].children[0].state.state;
    assert.deepEqual(home, {file:'Capture Sample/zh-CN/工作台.md', mode:'preview'});
    const files = new Set(source('scripts/sample-files.txt').trim().split(/\r?\n/).map(p=>'Capture Sample/'+p));
    for (const file of files) assert(fs.statSync(path.join(root,'sample',file)).isFile(),file);
    assert(files.has(home.file));
    assert(cfg['workspace.json'].left.collapsed);
    assert(source('sample/'+home.file).includes('[[README|Languages]]'));
    const links = [...source('sample/README.md').matchAll(/\]\((Capture%20Sample\/[^)]+\.md)\)/g)];
    assert.equal(links.length,10);
    for (const [,target] of links) assert(files.has(decodeURIComponent(target)),target);
    const daily = cfg['daily-notes.json'];
    assert(cfg['core-plugins.json']['daily-notes'] && cfg['core-plugins.json'].bases);
    assert(files.has(daily.template+'.md'));
    assert(files.has(cfg['plugins/templater-obsidian/data.json'].templates_folder+'/Daily.md'));
    assert.equal(cfg['plugins/templater-obsidian/data.json'].trigger_on_file_creation,false);
    assert.equal(cfg['app.json'].showInlineTitle,false);
    assert.equal(cfg['plugins/dataview/data.json'].refreshEnabled,false);
    assert.equal(cfg['plugins/dataview/data.json'].enableDataviewJs,true);
    assert.equal(cfg['plugins/dataview/data.json'].enableInlineDataviewJs,false);
    for (const f of ['scripts/desk/view.js','scripts/demo/view.css','scripts/demo/view.js','scripts/strings.json','data/reading.json','daily/2026-01-06.md','Places.base']) {
        assert(files.has('Capture Sample/'+f));
    }
});

test('sample release pins every plugin file, rejects changed bytes and includes the ZIP',async()=>{
    const {vaultConfig,verified} = await vault;
    const lock = JSON.parse(source('scripts/sample-plugins.json'));
    assert.deepEqual(vaultConfig()['community-plugins.json'].slice(1).sort(), Object.keys(lock).sort());
    for (const plugin of Object.values(lock)) {
        for (const name of ['main.js','manifest.json','styles.css']) assert.match(plugin.files[name],/^[0-9a-f]{64}$/);
        assert(Object.keys(plugin.files).some(p=>p.startsWith('LICENSE')));
        assert.throws(()=>verified(Buffer.from('changed'),plugin.files['main.js'],'main.js'),/SHA-256/);
    }
    const workflow = source('.github/workflows/release.yml');
    assert(workflow.includes('node scripts/sample-vault.mjs'));
    assert.match(workflow,/assets=\(release\/sample\.zip /);
});

test('sample views inherit theme colors and do not ship vault-specific styling',()=>{
    const paths=source('scripts/sample-files.txt').trim().split(/\r?\n/);
    for (const name of paths.filter(p=>p.endsWith('.css'))) {
        const style=source('sample/Capture Sample/'+name);
        assert.doesNotMatch(style,/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(|--(?:callout-color|link-color|checkbox-color|accent-[hsl])\s*:/i,name);
    }
    const settings=source('scripts/sample-vault.mjs');
    assert.doesNotMatch(settings,/accentColor|cssTheme|enabledCssSnippets/);
});

test('release runs installation and auditing without publish permissions and uses immutable action refs',()=>{
    const yaml = require('yaml');
    const workflow=yaml.parse(source('.github/workflows/release.yml'));
    const {build, release}=workflow.jobs;
    assert.equal(workflow.permissions.contents,'read');
    assert.equal(build.permissions,undefined);
    assert.equal(release.needs,'build');
    assert(build.steps.some(step=>step.run?.includes('npm run audit:ci')));
    assert(!release.steps.some(step=>step.run?.includes('npm ')||step.uses?.startsWith('actions/checkout')));
    for(const job of [build,release,...Object.values(yaml.parse(source('.github/workflows/lint.yml')).jobs)]){
        for(const step of job.steps) if(step.uses) assert.match(step.uses,/@[a-f0-9]{40}$/);
    }
    const pkg=JSON.parse(source('package.json'));
    assert(pkg.dependencies['qrcode-generator']);
    assert.equal(pkg.scripts['audit:ci'],'npm audit --audit-level=high');
});
