import { Modal, Notice, type App } from 'obsidian';
import {
    exchangeWereadApiKey,
    pollWereadQrLogin,
    safeWereadQrError,
    startWereadQrLogin,
    type WereadConfirmedAuth,
    type WereadQrPollResult,
    type WereadQrSession,
} from './weread-auth';
import { t } from './i18n';

export interface WereadLoginOptions {
    validate: (apiKey: string) => Promise<boolean>;
    save: (apiKey: string) => Promise<void>;
    onSuccess: () => void;
    start?: () => Promise<WereadQrSession>;
    poll?: (session: WereadQrSession, otp?: string) => Promise<WereadQrPollResult>;
    exchange?: (auth: WereadConfirmedAuth) => Promise<string>;
    maxPolls?: number;
}

const DEFAULT_MAX_POLLS = 6;

export class WereadLoginModal extends Modal {
    private readonly startQr: () => Promise<WereadQrSession>;
    private readonly pollQr: (session: WereadQrSession, otp?: string) => Promise<WereadQrPollResult>;
    private readonly exchangeKey: (auth: WereadConfirmedAuth) => Promise<string>;
    private readonly maxPolls: number;
    private sessionId = 0;
    private closed = false;
    private pollCount = 0;
    private polling = false;
    private session: WereadQrSession | null = null;
    private qrFrame!: HTMLDivElement;
    private qrImage!: HTMLImageElement;
    private otpRow!: HTMLDivElement;
    private otpInput!: HTMLInputElement;
    private otpButton!: HTMLButtonElement;
    private statusEl!: HTMLParagraphElement;
    private refreshButton!: HTMLButtonElement;

    constructor(app: App, private readonly options: WereadLoginOptions) {
        super(app);
        this.startQr = options.start ?? (() => startWereadQrLogin());
        this.pollQr = options.poll ?? ((session, otp) => pollWereadQrLogin(session, otp));
        this.exchangeKey = options.exchange ?? (auth => exchangeWereadApiKey(auth));
        this.maxPolls = options.maxPolls ?? DEFAULT_MAX_POLLS;
    }

    override onOpen(): void {
        this.closed = false;
        this.modalEl?.addClass?.('media-douban-login-modal');
        const { contentEl } = this;
        contentEl.empty();
        contentEl.addClass('media-douban-login');
        contentEl.createEl('h3', { text: t('微信读书扫码获取 Key') });
        contentEl.createEl('p', { cls: 'media-douban-login-hint', text: t('使用微信扫一扫下方二维码并确认登录，自动获取 API Key。') });

        this.qrFrame = contentEl.createDiv({ cls: 'media-douban-qr-frame' });
        this.qrFrame.hidden = true;
        this.qrImage = this.qrFrame.createEl('img', {
            cls: 'media-douban-qr-image',
            attr: { alt: t('微信读书扫码获取 Key') },
        });

        this.otpRow = contentEl.createDiv({ cls: 'media-weread-otp-row' });
        this.otpRow.hidden = true;
        this.otpInput = this.otpRow.createEl('input', {
            cls: 'media-weread-otp-input',
            attr: { type: 'text', inputmode: 'numeric', maxlength: '8', placeholder: t('输入 4 位验证码'), autocomplete: 'one-time-code' },
        });
        this.otpButton = this.otpRow.createEl('button', {
            text: t('提交验证码'),
            cls: 'mod-cta',
            attr: { type: 'button' },
        });
        this.otpButton.addEventListener('click', () => { void this.submitOtp(); });
        this.otpInput.addEventListener('keydown', (event: KeyboardEvent) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                void this.submitOtp();
            }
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
        this.session = null;
        this.contentEl.empty();
    }

