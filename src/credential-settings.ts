import { t } from './i18n';
import { Setting, Notice, type App } from 'obsidian';
import type { SettingsAccess } from './types';
import { requiredServices, serviceDefinitions } from './modules';
import { errorMessage } from './validation';
import { DoubanLoginModal } from './douban-login-modal';
import { WereadLoginModal } from './weread-login-modal';

export function renderCredentials(
    container: HTMLElement,
    app: App,
    service: SettingsAccess,
    validateDouban: (cookie?: string) => Promise<string>,
    validateWeread: (apiKey?: string) => Promise<boolean>,
    refresh: () => void,
): void {
    const required = requiredServices(service.config);
    if (!required.size) {
        container.createEl('p', { cls: 'media-settings-note', text: t('已启用的功能无需服务凭证。') });
        return;
    }
    let queue: Promise<void> = Promise.resolve();
    for (const source of serviceDefinitions.filter(source => required.has(source.id))) {
        const row = new Setting(container).setName(t(source.name)).setDesc(t(source.description));
        row.settingEl.classList.add('media-settings-service');
        if (source.id === 'doubanCookie') {
            const loggedIn = Boolean(service.config.credentials.find(entry => entry.name === 'doubanCookie')?.value);
            row.setDesc(t(loggedIn ? '已登录豆瓣账号。用于同步收藏和导入链接。' : '使用豆瓣 App 扫码登录，用于同步收藏和导入链接。'));
            row.addButton(button => button.setButtonText(t(loggedIn ? '重新登录' : '扫码登录')).setCta().onClick(() => {
                new DoubanLoginModal(app, {
                    validate: cookie => validateDouban(cookie),
                    save: async cookie => {
                        await queue;
                        const credentials = service.config.credentials.filter(entry => entry.name !== 'doubanCookie');
                        credentials.push({ name: 'doubanCookie', value: cookie });
                        await service.saveSettings({ ...service.config, credentials });
                    },
                    onSuccess: refresh,
                }).open();
            }));
            if (loggedIn) {
                row.addButton(button => button.setButtonText(t('校验登录状态')).onClick(async () => {
                    button.setDisabled(true);
                    try { await queue; await validateDouban(); new Notice(t('豆瓣登录有效。')); }
                    catch (error) { new Notice(errorMessage(error)); }
                    finally { button.setDisabled(false); }
                }));
                row.addButton(button => button.setButtonText(t('退出登录')).onClick(async () => {
                    button.setDisabled(true);
                    try {
                        await queue;
                        const credentials = service.config.credentials.filter(entry => entry.name !== 'doubanCookie');
                        await service.saveSettings({ ...service.config, credentials });
                        new Notice(t('已退出豆瓣登录。'));
                        refresh();
                    } catch (error) {
                        new Notice(errorMessage(error));
                        button.setDisabled(false);
                    }
                }));
            }
            continue;
        }
        if (source.id === 'wereadApiKey') {
            const hasKey = Boolean(service.config.credentials.find(entry => entry.name === 'wereadApiKey')?.value);
            row.addButton(button => {
                button.setButtonText(t(hasKey ? '重新扫码' : '扫码获取'));
                if (!hasKey) button.setCta();
                button.onClick(() => {
                    new WereadLoginModal(app, {
                        validate: apiKey => validateWeread(apiKey),
                        save: async apiKey => {
                            await queue;
                            const credentials = service.config.credentials.filter(entry => entry.name !== 'wereadApiKey');
                            credentials.push({ name: 'wereadApiKey', value: apiKey });
                            await service.saveSettings({ ...service.config, credentials });
                        },
                        onSuccess: refresh,
                    }).open();
                });
            });
            if (hasKey) {
                row.addButton(button => button.setButtonText(t('校验 Key')).onClick(async () => {
                    button.setDisabled(true);
                    try { await queue; await validateWeread(); new Notice(t('微信读书 API Key 有效。')); }
                    catch (error) { new Notice(errorMessage(error)); }
                    finally { button.setDisabled(false); }
                }));
            }
        }
        row.addText(component => {
            const current = (): string => service.config.credentials.find(entry => entry.name === source.id)?.value ?? '';
            component.setValue(current()).setPlaceholder(t('未填写'));
            component.inputEl.type = 'password';
            component.inputEl.autocomplete = 'off';
            component.inputEl.setAttribute('aria-label', t(source.name) + ' · ' + t('凭证值'));
            component.inputEl.addEventListener('change', () => {
                const value = component.getValue();
                const work = queue.then(async () => {
                    const credentials = service.config.credentials.filter(entry => entry.name !== source.id);
                    if (value) credentials.push({ name: source.id, value });
                    await service.saveSettings({ ...service.config, credentials });
                });
                queue = work.catch(error => { component.setValue(current()); new Notice(errorMessage(error)); });
            });
            row.addExtraButton(button => button.setIcon('eye').setTooltip(t('显示凭证')).onClick(() => {
                const showing = component.inputEl.type === 'password';
                component.inputEl.type = showing ? 'text' : 'password';
                button.setIcon(showing ? 'eye-off' : 'eye').setTooltip(t(showing ? '隐藏凭证' : '显示凭证'));
            }));
        });
    }
    container.createEl('p', { cls: 'media-settings-note', text: t('只显示已启用功能使用的服务。关闭功能会保留已填写的凭证。') });
}
