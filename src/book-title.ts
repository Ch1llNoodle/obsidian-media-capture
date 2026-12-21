const TRAILING_BRACKET = /\s*(?:（([^（）]+)）|\(([^()]+)\)|【([^【】]+)】|\[([^[\]]+)\])\s*$/;

// Only entire edition labels are removable. Individual volumes and subtitles identify different works.
const EDITION_LABELS = [
    /^(?:套装\s*)?(?:全|共)\s*[\d一二三四五六七八九十百两]+\s*[册卷辑部本]$/,
    /^(?:套装|合订本|全集|全本|新版|精装本?|平装本?)$/,
    /^(?:精装|平装|典藏|珍藏|纪念|修订|增订|插图|双语|无删减|未删节|电子)版$/,
    /^(?:第\s*[\d一二三四五六七八九十百]+\s*版|\d{4}年版)$/,
    /^(?:\d+(?:st|nd|rd|th)|revised|updated|expanded|anniversary|illustrated|unabridged|abridged|deluxe|collector'?s?|complete|kindle|paperback|hardcover)\s+edition$/i,
    /^(?:box\s*set|complete\s+series|hardcover|paperback)$/i,
];

export function stripBookEditionSuffix(title: string): string {
    let current = String(title ?? '').trim();
    while (current) {
        const match = TRAILING_BRACKET.exec(current);
        if (!match) break;
        const inner = (match[1] ?? match[2] ?? match[3] ?? match[4] ?? '').trim();
        if (!inner || !EDITION_LABELS.some(label => label.test(inner))) break;
        const next = current.slice(0, match.index).trim();
        if (!next) break;
        current = next;
    }
    return current;
}