    async loadQrCode(): Promise<void> {
        const id = ++this.sessionId;
        this.session = null;
        this.pollCount = 0;
        this.polling = false;
        this.qrFrame.hidden = true;
        this.otpRow.hidden = true;
        this.otpInput.value = '';
        this.refreshButton.disabled = true;
        this.setStatus(t('正在获取二维码…'));

        try {
            const session = await this.startQr();
            if (this.closed || id !== this.sessionId) return;
            this.session = session;
            this.qrImage.src = session.qrImageSrc;
            this.qrFrame.hidden = false;
            this.refreshButton.disabled = false;
            this.setStatus(t('请使用微信扫描二维码。'));
            void this.waitForLogin(id, '');
        } catch (error) {
            if (this.closed || id !== this.sessionId) return;
            this.refreshButton.disabled = false;
            this.setStatus(safeWereadQrError(error) || t('无法加载微信读书登录二维码，请稍后重试。'), true);
        }
    }

    async submitOtp(): Promise<void> {
        const otp = this.otpInput.value.trim();
        if (!otp || this.closed || !this.session || this.polling) return;
        this.otpButton.disabled = true;
        this.setStatus(t('正在校验验证码…'));
        await this.waitForLogin(this.sessionId, otp);
        if (!this.closed) this.otpButton.disabled = false;
    }

    private async waitForLogin(id: number, otp: string): Promise<void> {
        if (this.closed || id !== this.sessionId || !this.session || this.polling) return;
        this.polling = true;
        try {
            let currentOtp = otp;
            while (!this.closed && id === this.sessionId && this.session) {
                if (++this.pollCount > this.maxPolls) {
                    this.setStatus(t('二维码已过期，请刷新后重试。'), true);
                    return;
                }
                const result = await this.pollQr(this.session, currentOtp);
                if (this.closed || id !== this.sessionId) return;
                currentOtp = '';

                if (result.state === 'confirmed') {
                    await this.finishLogin(id, result.auth);
                    return;
                }
                if (result.state === 'need_otp') {
                    this.qrFrame.hidden = true;
                    this.otpRow.hidden = false;
                    this.otpInput.value = '';
                    this.otpInput.focus();
                    this.setStatus(t('请输入微信中显示的验证码。'));
                    return;
                }
                if (result.state === 'otp_invalid') {
                    this.qrFrame.hidden = true;
                    this.otpRow.hidden = false;
                    this.otpInput.value = '';
                    this.otpInput.focus();
                    this.setStatus(t('验证码不正确，请重新输入。'), true);
                    return;
                }
                if (result.state === 'otp_expired') {
                    this.otpRow.hidden = true;
                    this.setStatus(t('验证码已失效，请刷新二维码重试。'), true);
                    return;
                }
                if (result.state === 'expired') {
                    this.otpRow.hidden = true;
                    this.setStatus(t('二维码已过期，请刷新后重试。'), true);
                    return;
                }
            }
        } catch (error) {
            if (this.closed || id !== this.sessionId) return;
            this.setStatus(safeWereadQrError(error) || t('登录状态查询失败，请刷新二维码后重试。'), true);
        } finally {
            this.polling = false;
        }
    }

    private async finishLogin(id: number, auth: WereadConfirmedAuth): Promise<void> {
        this.refreshButton.disabled = true;
        this.otpRow.hidden = true;
        this.setStatus(t('正在获取微信读书 API Key…'));
        try {
            const apiKey = await this.exchangeKey(auth);
            if (this.closed || id !== this.sessionId) return;
            this.setStatus(t('正在校验 API Key…'));
            await this.options.validate(apiKey);
            if (this.closed || id !== this.sessionId) return;
            await this.options.save(apiKey);
            if (this.closed || id !== this.sessionId) return;
            this.setStatus(t('微信读书 API Key 获取成功。'));
            new Notice(t('微信读书 API Key 获取成功。'));
            this.close();
            this.options.onSuccess();
        } catch (error) {
            if (this.closed || id !== this.sessionId) return;
            this.refreshButton.disabled = false;
            this.setStatus(safeWereadQrError(error) || t('未能自动获取微信读书 API Key，请刷新重试或手动填写。'), true);
        }
    }

    private setStatus(text: string, isError = false): void {
        if (this.closed) return;
        this.statusEl.textContent = text;
        this.statusEl.classList?.toggle?.('is-error', isError);
    }
}
