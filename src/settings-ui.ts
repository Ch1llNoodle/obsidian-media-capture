import { Notice, PluginSettingTab, type App, type SettingDefinitionItem } from 'obsidian';
import { CaptureGuideModal } from './getting-started';
import { t } from './i18n';
import { credentialSettings } from './credential-settings';
import type { CaptureService } from './service';
import { moduleSettings } from './module-settings';
import { requiredServices } from './modules';
import { errorMessage } from './validation';
import { NoteRefreshModal } from './note-refresh-ui';

export class CaptureSettings extends PluginSettingTab {
    constructor(
        app: App,
        private readonly service: CaptureService,
        private readonly validateDouban: (cookie?: string) => Promise<string>,
        private readonly validateWeread: (apiKey?: string) => Promise<boolean>,
    ) { super(app, service.plugin); }

    override getSettingDefinitions(): SettingDefinitionItem[] {
        const refresh = () => this.update();
        const features = moduleSettings(this.service, refresh);
        const services = credentialSettings(this.service, this.validateDouban, this.validateWeread, refresh);
        if (requiredServices(this.service.config).size) {
            // Keep one shortcut on Features, with only the canonical Services page indexed.
            features.push({ type: 'page', name: t('配置服务连接'), items: services.map(row => ({ ...row, searchable: false })) });
        }
        return [{
            type: 'group', heading: 'Media Capture',
            extraButtons: [button => button.setIcon('help-circle').setTooltip(t('打开使用指南'))
                .onClick(() => new CaptureGuideModal(this.service, refresh).open())],
            items: [
                { type: 'page', name: t('功能'), items: features },
                { type: 'page', name: t('服务连接'), items: services },
                { type: 'page', name: t('维护'), items: this.maintenance() },
            ],
        }];
    }

    private maintenance(): SettingDefinitionItem[] {
        const service = this.service;
        const config = service.config;
        if (!config.modules.media) return [{ name: t('已启用的功能没有维护操作。'), searchable: false }];
        return [{
            type: 'group', heading: t('封面维护'),
            items: [{
                name: t('启动时补全封面'), desc: t('在打开笔记库后检查并补全缺失封面。'),
                render: row => {
                    row.setDisabled(!config.downloadCovers).addToggle(component => component.setValue(config.repairOnStartup)
                        .setDisabled(!config.downloadCovers).onChange(async value => {
                            try { await service.updateSettings(() => ({ repairOnStartup: value })); }
                            catch (error) { component.setValue(service.config.repairOnStartup); new Notice(errorMessage(error)); }
                        }));
                },
            }, {
                name: t('补全缺失封面'), desc: t('检查播客与视频清单，下载缺失的封面。'), aliases: [t('补全封面')],
                render: row => {
                    row.addButton(button => button.setButtonText(t('补全封面')).setDisabled(!config.downloadCovers).onClick(async () => {
                        button.setDisabled(true);
                        try { await service.repairCovers(); }
                        catch (error) { new Notice(errorMessage(error)); }
                        finally { button.setDisabled(!service.config.downloadCovers); }
                    }));
                },
            }],
        }, {
            type: 'group', heading: t('模板更新'),
            items: [{
                name: t('将模板应用到已有记录'), aliases: [t('模板更新'), t('预览并选择')],
                desc: t('预览并选择要更新的记录。新建规则重写整个文件；追加规则更新管理区域。更新前保存完整备份。'),
                render: row => { row.addButton(button => button.setButtonText(t('预览并选择')).onClick(() => new NoteRefreshModal(service).open())); },
            }],
        }];
    }
}
