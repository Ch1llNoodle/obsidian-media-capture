import { t } from './i18n';
import { serviceDefinitions } from './modules';
import type { Credential } from './types';
import { isRecord, parseJson } from './validation';
import type { App } from 'obsidian';

export function validateCredentials(value: unknown): Credential[] {
    if (!Array.isArray(value) || value.length > serviceDefinitions.length) throw invalid();
    const names = new Set<string>();
    return value.map((entry: unknown) => {
        if (!isRecord(entry) || typeof entry.name !== 'string' || typeof entry.value !== 'string'
            || Object.keys(entry).length !== 2 || !serviceDefinitions.some(service => service.id === entry.name)
            || names.has(entry.name) || /[\r\n]/.test(entry.value)) throw invalid();
        names.add(entry.name);
        return { name: entry.name, value: entry.value };
    });
}

export interface SealedCredentials {
    version: 1;
    salt: string;
    iv: string;
    ciphertext: string;
}

export const keyId = 'media-capture-sync-v1';
const invalid = () => new Error(t('凭证同步口令错误或密文损坏。'));

function encode(bytes: Uint8Array): string {
    let text = '';
    for (const byte of bytes) text += String.fromCharCode(byte);
    return btoa(text);
}

function decode(text: string): Uint8Array<ArrayBuffer> {
    return Uint8Array.from(atob(text), character => character.charCodeAt(0));
}

export function validateSealed(value: unknown): SealedCredentials {
    if (!isRecord(value) || value.version !== 1 || typeof value.salt !== 'string'
        || typeof value.iv !== 'string' || typeof value.ciphertext !== 'string'
        || Object.keys(value).length !== 4) throw invalid();
    try {
        if (decode(value.salt).length !== 16 || decode(value.iv).length !== 12 || decode(value.ciphertext).length < 16) throw invalid();
    } catch { throw invalid(); }
    return { version: 1, salt: value.salt, iv: value.iv, ciphertext: value.ciphertext };
}

async function importKey(bytes: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
    return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export class CredentialSession {
    private constructor(
        readonly salt: string,
        private readonly key: CryptoKey,
        readonly entries: Credential[],
    ) {}

    static async unlock(passphrase: string, sealed: SealedCredentials | undefined, initial: Credential[]) {
        if (typeof crypto === 'undefined' || !crypto.subtle) throw new Error(t('当前环境无法使用 Web Crypto，无法启用或解锁凭证同步。请更新系统和 Obsidian 后重试。'));
        if (!sealed && passphrase.trim().length < 12) throw new Error(t('同步口令至少需要 12 个字符。'));
        const salt = sealed ? decode(sealed.salt) : crypto.getRandomValues(new Uint8Array(16));
        const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveBits']);
        const bytes = new Uint8Array(await crypto.subtle.deriveBits(
            { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt }, material, 256));
        const key = await importKey(bytes);
        const session = sealed ? await this.decrypt(sealed, key) : new CredentialSession(encode(salt), key, validateCredentials(initial));
        return {
            session,
            remember(app: App): boolean {
                try {
                    const storage = app.secretStorage;
                    const value = session.salt + '.' + encode(bytes);
                    storage.setSecret(keyId, value);
                    return storage.getSecret(keyId) === value;
                } catch { return false; }
            },
        };
    }

    private static async decrypt(sealed: SealedCredentials, key: CryptoKey): Promise<CredentialSession> {
        try {
            const decoded = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(sealed.iv) }, key, decode(sealed.ciphertext));
            return new CredentialSession(sealed.salt, key, validateCredentials(parseJson(new TextDecoder().decode(decoded))));
        } catch { throw invalid(); }
    }

    static async restore(app: App, sealed?: SealedCredentials, previous?: CredentialSession): Promise<CredentialSession | undefined> {
        if (!sealed) return;
        try {
            if (previous?.salt === sealed.salt) return await this.decrypt(sealed, previous.key);
            const [salt, raw] = app.secretStorage.getSecret(keyId)?.split('.') ?? [];
            if (salt === sealed.salt && raw) return await this.decrypt(sealed, await importKey(decode(raw)));
        } catch { return; }
        return undefined;
    }

    async seal(entries = this.entries): Promise<{ sealed: SealedCredentials; session: CredentialSession }> {
        const next = validateCredentials(entries);
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const data = new TextEncoder().encode(JSON.stringify(next));
        const bytes = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, data);
        return {
            sealed: { version: 1, salt: this.salt, iv: encode(iv), ciphertext: encode(new Uint8Array(bytes)) },
            session: new CredentialSession(this.salt, this.key, next),
        };
    }
}
