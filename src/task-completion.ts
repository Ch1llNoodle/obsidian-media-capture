import { isMarkdownFile } from './storage';
import { Component, Notice, type Plugin, type TFile } from 'obsidian';
import type { CaptureSettingsData } from './types';
import { completedTasks, insertLog, parseTasks, taskLogTarget, withoutTaskLog, type TaskLine } from './task-completion-model';
import { currentMoment, isTodayTaskDailyNote, taskDailyNote } from './task-daily-note';
import { errorMessage } from './validation';
import { t } from './i18n';

const CROSS_FILE_TASK_SELECTOR = '.block-language-tasks, .plugin-tasks-query-result, .plugin-tasks-list-item, .markdown-embed, .internal-embed, .block-language-dataview';
const QUERY_TASK_SELECTOR = '.block-language-tasks, .plugin-tasks-query-result, .plugin-tasks-list-item, .block-language-dataview';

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
    private readonly snapshots = new Map<string, string>();
    private readonly editorChanges = new Map<string, number>();
    private readonly logPaths = new Map<string, Set<string>>();
    private crossFileClickUntil = 0;
    private queue: Promise<void> = Promise.resolve();
    private stopped = false;
    private readonly windows = new Map<Document, Component>();
    constructor(private readonly plugin: Plugin, private readonly config: () => Readonly<CaptureSettingsData>) { super(); }
    override onload(): void {
        this.plugin.app.workspace.onLayoutReady(() => { void this.start().catch(error => this.report(error)); });
    }
    override onunload(): void {
        this.stopped = true;
        this.crossFileClickUntil = 0;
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
    private report(error: unknown): void {
        if (this.stopped) return;
        console.error('Media Capture task log:', error);
        new Notice(t('任务完成记录失败：{0}', errorMessage(error)));
    }
    private snapshot(path: string, source: string): void {
        this.snapshots.set(path, parseTasks(source).length ? source : '');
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
                const file = this.clickFile(input) ?? workspace.getActiveFile();
                if (file) this.editorChanges.set(file.path, deadline);
                if (input.closest(CROSS_FILE_TASK_SELECTOR)) {
                    const embedSrc = input.closest('.internal-embed')?.getAttribute('src')?.split('#')[0]?.trim();
                    const embedded = embedSrc && !input.closest(QUERY_TASK_SELECTOR)
                        ? this.plugin.app.metadataCache?.getFirstLinkpathDest(embedSrc, file?.path ?? '') ?? null
                        : null;
                    if (embedded) this.editorChanges.set(embedded.path, deadline);
                    else this.crossFileClickUntil = deadline;
                }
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
            const local = now <= (this.editorChanges.get(file.path) || 0) || now <= this.crossFileClickUntil;
            this.queue = this.queue.then(() => this.changed(file, local)).catch(error => this.report(error));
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
    async changed(file: TFile, local: boolean): Promise<void> {
        if (this.stopped) return;
        const before = this.snapshots.get(file.path);
        const after = await this.plugin.app.vault.read(file);
        this.snapshot(file.path, after);
        if (before === undefined || !local) return;
        const tasks = completedTasks(before, after);
        if (!tasks.length) return;
        if (this.config().skipTodayTaskLog && await isTodayTaskDailyNote(this.plugin.app, file.path)) return;
        for (const task of tasks) {
            if (this.stopped) return;
            await this.record(file, task);
        }
    }
    async record(file: TFile, task: TaskLine): Promise<void> {
        if (this.config().skipTodayTaskLog && await isTodayTaskDailyNote(this.plugin.app, file.path)) return;
        if (this.stopped) return;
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
            this.snapshots.set(file.path, updated);
            return updated;
        });
        if (!found || !id || this.stopped) return;
        const { file: daily, folder } = await taskDailyNote(this.plugin.app);
        const target = `${file.path.replace(/\.md$/, '')}#^${id}`;
        const line = `☑️${task.text} ([[${target}|${file.basename}]]) - ${currentMoment().format('HH:mm')}`;
        const paths = this.logPaths.get(target) ?? new Set<string>();
        // Save first, so a failed write cannot erase the previous completion.
        await vault.process(daily, source => {
            if (this.stopped) return source;
            const updated = insertLog(withoutTaskLog(source, target), this.config().taskLogHeading, line);
            this.snapshots.set(daily.path, updated);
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
                this.snapshots.set(note.path, updated);
                return updated;
            });
            paths.delete(path);
        }
    }
}
