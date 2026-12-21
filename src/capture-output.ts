import { isAppendAnchor } from './media-id';
import { isMediaState, mediaStateLabel } from './media-state';
import { t } from './i18n';
import type { CaptureService } from './service';
import type { CaptureItem, CaptureResult, CaptureUpdatedEvent, WriteRule } from './types';
import type { EpisodeNotePlan } from './episode-notes';
import type { AppendPlan } from './append-output';
import { blockId, entryIdentity, episodeUrl, findEntry, localDate, recordDate, stateOf, updateCatalog, validDate } from './core';
import { isCapturePreset, noteValues, splitEpisodeTitle } from './note-format';
import { rulesFor, ruleTemplate } from './write-rules';
import { isMarkdownFile } from './storage';
import { errorMessage } from './validation';
import { captureCover, dailyNotes, writeDailyLink } from './capture-context';

type Plan = { kind: 'catalog'; rule: WriteRule; path: string } | { kind: 'create'; rule: WriteRule; path: string; plan: EpisodeNotePlan } | { kind: 'append'; rule: WriteRule; path: string; plan: AppendPlan };

export async function saveCapture(service: CaptureService, input: CaptureItem): Promise<CaptureResult> {
    const mode = input.repairOnly ? 'log' : input.output ?? 'custom';
    if (!isCapturePreset(mode)) throw new Error(t("请选择有效的写入预设。"));
    const parsed = episodeUrl(input.url);
    const catalogPath = service.catalogPathFor(parsed);
    const settings = { ...service.config, catalogPath };
    const rules = rulesFor(settings, mode);
    if (!rules.length) throw new Error(t("没有启用的写入规则，请在设置中启用至少一条。"));
    const item: CaptureItem = { ...input, ...parsed };
    service.requireMedia();
    if (!item.title.trim() || !isMediaState(item.state)) throw new Error(t("名称或状态无效。"));
    if (item.state === "completed" && !validDate(item.date)) throw new Error(t("收听日期无效。"));
    if (item.published && !validDate(item.published)) throw new Error(t("发布日期无效。"));
    const split = splitEpisodeTitle(item.title);
    item.show ??= split.show; item.episodeTitle ??= split.episodeTitle;
    if (!item.episodeTitle.trim()) throw new Error(t("请填写标题。"));
    const catalog = service.app.vault.getAbstractFileByPath(catalogPath) ?? null;
    const source = isMarkdownFile(catalog) ? await service.app.vault.read(catalog) : '';
    const previous = findEntry(source, item);
    if (previous && !isMediaState(stateOf(previous))) throw new Error(t("Unsupported log row: missing media-state marker."));
    const identity = previous ? entryIdentity(previous) : null;
    const id = identity ? blockId(identity) : service.notes.matchId(item) ?? blockId(item);
    const createdDate = service.notes.values(id)?.currentdate || localDate();
    const diaries = dailyNotes(service, item);
    const completed = stateOf(previous) === "completed";
    const oldDate = recordDate(previous);
    const storedValues = service.notes.values(id);
    const recordItem = completed || storedValues?.state === "completed"
        ? { ...item, state: "completed" as const, date: oldDate || storedValues?.listened || item.date } : item;
    if (rules.some(rule => rule.id === 'catalog') && item.state === "completed" && completed && oldDate !== item.date && diaries.length !== 1) throw new Error(t("已在 {0} 记录过这一集。记录重听需要开启日记联动，并先准备 {1} 的日记。", oldDate || t("之前"), item.date));

    // Prepare every destination before writing any of them.
    const plans: Plan[] = [];
    let candidates: ReturnType<typeof service.app.vault.getMarkdownFiles> | undefined;
    const markdownFiles = () => candidates ??= service.app.vault.getMarkdownFiles();
    const destinations = new Set<string>();
    const templates = [...service.config.writeRules, ...rules].map(rule => rule.templateFile.toLowerCase()).filter(Boolean);
    for (const rule of rules) {
        try {
            let plan: Plan;
            if (rule.id === 'catalog') {
                service.notes.checkPath(catalogPath, true);
                const template = await ruleTemplate(service, rule);
                rule.template = template;
                updateCatalog(source || '#### ' + rule.heading, recordItem, '', { ...settings, writeRules: [rule] }, createdDate);
                plan = { kind: 'catalog', rule, path: catalogPath };
            } else if (rule.mode === 'create') {
                const prepared = await service.notes.prepare(recordItem, id, rule, markdownFiles);
                plan = { kind: 'create', rule, path: prepared.path, plan: prepared };
            } else {
                const prepared = await service.appends.prepare(rule, recordItem, id);
                plan = { kind: 'append', rule, path: prepared.path, plan: prepared };
            }
            if (destinations.has(plan.path.toLowerCase())) throw new Error(t("多条规则指向同一个文件，请合并规则或调整路径。"));
            if (templates.includes(plan.path.toLowerCase())) throw new Error(t("写入目标是当前内容模板，请调整路径。"));
            destinations.add(plan.path.toLowerCase()); plans.push(plan);
        } catch (error) { throw new Error(t("规则「{0}」准备失败：{1}。未开始写入。", rule.name, errorMessage(error))); }
    }
    const oldCover = previous?.match(/!\[(?:cover)?\|\d+\]\(<([^>]+)>\)/)?.[1] ?? service.notes.values(id)?.coverpath ?? '';
    const needed = plans.some(plan => plan.kind !== 'create' || !plan.plan.existing);
    const cover = await captureCover(service, item, id, oldCover, needed);
    if (recordItem.title !== item.title) {
        const corrected = splitEpisodeTitle(item.title);
        recordItem.title = item.title; recordItem.show = corrected.show; recordItem.episodeTitle = corrected.episodeTitle;
    }
    const saved: { path: string; anchor: string; kind: Plan['kind']; created: boolean; name: string }[] = [];
    const commit = () => service.updateData({ ...service.notes.snapshot(), outputEntries: service.appends.all() });
    let writing = true;
    let stage = t("写入目标");
    try {
        for (const plan of plans) {
            stage = t("写入规则「{0}」：{1}", plan.rule.name, plan.path);
            service.requireMedia();
            if (plan.kind === 'catalog') {
                const file = await service.ensureCatalog(catalogPath);
                await service.app.vault.process(file, text => updateCatalog(text, recordItem, cover.path, { ...settings, writeRules: [plan.rule] }, createdDate).text);
                saved.push({ path: file.path, anchor: id, kind: plan.kind, created: !previous, name: plan.rule.name });
            } else if (plan.kind === 'create') {
                const result = await service.notes.save(plan.plan, cover.path);
                saved.push({ path: result.file.path, anchor: '', kind: plan.kind, created: result.created, name: plan.rule.name });
            } else {
                const result = await service.appends.save(plan.plan, cover.path);
                saved.push({ ...result, kind: plan.kind, name: plan.rule.name });
            }
        }
        writing = false;
        stage = t("保存单集信息");
        // One captured metadata record serves all output rules.
        const stored = service.notes.values(id);
        if (!stored || stored.state !== recordItem.state || rules.some(rule => rule.mode === 'append')) {
            const state = stored?.state === "completed" ? "completed" : item.state;
            const date = stored?.state === "completed" && stored.listened ? stored.listened : completed && oldDate ? oldDate : item.date;
            const values = noteValues({ ...item, state, date }, id, cover.path, stored?.currentdate || localDate(), service.config.playbackIntegration);
            service.notes.stage(id, { ...values, description: values.description || stored?.description || '', published: values.published || stored?.published || '' });
        }
        await commit();
        const logged = saved.find(result => result.kind === 'catalog');
        const note = saved.find(result => result.kind !== 'catalog');
        if (note && (logged || previous)) {
            stage = t("更新清单中的笔记链接");
            const file = service.app.vault.getAbstractFileByPath(catalogPath) ?? null;
            if (isMarkdownFile(file)) await service.app.vault.process(file, text => attachEpisodeNote(text, id, note.path, note.anchor));
        }
        const target = logged ?? (!previous ? note : undefined);
        if (target) {
            stage = t("日记写入");
            await writeDailyLink(service, item, diaries, target.path, target.anchor);
        }
        const primary = logged ?? note;
        if (!primary) throw new Error(t("没有成功写入的目标。"));
        service.app.workspace.trigger('media-capture:updated', { path: primary.path, blockId: logged || previous ? id : '', state: item.state,
            date: item.date, ...(note ? { notePath: note.path, output: mode } : {}) } satisfies CaptureUpdatedEvent);
        return { path: primary.path, hasCover: !!cover.path, coverPath: cover.path, coverError: cover.error, coverSource: cover.source,
            ...(note ? { notePath: note.path, noteCreated: note.created } : {}),
            message: (note ? saved.map(result => result.kind === 'catalog' ? t("清单已保存") : result.created ? t("已保存到{0}", result.name) : t("已找到已有{0}", result.name)).join(' · ')
                : completed ? t("已保留原记录") : t("已添加到媒体记录")) + (item.state === "completed" ? ` · ${item.date}` : ` · ${mediaStateLabel(item.state, item.provider === "youtube" || item.provider === "bilibili")}`) + (cover.error ? t("（封面未获取到：{0}）", cover.error) : '') };
    } catch (error) {
        let reason = errorMessage(error);
        // Persist completed destinations even when a later rule failed.
        if (writing && saved.length) {
            try { await commit(); }
            catch (cause) { reason += ' · ' + t("保存单集信息") + ' ' + errorMessage(cause); }
        }
        const prefix = saved.some(result => result.kind !== 'catalog') ? t("单集笔记已保存，") : saved.some(result => result.kind === 'catalog') ? t("清单已保存，") : '';
        const detail = saved.length ? t("\n已保存：") + saved.map(result => result.name + ' → ' + result.path).join('；') + t("。再次保存可复用。") : '';
        throw new Error(t("{0}{1}失败：{2}{3}", prefix, stage, reason, detail));
    }
}

export function attachEpisodeNote(text: string, id: string, path: string, anchor = ''): string {
    if (['[', ']', '|', '#', '\n', '\r'].some(character => path.includes(character)) || anchor && !isAppendAnchor(anchor)) throw new Error(t("笔记路径不支持内部链接。"));
    const lines = text.split(/\r?\n/);
    const index = lines.findIndex(line => line.startsWith('- ') && line.trimEnd().endsWith('^' + id));
    if (index < 0) return text;
    const line = (lines[index] ?? '').trimEnd().replace(/\s*<!-- media-note -->\s*\[\[[^\]]+\]\]/, '');
    const target = path.replace(/\.md$/i, '') + (anchor ? '#^' + anchor : '');
    lines[index] = line.replace(/\s+(\^\S+)$/, (_match: string, block: string) => ` <!-- media-note --> [[${target}|笔记]] ${block}`);
    return lines.join('\n');
}
