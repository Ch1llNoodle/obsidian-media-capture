import { t } from './i18n';
import { Modal, Setting, Notice, type App, type SettingDefinition } from 'obsidian';
import type { CaptureService } from './service';
import { requiredServices, serviceDefinitions } from './modules';
import { errorMessage } from './validation';
import { DoubanLoginModal } from './douban-login-modal';
import { WereadLoginModal } from './weread-login-modal';
import { NeteaseLoginModal } from './netease-login-modal';
import type { NeteaseAccountInfo } from './netease-client';

class SyncPassphraseModal extends Modal {
    constructor(app: App, private readonly service: CaptureService, private readonly refresh: () => void) { super(app); }
    override onOpen(): void {
        const setup = !this.service.config.credentialSync;
        const action = setup ? t('启用加密同步') : t('解锁凭证');
        this.contentEl.createEl('h3', { text: action });
        this.contentEl.createEl('p', { text: setup
            ? t('加密所有已保存的凭证，包括已关闭功能的凭证。请保存好口令，其他设备首次解锁时需要它。')
            : t('请输入首次启用同步时设置的口令。') });
        this.contentEl.createEl('p', { text: t('同步成功后会清除本机单独保存的凭证。解锁前请备份此设备上的独有凭证。') });
        const input = (label: string): HTMLInputElement => {
            let field!: HTMLInputElement;
            new Setting(this.contentEl).setName(label).addText(text => {
                field = text.inputEl;
                field.type = 'password';
                field.autocomplete = setup ? 'new-password' : 'current-password';
                field.setAttribute('aria-label', label);
            });
            return field;
        };
        const password = input(t('同步口令'));
        const confirm = setup ? input(t('确认口令')) : undefined;
        new Setting(this.contentEl).addButton(button => button.setButtonText(action).setCta().onClick(async () => {
            if (confirm && confirm.value !== password.value) { new Notice(t('两次输入的口令不一致。')); return; }
            if (setup !== !this.service.config.credentialSync) { this.close(); this.refresh(); return; }
            button.setDisabled(true);
            try {
                const remembered = await this.service.unlockCredentials(password.value);
                if (!remembered) new Notice(t('本机无法记住密钥，重启插件后需再次解锁。'));
                this.close();
                this.refresh();
            } catch (error) {
                if (setup && this.service.config.credentialSync) { this.close(); this.refresh(); }
                else button.setDisabled(false);
                new Notice(errorMessage(error));
            }
        }));
        password.focus();
    }
    override onClose(): void { this.contentEl.empty(); }
}

