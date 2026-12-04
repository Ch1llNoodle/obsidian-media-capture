import { resolveLocale } from './i18n';
import type { Locale } from './i18n';

const WIKI_SUFFIX: Record<Locale, string> = {
    en: '',
    zh: '-zh-CN',
    fr: '-fr',
    ja: '-ja',
    de: '-de',
};

export function manualUrl(language: string): string {
    const locale = resolveLocale(language);
    return 'https://github.com/Ch1llNoodle/obsidian-media-capture/wiki/Home' + WIKI_SUFFIX[locale];
}
