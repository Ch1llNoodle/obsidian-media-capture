import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { zipSync, unzipSync } from 'fflate';
import { projectRoot, readManifest, releaseDirectory } from './artifacts.mjs';

const root = 'Capture Sample';
const templates = root + '/templates';
const json = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
const cache = path.join(projectRoot, 'release/sample-cache');
const load = name => readFile(path.join(projectRoot, name), 'utf8');

export function sampleSettings() {
    const rule = { mode: 'append', heading: 'Entries', enabled: false, folder: root + '/Media', templateFile: '', coverWidth: 120 };
    return {
        schemaVersion: 3,
        settings: {
            modules: { media: true, tasks: true, series: true, reading: true, places: true, study: true, exercise: true, douban: true, music: true, daily: true },
            dailyFolder: root + '/daily', imageFolder: root + '/image', videoCatalogPath: root + '/Videos.md',
            writeRules: [
                { ...rule, id: 'catalog', name: 'Log', enabled: true, folder: root, pathTemplate: 'Podcasts.md',
                    coverWidth: 24, template: '- {{listened}} {{cover}} {{link}}' },
                { ...rule, id: 'notes', name: 'Media note', mode: 'create', heading: '', pathTemplate: '{{show}}/{{title}}.md',
                    template: '### {{title}}\n\n{{show}}\n\n{{cover}}\n\n[Source](<{{url}}>)\n\n{{mediaLink}}\n\n#### Notes\n\n#### Quotes\n' },
                { ...rule, id: 'show', name: 'Show or channel', pathTemplate: '{{show}}.md',
                    template: '### {{title}}\n\n{{link}}\n\n{{cover}}\n\n{{description}}' },
            ],
        },
    };
}

export function vaultConfig() {
    const home = { id: 'c100000000000003', type: 'leaf', state: { type: 'markdown', state: { file: root + '/zh-CN/工作台.md', mode: 'preview' } } };
    const tree = { id: 'c100000000000006', type: 'leaf', state: { type: 'file-explorer', state: { sortOrder: 'alphabetical' } } };
    const pane = (id, leaf) => [{ id, type: 'tabs', children: [leaf] }];
    return {
        'app.json': { showInlineTitle: false, defaultViewMode: 'preview', attachmentFolderPath: root + '/image', alwaysUpdateLinks: true },
        'core-plugins.json': { 'file-explorer': true, 'global-search': true, switcher: true, 'command-palette': true,
            'daily-notes': true, bases: true, bookmarks: true, 'backlink': true, outline: true, 'file-recovery': true },
        'community-plugins.json': ['media-capture', 'dataview', 'templater-obsidian', 'maps'],
        'daily-notes.json': { folder: root + '/daily', format: 'YYYY-MM-DD', template: templates + '/Task Daily', autorun: false },
        'plugins/dataview/data.json': { refreshEnabled: false, enableDataviewJs: true, enableInlineDataviewJs: false },
        'plugins/templater-obsidian/data.json': { templates_folder: templates, trigger_on_file_creation: false, enable_system_commands: false },
        'plugins/media-capture/data.json': sampleSettings(),
        'workspace.json': {
            main: { id: 'c100000000000001', type: 'split', direction: 'vertical', children: pane('c100000000000002', home) },
            left: { id: 'c100000000000004', type: 'split', direction: 'horizontal', collapsed: true, width: 260, children: pane('c100000000000005', tree) },
            right: { id: 'c100000000000007', type: 'split', direction: 'horizontal', collapsed: true, children: [] },
            active: home.id, lastOpenFiles: [],
        },
    };
}

export function verified(data, digest, name) {
    if (createHash('sha256').update(data).digest('hex') !== digest) throw Error('Unexpected SHA-256 for ' + name);
    return data;
}

async function dependency(id, { repo, version, files }, name) {
    const file = path.join(cache, id, name);
    try {
        return verified(await readFile(file), files[name], file);
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
    const url = name.startsWith('LICENSE')
        ? 'https://raw.githubusercontent.com/' + repo + '/' + version + '/' + name
        : 'https://github.com/' + repo + '/releases/download/' + version + '/' + name;
    const response = await fetch(url, { signal: AbortSignal.timeout(90000) });
    if (!response.ok) throw Error(url + ' ' + response.status);
    const bytes = verified(Buffer.from(await response.arrayBuffer()), files[name], url);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes);
    return bytes;
}

// Derive the cleanup index from the same allowlist as the archive.
export function pageIndex(files) {
    const pages = {};
    for (const [path, bytes] of Object.entries(files)) {
        const page = /^sample\/Capture Sample\/(?:(zh-CN|fr|ja|de)\/)?([^./]+\.md)$/.exec(path);
        if (!page) continue;
        const locale = page[1] === 'zh-CN' ? 'zh' : page[1] ?? 'en';
        const normalized = Buffer.from(bytes).toString('utf8').replace(/\r\n/g, '\n');
        (pages[locale] ??= {})[page[2]] = createHash('sha256').update(normalized, 'utf8').digest('hex');
    }
    return pages;
}

export async function packSample() {
    const deps = JSON.parse(await load('scripts/sample-plugins.json'));
    const manifest = await readManifest();
    const config = vaultConfig();
    const files = { 'sample/README.md': await readFile(path.join(projectRoot, 'sample/README.md')) };
    // Never recurse into a live vault, including its settings, credentials and generated records.
    for (const name of (await load('scripts/sample-files.txt')).trim().split(/\r?\n/)) {
        const key = 'sample/' + root + '/' + name;
        const source = path.join(projectRoot, key);
        if (name.includes('..') || !(await lstat(source)).isFile()) throw Error('Invalid sample path ' + name);
        files[key] = await readFile(source);
    }
    files['sample/' + root + '/scripts/pages.json'] = json(pageIndex(files));
    const prefix = 'sample/.obsidian/';
    for (const [name, value] of Object.entries(config)) files[prefix + name] = json(value);
    for (const id of config['community-plugins.json']) {
        const dir = prefix + 'plugins/' + id + '/';
        const dep = deps[id];
        if (id === manifest.id) {
            for (const name of ['main.js', 'manifest.json', 'styles.css']) files[dir + name] = await readFile(path.join(releaseDirectory(manifest), name));
            files[dir + 'LICENSE'] = await readFile(path.join(projectRoot, 'LICENSE'));
        } else {
            for (const name of Object.keys(dep.files)) files[dir + name] = await dependency(id, dep, name);
        }
        const meta = JSON.parse(files[dir + 'manifest.json']);
        if (meta.id !== id || meta.version !== (dep ?? manifest).version) throw Error('Unexpected plugin version for ' + id);
    }
    const zip = zipSync(files);
    const entries = unzipSync(zip);
    for (const [key, data] of Object.entries(files)) if (!data.equals(entries[key])) throw Error('Invalid ZIP entry ' + key);
    const output = path.join(projectRoot, 'release/sample.zip');
    await writeFile(output, zip);
    console.log('Verified ' + Object.keys(files).length + ' files in ' + output);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await packSample();
