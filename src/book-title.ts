const TRAILING_BRACKET = /\s*(?:（([^（）]+)）|\(([^()]+)\)|【([^【】]+)】|\[([^[\]]+)\])\s*$/;

const EDITION_SUFFIX = new RegExp(
    [
        '^(?:全|共)?\\s*[\\d一二三四五六七八九十百两上下中]+\\s*[册卷辑部本]$',
        '^(?:套装|合集|合订本|全集|全本|上下册?|上中下册?)(?:\\b|[\\s·:：共全\\d一二三四五六七八九十两册卷].*)?$',
        '^第\\s*[\\d一二三四五六七八九十百]+\\s*[册卷辑部版]$',
        '(?:精装|平装|珍藏|典藏|纪念|修订|增订|新版|重制|插图|彩绘|注音|双语|无删减|未删节|中译|译文|畅销|经典|限量|签名|口袋|文库|漫画|图文|有声|电子|周年|Kindle|PDF|EPUB|典雅|特装|毛边|刷边|译林|理想国|果麦|磨铁|未读|后浪|中信|湛庐|新星).*?(?:版|本|装|册|集)?$',
        '(?:中文|英文|日文|法文|德文|俄文|汉英|英汉|双语|原|旧|新|终极|完全|完整|特别|普及|学生|青少|导读|注释|白话|全译|全注|全评|审定|校订|权威|官方|影印|线装|盒装|礼盒)版$',
        '^(?:vol\\.?\\s*\\d+|\\d+(?:st|nd|rd|th)\\s+edition|(?:revised|updated|expanded|anniversary|illustrated|unabridged|abridged|deluxe|collector\'?s?|complete|kindle|paperback|hardcover)\\s+edition|box\\s*set|complete\\s+series)$',
    ].join('|'),
    'i',
);

export function stripBookEditionSuffix(title: string): string {
    let current = String(title ?? '').trim();
    while (current) {
        const match = TRAILING_BRACKET.exec(current);
        if (!match) break;
        const inner = (match[1] ?? match[2] ?? match[3] ?? match[4] ?? '').trim();
        if (!inner || !EDITION_SUFFIX.test(inner)) break;
        const next = current.slice(0, match.index).trim();
        if (!next) break;
        current = next;
    }
    return current;
}
