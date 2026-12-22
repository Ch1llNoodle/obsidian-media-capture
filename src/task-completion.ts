import { isMarkdownFile } from './storage';
import { Component, Notice, type Plugin, type TFile } from 'obsidian';
import type { CaptureSettingsData } from './types';
import { completedTasks, insertLog, parseTasks, taskLogTarget, withoutTaskLog, type TaskLine } from './task-completion-model';
import { taskDailyNote } from './task-daily-note';
import { errorMessage } from './validation';
import { t } from './i18n';

const QUERY_TASK_SELECTOR = '.block-language-tasks, .plugin-tasks-query-result, .block-language-dataview';

/** Optional feature lifecycle; no listeners or vault reads while disabled. */
export class TaskCompletionLog {
    private session: TaskCompletionSession | undefined;
    constructor(private readonly plugin: Plugin, private readonly config: () => Readonly<CaptureSettingsData>) {}
    configure(): void {
        if (this.config().modules.tasks && !this.session) {
            this.session = new TaskCompletionSession(this.plugin, this.config);
            this.plugin.addChild(this.session);
        } else if (!this.config().modules.tasks && this.session) {
            this.plugin.removeChild(this.session);
            this.session = undefined;
        }
    }
}

export class TaskCompletionSession extends Component {
    private readonly snapshots = new Map<string, TaskLine[]>();
    private readonly editorChanges = new Map<string, number>();
    private readonly logPaths = new Map<string, Set<string>>();
    private readonly queryClicks = new WeakMap<TaskLine, number>();
    private queue: Promise<void> = Promise.resolve();
    private stopped = false;
    private readonly windows = new Map<Document, Component>();
    constructor(private readonly plugin: Plugin, private readonly config: () => Readonly<CaptureSettingsData>) { super(); }
    override onload(): void {
        this.plugin.app.workspace.onLayoutReady(() => { void this.start().catch(error => this.report(error)); });
    }
    override onunload(): void {
        this.stopped = true;
        this.windows.clear();
        this.snapshots.clear();
        this.editorChanges.clear();
        this.logPaths.clear();
    }
    private clickFile(input: Element): TFile | null {
        let matched: TFile | null = null;
        this.plugin.app.workspace.iterateAllLeaves(leaf => {
            if (matched) return;
            const view = leaf.view as { containerEl?: Element; file?: TFile | null } | undefined;
            if (view?.file && view.containerEl?.contains(input)) matched = view.file;
        });
        return matched;
    }
    // Query rows can be rendered without a source link. Never treat a click
    // as permission to log every other note that happens to sync at the same time.
    private matchQuery(row: Element, deadline: number): void {
        const label = row.querySelector(':scope > .tasks-list-text, :scope > input + span, :scope > input + div')?.textContent?.trim();
        if (!label) return;
        let match: TaskLine | undefined;
        for (const tasks of this.snapshots.values()) {
            for (const task of tasks) {
                if (/[xX]/.test(task.state) || task.text !== label) continue;
                if (match) return;
                match = task;
            }
        }
        if (match) this.queryClicks.set(match, deadline);
    }
    private report(error: unknown): void {
        if (this.stopped) return;
        console.error('Media Capture task log:', error);
        new Notice(t('任务完成记录失败：{0}', errorMessage(error)));
    }
    private snapshot(path: string, source: string): void {
        this.snapshots.set(path, parseTasks(source));
        if (!source.includes('☑️')) return;
        for (const line of source.split('\n')) {
            const target = taskLogTarget(line);
            if (!target) continue;
            let paths = this.logPaths.get(target);
            if (!paths) { paths = new Set(); this.logPaths.set(target, paths); }
            paths.add(path);
        }
    }
    private async start(): Promise<void> {
        const { vault, workspace } = this.plugin.app;
        // Bounded batches warm the baseline without keeping unrelated note bodies.
        const files = vault.getMarkdownFiles();
        for (let index = 0; index < files.length; index += 16) {
            if (this.stopped) return;
            await Promise.all(files.slice(index, index + 16).map(async file => {
                const source = await vault.cachedRead(file);
                if (!this.stopped) this.snapshot(file.path, source);
            }));
        }
        if (this.stopped) return;
        const watch = (doc: Document) => {
            if (this.windows.has(doc)) return;
            const Input = doc.defaultView?.HTMLInputElement;
            if (!Input) return;
            const listener = this.addChild(new Component());
            this.windows.set(doc, listener);
            listener.registerDomEvent(doc, 'click', event => {
                const input = event.target;
                if (!(input instanceof Input) || input.type !== 'checkbox' || !input.checked) return;
                if (!input.closest('.task-list-item, .HyperMD-task-line')) return;
                if (input.closest('.metadata-container, .modal, .block-language-dataviewjs, [data-rewarder-ignore]')) return;
                const deadline = Date.now() + 5000;
                if (input.closest(QUERY_TASK_SELECTOR)) {
                    const row = input.closest('.task-list-item');
                    if (row) this.matchQuery(row, deadline);
                    return;
                }
                const file = this.clickFile(input) ?? workspace.getActiveFile();
                const embed = input.closest('.internal-embed, .markdown-embed');
                if (embed) {
                    const src = embed.getAttribute('src')?.split('#')[0]?.trim();
                    const target = src && this.plugin.app.metadataCache.getFirstLinkpathDest(src, file?.path ?? '');
                    if (target) this.editorChanges.set(target.path, deadline);
                    return;
                }
                if (file) this.editorChanges.set(file.path, deadline);
            }, { capture: true });
        };
        watch(workspace.rootSplit.doc);
        workspace.iterateAllLeaves(leaf => { watch(leaf.getContainer().doc); });
        this.registerEvent(workspace.on('window-open', win => watch(win.doc)));
        this.registerEvent(workspace.on('window-close', win => {
            const listener = this.windows.get(win.doc);
            if (listener) this.removeChild(listener);
            this.windows.delete(win.doc);
        }));
        this.registerEvent(workspace.on('editor-change', (_editor, view) => {
            if (view.file) this.editorChanges.set(view.file.path, Date.now() + 5000);
        }));
        this.registerEvent(vault.on('modify', file => {
            if (!isMarkdownFile(file)) return;
            const now = Date.now();
            const local = now <= (this.editorChanges.get(file.path) || 0);
            this.queue = this.queue.then(() => this.changed(file, local, now)).catch(error => this.report(error));
        }));
        this.registerEvent(vault.on('create', file => {
            if (!isMarkdownFile(file)) return;
            this.queue = this.queue.then(async () => {
                if (!this.stopped) this.snapshot(file.path, await vault.read(file));
            }).catch(error => this.report(error));
        }));
        this.registerEvent(vault.on('delete', file => {
            this.snapshots.delete(file.path);
            this.editorChanges.delete(file.path);
            for (const paths of this.logPaths.values()) paths.delete(file.path);
        }));
        this.registerEvent(vault.on('rename', (file, oldPath) => {
            for (const paths of this.logPaths.values()) if (paths.delete(oldPath)) paths.add(file.path);
            this.editorChanges.delete(oldPath);
            const previous = this.snapshots.get(oldPath);
            this.snapshots.delete(oldPath);
            if (previous !== undefined) this.snapshots.set(file.path, previous);
        }));
    }
    async changed(file: TFile, local: boolean, eventTime = Date.now()): Promise<void> {
        if (this.stopped) return;
        const before = this.snapshots.get(file.path);
        const source = await this.plugin.app.vault.read(file);
        if (this.stopped) return;
        this.snapshot(file.path, source);
        if (!before?.length) return;
        const eligible = local ? before : before.filter(task => eventTime <= (this.queryClicks.get(task) ?? 0));
        if (!eligible.length) return;
        const tasks = completedTasks(eligible, this.snapshots.get(file.path)!);
        if (tasks.length) await this.record(file, tasks);
    }
    async record(file: TFile, tasks: TaskLine[]): Promise<void> {
        if (this.stopped) return;
        const target = await taskDailyNote(this.plugin.app, this.config().skipTodayTaskLog ? file.path : undefined);
        if (!target) return;
        for (const task of tasks) {
            if (this.stopped) return;
            await this.writeEntry(file, task, target.file, target.folder, target.time);
        }
    }
    private async writeEntry(file: TFile, task: TaskLine, daily: TFile, folder: string, time: string): Promise<void> {
        const { vault } = this.plugin.app;
        let id = task.id;
        let found = false;
        await vault.process(file, source => {
            if (this.stopped) return source;
            const current = parseTasks(source).find(item => task.id ? item.id === task.id : item.key === task.key);
            if (!current || !/[xX]/.test(current.state)) return source;
            found = true;
            id = current.id || `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
            const lines = source.split('\n');
            if (!current.id) lines[current.line] = `${lines[current.line]!.trimEnd()} ^${id}`;
            const updated = lines.join('\n');
            this.snapshot(file.path, updated);
            return updated;
        });
        if (!found || !id || this.stopped) return;
        const target = `${file.path.replace(/\.md$/, '')}#^${id}`;
        const line = `☑️${task.text} ([[${target}|${file.basename}]]) - ${time}`;
        const paths = this.logPaths.get(target) ?? new Set<string>();
        // Save first, so a failed write cannot erase the previous completion.
        await vault.process(daily, source => {
            if (this.stopped) return source;
            const updated = insertLog(withoutTaskLog(source, target), this.config().taskLogHeading, line);
            this.snapshot(daily.path, updated);
            return updated;
        });
        paths.add(daily.path);
        this.logPaths.set(target, paths);
        for (const path of paths) {
            if (this.stopped) return;
            if (path === daily.path || (folder && !path.startsWith(`${folder}/`))) continue;
            const note = vault.getAbstractFileByPath(path);
            if (!isMarkdownFile(note)) continue;
            const content = await vault.cachedRead(note);
            if (!content.includes(`([[${target}|`)) { paths.delete(path); continue; }
            await vault.process(note, source => {
                if (this.stopped) return source;
                const updated = withoutTaskLog(source, target);
                this.snapshot(note.path, updated);
                return updated;
            });
            paths.delete(path);
        }
    }
}
