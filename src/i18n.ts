import { getLanguage } from 'obsidian';
import { en } from './locales/en';
import { fr } from './locales/fr';
import { ja } from './locales/ja';
import { de } from './locales/de';

export type Locale = 'zh' | 'en' | 'fr' | 'ja' | 'de';

const CATALOGS: Record<Exclude<Locale, 'zh'>, Readonly<Record<string, string>>> = {
    en,
    fr,
    ja,
    de,
};

export function resolveLocale(language: string): Locale {
    const base = language.toLowerCase().split(/[-_]/)[0];
    return base === 'zh' || base === 'fr' || base === 'ja' || base === 'de' ? base : 'en';
}

/** Source messages are catalog keys; substitution never translates user content. */
export function translate(language: string, key: string, ...values: unknown[]): string {
    const locale = resolveLocale(language);
    const messages = locale === 'zh' ? null : CATALOGS[locale];
    const message = !messages || !Object.prototype.hasOwnProperty.call(messages, key) ? key : messages[key]!;
    return message.replace(/\{(\d+)\}/g, (placeholder: string, index: string) =>
        Number(index) < values.length ? String(values[Number(index)]) : placeholder);
}

export function t(key: string, ...values: unknown[]): string {
    return translate(getLanguage(), key, ...values);
}
