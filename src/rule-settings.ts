import { t } from './i18n';
import { Notice, type App, type SettingDefinition, type SettingGroupItem } from 'obsidian';
import type { CapturePreset, SettingsAccess, WriteRule } from './types';
import { vaultPath } from './vault-path';
import { presetRules } from './write-rules';
import { NoteTemplatePicker } from './note-ui';
import { errorMessage } from './validation';

const builtin = new Set(['catalog', 'notes', 'show']);

export interface RuleEditor {
    id: string | undefined;
    select(id: string | undefined): void;
}

export function ruleSettings(service: SettingsAccess & { readonly app: App }, refresh: () => void, editor: RuleEditor) {
    const rules = service.config.writeRules;
    const mutate = (update: (current: WriteRule[]) => WriteRule[]): Promise<void> =>
        service.updateSettings(current => ({ writeRules: update(current.writeRules) }));
    const run = (work: Promise<void>, redraw = false): void => {
        void work.then(() => { if (redraw) refresh(); }).catch((error: unknown) => { new Notice(errorMessage(error)); refresh(); });
    };
    const quick: SettingGroupItem[] = [{
        name: t('常用预设'), desc: t('应用预设会停用自定义规则，保留其配置和已有文件。'),
        aliases: [t('应用预设'), t('保存方式'), t('集中清单'), t('每条一篇'), t('清单与独立笔记'), t('按节目／频道追加')],
        render: row => {
            const presets: CapturePreset[] = ['log', 'note', 'both', 'show'];
            const active = service.config.writeRules.filter(rule => rule.enabled);
            let preset: CapturePreset = presets.find(id => {
                const expected = presetRules(service.config, id).filter(rule => rule.enabled);
                return expected.length === active.length && expected.every(rule => active.some(value => value.id === rule.id));
            }) ?? 'custom';
            row.addDropdown(component => component.addOptions({
                custom: t('使用已启用规则'), log: t('集中清单'), note: t('每条一篇'), both: t('清单与独立笔记'), show: t('按节目／频道追加'),
            }).setValue(preset).onChange(value => {
                if (value === 'custom' || value === 'log' || value === 'note' || value === 'both' || value === 'show') preset = value;
            })).addButton(button => button.setButtonText(t('应用预设')).onClick(() => {
                const selected = preset;
                if (selected === 'custom') return;
                run(mutate(current => [
                    ...presetRules(service.config, selected),
                    ...current.filter(rule => !builtin.has(rule.id)).map(rule => ({ ...rule, enabled: false })),
                ]), true);
            }));
        },
    }];
    if (rules.some(rule => rule.id === 'catalog')) quick.push({
        name: t('播客清单'),
        render: row => {
            row.addText(component => {
                component.setValue(service.config.catalogPath).setPlaceholder('Podcasts.md');
                component.inputEl.addEventListener('change', () => {
                    const path = component.getValue().trim().replace(/\\/g, '/');
                    try { vaultPath(path, '.md', service.app.vault.configDir); }
                    catch (error) { component.setValue(service.config.catalogPath); new Notice(errorMessage(error)); return; }
                    const slash = path.lastIndexOf('/');
                    const folder = slash > 0 ? path.slice(0, slash) : '';
                    const pathTemplate = slash > 0 ? path.slice(slash + 1) : path;
                    run(mutate(current => current.map(rule => rule.id === 'catalog' ? { ...rule, folder, pathTemplate } : rule)));
                });
            });
        },
    });
    const items: SettingGroupItem[] = [];
    for (const rule of rules) {
        const change = (patch: Partial<WriteRule>): Promise<void> =>
            mutate(current => current.map(value => value.id === rule.id ? { ...value, ...patch } : value));
        const currentRule = () => service.config.writeRules.find(value => value.id === rule.id) ?? rule;
        const field = (key: 'name' | 'folder' | 'pathTemplate' | 'heading' | 'templateFile' | 'coverWidth', name: string, desc: string): SettingDefinition => ({
            name, desc,
            render: row => {
                row.addText(component => {
                    component.setValue(String(currentRule()[key]));
                    component.inputEl.addEventListener('change', () => {
                        const value = component.getValue();
                        run(change({ [key]: key === 'coverWidth' ? Number(value) : value }), key === 'templateFile' || key === 'name');
                    });
                });
                if (key === 'templateFile') row.addButton(button => button.setButtonText(t('选择')).onClick(() =>
                    new NoteTemplatePicker(service, refresh, path => change({ templateFile: path })).open()));
            },
        });
        const fields: SettingDefinition[] = [field('name', t('名称'), t('在添加窗口与结果中显示。'))];
        if (rule.id !== 'catalog') fields.push({
            name: t('写入方式'),
            render: row => {
                row.addDropdown(component => component.addOptions({ append: t('追加到文件'), create: t('新建文件') })
                    .setValue(rule.mode).onChange(value => {
                        if (value === 'append' || value === 'create') run(change({ mode: value }), true);
                    }));
            },
        });
        fields.push(field('folder', t('目录'), t('库内相对目录，留空使用库根目录。')),
            field('pathTemplate', t('文件路径模板'), t('目录内的 Markdown 路径。例如 Records.md、{{show}}.md、{{show}}/{{title}}.md。')));
        if (rule.mode === 'append') fields.push(field('heading', t('追加位置'), t('目标标题，留空追加到文件末尾。集中清单需要保留目标标题。')));
        fields.push(field('templateFile', t('Markdown 模板文件'), t('留空使用下面的内容模板。追加规则使用正文模板，新建规则可以包含属性。')));
        if (!rule.templateFile) fields.push({
            name: t('内容模板'), desc: t('所有规则共用变量：节目、标题、链接、封面和日期等。'),
            render: row => {
                row.settingEl.classList.add('media-settings-template');
                row.addTextArea(component => {
                    component.setValue(currentRule().template); component.inputEl.rows = 8;
                    component.inputEl.addEventListener('change', () => run(change({ template: component.getValue() })));
                });
            },
        });
        fields.push(field('coverWidth', t('封面宽度'), t('16～600，单位为像素。')));
        if (!builtin.has(rule.id)) fields.push({
            name: t('移除此规则'),
            render: row => {
                row.addButton(button => button.setButtonText(t('移除')).onClick(() =>
                    run(mutate(current => current.filter(value => value.id !== rule.id)), true)));
            },
        });
        const name = rule.id === 'catalog' && rule.name === 'Log' ? t('集中清单')
            : rule.id === 'notes' && rule.name === 'Media note' ? t('独立笔记')
            : rule.id === 'show' && rule.name === 'Show or channel' ? t('节目或频道') : rule.name;
        const expanded = editor.id === rule.id;
        items.push({
            name, desc: rule.mode === 'append' ? t('将模板内容追加到目标文件') : t('按路径模板新建文件'),
            aliases: [t('编辑规则'), rule.name, ...fields.map(field => field.name)],
            render: row => {
                row.addButton(button => button.setButtonText(expanded ? t('收起') : t('编辑'))
                    .onClick(() => editor.select(expanded ? undefined : rule.id)));
                row.addToggle(toggle => toggle.setValue(rule.enabled).onChange(value => run(change({ enabled: value }), true)));
            },
        });
        if (expanded) items.push(...fields);
    }
    items.push({
        name: t('添加写入规则'), desc: t('可以同时启用多条规则。'),
        render: row => {
            row.addButton(button => button.setButtonText(t('添加')).onClick(() => {
                const base = presetRules(service.config, 'show').find(rule => rule.id === 'show');
                if (base) run(mutate(current => [...current, { ...base, id: 'output-' + Date.now().toString(36), name: t('新规则'), enabled: false }]), true);
            }));
        },
    });
    return { quick, rules: items };
}