export function credentialSettings(
    service: CaptureService,
    validateDouban: (cookie?: string) => Promise<string>,
    validateWeread: (apiKey?: string) => Promise<boolean>,
    validateNetease: (cookie?: string) => Promise<NeteaseAccountInfo>,
    refresh: () => void,
): SettingDefinition[] {
    const { app } = service;
    if (service.credentialsMissing) return [{ name: t('凭证同步'), desc: t('收到缺少加密凭证的设置，已跳过。请从已启用加密同步的设备恢复 data.json。') }];
    const synced = Boolean(service.config.credentialSync);
    const locked = service.credentialsLocked;
    const required = requiredServices(service.config);
    const sources = serviceDefinitions.filter(source => required.has(source.id));
    const action = synced ? t('解锁凭证') : t('启用加密同步');
    const settings: SettingDefinition[] = [{
        name: t('凭证同步'),
        aliases: [t('同步口令'), t('启用加密同步'), ...(locked ? [action, ...sources.map(source => t(source.name))] : [])],
        desc: locked ? t('请在服务连接中解锁同步凭证。') : synced
            ? t('凭证已解锁。修改或清除凭证会随 data.json 同步到其他设备。')
            : t('将凭证加密后随插件设置同步。每台设备使用同一口令解锁。'),
        render: row => {
            if (!synced || locked) row.addButton(button => button.setButtonText(action).onClick(() => {
                new SyncPassphraseModal(app, service, refresh).open();
            }));
        },
    }];
    if (locked) return settings;
    if (!sources.length) return [...settings, { name: t('已启用的功能无需服务凭证。'), searchable: false }];
    if (!synced) settings.push({ name: t('未启用同步时，新凭证仅保存在本机。'), searchable: false });
    // Search registration must neither read secrets nor put their values in the index.
    for (const source of sources) {
        const aliases = source.id === 'doubanCookie' ? ['Douban', t('扫码登录'), t('校验登录状态'), t('退出登录')]
            : source.id === 'neteaseCookie' ? ['NetEase', 'Music', t('扫码登录'), t('校验登录状态'), t('退出登录')]
            : source.id === 'wereadApiKey' ? ['WeRead', t('扫码获取'), t('校验 Key')] : [];
        settings.push({ name: t(source.name), desc: t(source.description), aliases, render: row => {
            row.settingEl.classList.add('media-settings-service');
            const current = (): string => service.getCredential(source.id);
            if (source.id === 'doubanCookie') {
                row.settingEl.classList.add('media-settings-service-actions');
                const loggedIn = Boolean(current());
                row.setDesc(t(loggedIn ? '已登录豆瓣账号。用于同步收藏和导入链接。' : '使用豆瓣 App 扫码登录，用于同步收藏和导入链接。'));
                row.addButton(button => button.setButtonText(t(loggedIn ? '重新登录' : '扫码登录')).setCta().onClick(() => {
                    new DoubanLoginModal(app, {
                        validate: cookie => validateDouban(cookie),
                        save: cookie => service.setCredential('doubanCookie', cookie),
                        onSuccess: refresh,
                    }).open();
                }));
                if (loggedIn) {
                    row.addButton(button => button.setButtonText(t('校验登录状态')).onClick(async () => {
                        button.setDisabled(true);
                        try { await service.dataQueue; await validateDouban(); new Notice(t('豆瓣登录有效。')); }
                        catch (error) { new Notice(errorMessage(error)); }
                        finally { button.setDisabled(false); }
                    }));
                    row.addButton(button => button.setButtonText(t('退出登录')).onClick(async () => {
                        button.setDisabled(true);
                        try {
                            await service.setCredential('doubanCookie', '');
                            new Notice(t('已退出豆瓣登录。'));
                            refresh();
                        } catch (error) {
                            new Notice(errorMessage(error));
                            button.setDisabled(false);
                        }
                    }));
                }
                return;
            }
            if (source.id === 'neteaseCookie') {
                row.settingEl.classList.add('media-settings-service-actions');
                const loggedIn = Boolean(current());
                row.setDesc(t(loggedIn
                    ? '已登录网易云音乐账号。用于获取歌曲信息与播放流。'
                    : '使用网易云音乐 App 扫码登录，用于获取歌曲信息与播放流。'));
                row.addButton(button => button.setButtonText(t(loggedIn ? '重新登录' : '扫码登录')).setCta().onClick(() => {
                    new NeteaseLoginModal(app, {
                        validate: cookie => validateNetease(cookie),
                        save: cookie => service.setCredential('neteaseCookie', cookie),
                        onSuccess: refresh,
                    }).open();
                }));
                if (loggedIn) {
                    row.addButton(button => button.setButtonText(t('校验登录状态')).onClick(async () => {
                        button.setDisabled(true);
                        try {
                            await service.dataQueue;
                            const account = await validateNetease();
                            const message = account.nickname
                                ? (account.isVip ? t('网易云音乐登录有效：{0}（VIP）', account.nickname) : t('网易云音乐登录有效：{0}', account.nickname))
                                : t('网易云音乐登录有效。');
                            new Notice(message);
                        } catch (error) { new Notice(errorMessage(error)); }
                        finally { button.setDisabled(false); }
                    }));
                    row.addButton(button => button.setButtonText(t('退出登录')).onClick(async () => {
                        button.setDisabled(true);
                        try {
                            await service.setCredential('neteaseCookie', '');
                            new Notice(t('已退出网易云音乐登录。'));
                            refresh();
                        } catch (error) {
                            new Notice(errorMessage(error));
                            button.setDisabled(false);
                        }
                    }));
                }
                return;
            }
            if (source.id === 'wereadApiKey') {
                const hasKey = Boolean(current());
                row.addButton(button => {
                    button.setButtonText(t(hasKey ? '重新扫码' : '扫码获取'));
                    if (!hasKey) button.setCta();
                    button.onClick(() => {
                        new WereadLoginModal(app, {
                            validate: apiKey => validateWeread(apiKey),
                            save: apiKey => service.setCredential('wereadApiKey', apiKey),
                            onSuccess: refresh,
                        }).open();
                    });
                });
                if (hasKey) {
                    row.addButton(button => button.setButtonText(t('校验 Key')).onClick(async () => {
                        button.setDisabled(true);
                        try { await service.dataQueue; await validateWeread(); new Notice(t('微信读书 API Key 有效。')); }
                        catch (error) { new Notice(errorMessage(error)); }
                        finally { button.setDisabled(false); }
                    }));
                }
            }
            row.addText(component => {
                component.setValue(current()).setPlaceholder(t('未填写'));
                component.inputEl.type = 'password';
                component.inputEl.autocomplete = 'off';
                component.inputEl.setAttribute('aria-label', t(source.name) + ' · ' + t('凭证值'));
                component.inputEl.addEventListener('change', () => {
                    const value = component.getValue();
                    void service.setCredential(source.id, value).then(() => {
                        if (source.id === 'wereadApiKey') refresh();
                    }).catch(error => { component.setValue(service.credentialsLocked ? '' : current()); new Notice(errorMessage(error)); });
                });
                row.addExtraButton(button => button.setIcon('eye').setTooltip(t('显示凭证')).onClick(() => {
                    const showing = component.inputEl.type === 'password';
                    component.inputEl.type = showing ? 'text' : 'password';
                    button.setIcon(showing ? 'eye-off' : 'eye').setTooltip(t(showing ? '隐藏凭证' : '显示凭证'));
                }));
            });
        } });
    }
    settings.push({ name: t('只显示已启用功能使用的服务。关闭功能会保留已填写的凭证。'), searchable: false });
    return settings;
}
