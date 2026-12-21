import { Notice, type SettingDefinition, type SettingDefinitionItem, type SettingGroupItem } from 'obsidian';
import { t } from './i18n';
import type { CaptureService } from './service';
import type { TextSettingKey, ToggleSettingKey } from './types';
import { moduleDefinitions, dailySourceDefinitions, serviceDefinitions } from './modules';
import { ruleSettings } from './rule-settings';
import { recommendationKinds, recommendationNames } from './recommendations';
import { errorMessage } from './validation';

export function moduleSettings(service: CaptureService, refresh: () => void) {
    const config = service.config;
    // These edits use the same validated, serialized writes as the rest of the plugin.
    const text = (key: TextSettingKey, name: string, description: string, disabled = false): SettingDefinition => ({
        name: t(name), desc: t(description),
        render: row => {
            row.setDisabled(disabled).addText(component => {
                component.setValue(service.config[key]).setDisabled(disabled);
                component.inputEl.addEventListener('change', () => {
                    const value = component.getValue();
                    void service.updateSettings(() => ({ [key]: value })).catch(error => {
                        component.setValue(service.config[key]); new Notice(errorMessage(error));
                    });
                });
            });
        },
    });
    const toggle = (key: ToggleSettingKey, name: string, description: string): SettingDefinition => ({
        name: t(name), desc: t(description),
        render: row => {
            row.addToggle(component => component.setValue(config[key]).onChange(async value => {
                try { await service.updateSettings(() => ({ [key]: value })); refresh(); }
                catch (error) { component.setValue(service.config[key]); new Notice(errorMessage(error)); }
            }));
        },
    });
    const groups: SettingDefinitionItem[] = [];
    const optional: SettingDefinitionItem[] = [];
    const switches: SettingGroupItem[] = [];
    let media!: SettingDefinition;
    let rules: SettingGroupItem[] = [];
    for (const module of moduleDefinitions) {
        const { id, services } = module;
        const aliases = serviceDefinitions.filter(source => services.some(key => key === source.id)).map(source => t(source.name));
        const feature: SettingDefinition = {
            name: t(module.name), desc: t(module.description), aliases: config.modules[id] ? [] : aliases,
            render: row => {
                row.addToggle(component => component.setValue(config.modules[id]).onChange(async value => {
                    try {
                        await service.updateSettings(current => ({ modules: { ...current.modules, [id]: value } }));
                        refresh();
                    } catch (error) { component.setValue(service.config.modules[id]); new Notice(errorMessage(error)); }
                }));
            },
        };
        if (id === 'media') media = feature;
        else switches.push(feature);
        if (!config.modules[id]) continue;
        if (id === 'media') {
            const layout = ruleSettings(service, refresh);
            rules = layout.rules;
            groups.push(
                { type: 'group', heading: t('保存方式'), items: [
                    ...layout.quick,
                    text('videoCatalogPath', '视频清单', '视频的一行记录单独写入此文件，复用集中清单的标题与模板。'),
                    toggle('playbackIntegration', '在 Obsidian 中播放', '需要已配置的兼容播放器，平台链接始终保留。'),
                ] },
                { type: 'group', heading: t('封面'), items: [
                    toggle('downloadCovers', '保存本地封面', '开启后保存封面到本地，重复采集时复用已有图片。'),
                    text('imageFolder', '封面目录', '播客与视频采集共用的本地封面目录。', !config.downloadCovers),
                ] },
                { type: 'group', heading: t('媒体与日记'), items: [
                    toggle('dailyIntegration', '写入日记属性', '将听过或看过的记录链接写入对应日期的现有日记。'),
                    text('dailyFolder', '日记目录', '此目录及子目录中的日记文件名使用 YYYY-MM-DD。', !config.dailyIntegration),
                    text('dailyProperty', '日记属性', '保存媒体记录链接的列表属性名称。', !config.dailyIntegration),
                ] },
                { type: 'page', name: t('作品关联'), items: recommendationKinds.map(kind =>
                    text(`${kind}Path`, recommendationNames[kind], '用于从播客记录关联已有作品。')) },
            );
        }
        if (id === 'reading' || (id === 'douban' && !config.modules.reading)) optional.push({ type: 'group', heading: t(module.name), items: [
            toggle('stripBookEditionSuffix', '自动移除书名版本后缀', '同步微信读书与豆瓣图书时，自动去掉末尾如（全三册）、（精装版）等版本括号后缀。'),
            toggle('includeBookCredits', '获取图书作者与译者', '同步微信读书与豆瓣图书时，返回作者及译者信息（供读书笔记属性自动补全）。'),
        ] });
        if (id === 'tasks') optional.push({ type: 'group', heading: t(module.name), items: [
            text('taskLogHeading', '任务记录标题', '写入完成记录的 Markdown 标题，例如 ## 📝 Notes。'),
        ] });
        if (id === 'daily') optional.push({
            type: 'group', heading: t(module.name),
            items: dailySourceDefinitions.map((source): SettingDefinition => ({
                name: t(source.name), aliases: [t(source.label)],
                render: row => {
                    row.addDropdown(component => component.addOptions({ none: t('不使用'), [source.provider]: t(source.label) })
                        .setValue(config.dailySources[source.id]).onChange(async value => {
                            try {
                                await service.updateSettings(current => ({ dailySources: { ...current.dailySources, [source.id]: value } }));
                                refresh();
                            } catch (error) { component.setValue(service.config.dailySources[source.id]); new Notice(errorMessage(error)); }
                        }));
                },
            })),
        });
    }
    if (rules.length) groups.push({ type: 'group', heading: t('写入规则'), items: rules });
    groups.push({ type: 'group', heading: t('功能'), items: switches }, ...optional);
    return { media, groups };
}
