import { Modal, Notice, type App } from 'obsidian';
import {
    NETEASE_QR_MAX_POLLS,
    NETEASE_QR_POLL_INTERVAL_MS,
    pollNeteaseQrLogin,
    safeNeteaseError,
    startNeteaseQrLogin,
    type NeteaseQrPollResult,
    type NeteaseQrSession,
} from './netease-auth';
import type { NeteaseAccountInfo } from './netease-client';
import { t } from './i18n';

export interface NeteaseLoginOptions {
    validate: (cookie: string) => Promise<NeteaseAccountInfo>;
    save: (cookie: string) => Promise<void>;
    onSuccess: () => void;
    start?: () => Promise<NeteaseQrSession>;
    poll?: (session: NeteaseQrSession) => Promise<NeteaseQrPollResult>;
    pollIntervalMs?: number;
    maxPolls?: number;
}

export class NeteaseLoginModal extends Modal {
    private readonly startQr: () => Promise<NeteaseQrSession>;
    private readonly pollQr: (session: NeteaseQrSession) => Promise<NeteaseQrPollResult>;
    private readonly pollIntervalMs: number;
    private readonly maxPolls: number;
    private sessionId = 0;
    private closed = false;
    private pollTimer: number | null = null;
    private pollCount = 0;
    private consecutiveErrors = 0;
    private polling = false;
    private session: NeteaseQrSession | null = null;
    private qrFrame!: HTMLDivElement;
    private qrImage!: HTMLImageElement;
    private statusEl!: HTMLParagraphElement;
    private refreshButton!: HTMLButtonElement;

    constructor(app: App, private readonly options: NeteaseLoginOptions) {
        super(app);
        this.startQr = options.start ?? (() => startNeteaseQrLogin());
        this.pollQr = options.poll ?? (session => pollNeteaseQrLogin(session));
        this.pollIntervalMs = options.pollIntervalMs ?? NETEASE_QR_POLL_INTERVAL_MS;
        this.maxPolls = options.maxPolls ?? NETEASE_QR_MAX_POLLS;
    }

    override onOpen(): void {
        this.closed = false;
        this.modalEl?.addClass?.('media-douban-login-modal');
        const { contentEl } = this;
        contentEl.empty();
        contentEl.addClass('media-douban-login');
        contentEl.createEl('h3', { text: t('网易云音乐扫码登录') });
        contentEl.createEl('p', { cls: 'media-douban-login-hint', text: t('使用网易云音乐 App 扫描下方二维码并确认登录。') });

        this.qrFrame = contentEl.createDiv({ cls: 'media-douban-qr-frame' });
        this.qrFrame.hidden = true;
        this.qrImage = this.qrFrame.createEl('img', {
            cls: 'media-douban-qr-image',
            attr: { alt: t('网易云音乐扫码登录') },
        });

        this.statusEl = contentEl.createEl('p', {
            cls: 'media-capture-message media-douban-login-status',
            attr: { role: 'status', 'aria-live': 'polite' },
        });

        const actions = contentEl.createDiv({ cls: 'media-capture-actions' });
        this.refreshButton = actions.createEl('button', { text: t('刷新二维码'), attr: { type: 'button' } });
        this.refreshButton.addEventListener('click', () => { void this.loadQrCode(); });
        const cancelButton = actions.createEl('button', { text: t('取消'), attr: { type: 'button' } });
        cancelButton.addEventListener('click', () => this.close());

        void this.loadQrCode();
    }

    override onClose(): void {
        this.closed = true;
        this.sessionId++;
        this.stopPolling();
        this.session = null;
        this.contentEl.empty();
    }

    async loadQrCode(): Promise<void> {
        this.stopPolling();
        const id = ++this.sessionId;
        this.session = null;
        this.pollCount = 0;
        this.consecutiveErrors = 0;
        this.polling = false;
        this.qrFrame.hidden = true;
        this.refreshButton.disabled = true;
        this.setStatus(t('正在获取二维码…'));

        try {
            const session = await this.startQr();
            if (this.closed || id !== this.sessionId) return;
            this.session = session;
            this.qrImage.src = session.qrImageSrc;
            this.qrFrame.hidden = false;
            this.setStatus(t('请使用网易云音乐 App 扫描二维码。'));
            this.schedulePoll(id);
        } catch (error) {
            if (this.closed || id !== this.sessionId) return;
            this.setStatus(safeNeteaseError(error) || t('无法加载网易云音乐登录二维码，请稍后重试。'), true);
        } finally {
            if (!this.closed && id === this.sessionId) {
                this.refreshButton.disabled = false;
            }
        }
    }

    private schedulePoll(id: number): void {
        if (this.closed || id !== this.sessionId || !this.session) return;
        this.pollTimer = window.setTimeout(() => { void this.pollOnce(id); }, this.pollIntervalMs);
    }

    private async pollOnce(id: number): Promise<void> {
        if (this.closed || id !== this.sessionId || !this.session || this.polling) return;
        if (++this.pollCount > this.maxPolls) {
            this.setStatus(t('二维码已过期，请刷新后重试。'), true);
            return;
        }

        this.polling = true;
        let continuePolling = false;
        try {
            const result = await this.pollQr(this.session);
            if (this.closed || id !== this.sessionId) return;
            this.consecutiveErrors = 0;
            if (result.state === 'pending') {
                this.setStatus(t('请使用网易云音乐 App 扫描二维码。'));
                continuePolling = true;
            } else if (result.state === 'scanned') {
                this.setStatus(result.nickname
                    ? t('已扫码（{0}），请在手机上确认登录。', result.nickname)
                    : t('已扫码，请在手机上确认登录。'));
                continuePolling = true;
            } else if (result.state === 'expired') {
                this.setStatus(t('二维码已过期，请刷新后重试。'), true);
            } else if (result.state === 'confirmed') {
                await this.finishLogin(id, result.cookie);
            }
        } catch (error) {
            if (this.closed || id !== this.sessionId) return;
            this.consecutiveErrors++;
            if (this.consecutiveErrors >= 3) {
                this.setStatus(safeNeteaseError(error) || t('登录状态查询失败，请刷新二维码后重试。'), true);
            } else {
                continuePolling = true;
            }
        } finally {
            this.polling = false;
            if (continuePolling && !this.closed && id === this.sessionId) {
                this.schedulePoll(id);
            }
        }
    }

    private async finishLogin(id: number, cookie: string): Promise<void> {
        this.refreshButton.disabled = true;
        this.setStatus(t('正在校验登录状态…'));
        try {
            const account = await this.options.validate(cookie);
            if (this.closed || id !== this.sessionId) return;
            await this.options.save(cookie);
            if (this.closed || id !== this.sessionId) return;
            const message = account.nickname
                ? t('网易云音乐登录成功：{0}', account.nickname)
                : t('网易云音乐登录成功。');
            this.setStatus(message);
            new Notice(message);
            this.close();
            this.options.onSuccess();
        } catch (error) {
            if (this.closed || id !== this.sessionId) return;
            this.refreshButton.disabled = false;
            this.setStatus(safeNeteaseError(error) || t('网易云音乐登录校验失败，请刷新二维码后重试。'), true);
        }
    }

    private stopPolling(): void {
        if (this.pollTimer !== null) {
            window.clearTimeout(this.pollTimer);
            this.pollTimer = null;
        }
    }

    private setStatus(text: string, isError = false): void {
        if (this.closed) return;
        this.statusEl.textContent = text;
        this.statusEl.classList?.toggle?.('is-error', isError);
    }
}
