/** Untrusted text occupies one line. Only trusted templates generate markup. */
export function markdownText(value: string): string {
    return value.replace(/\s+/g, ' ').trim()
        .replace(/[\\[\]*_`~|]/g, char => '\\' + char)
        .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function wikiLabel(value: string): string {
    return markdownText(value.replace(/[[\]|]/g, ' '));
}
