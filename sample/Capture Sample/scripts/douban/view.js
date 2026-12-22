await (async () => {
    const { base, root, records, t, status, field, action, diaryPath, linkBooks } = input;
    const path = base + '/data/Collection.md';
    const itemLink = field(t("豆瓣条目链接"), 'url');
    action(root, t("添加条目"), async () => {
        const item = await records.services.fetchDoubanItem(itemLink.value, { imageFolder: base + '/image' });
        const file = app.vault.getFileByPath(path);
        if (!file) throw Error(t("请从示例笔记打开豆瓣同步。"));
        await app.vault.process(file, latest => {
            const start = '<!-- douban:items -->', end = '<!-- douban:/items -->';
            const first = latest.indexOf(start), last = latest.indexOf(end);
            if (first < 0 || last <= first || first !== latest.lastIndexOf(start) || last !== latest.lastIndexOf(end))
                throw Error(t("同步区域标记缺失，记录未替换。"));
            const block = '^item-' + item.kind + '-' + item.id;
            const title = records.markdownText(item.title);
            const row = '- ' + (item.date ? item.date + ' ' : '') + (item.cover ? '![|24](<' + item.cover + '>) ' : '') + '[' + title + '](<' + item.url + '>) ' + block;
            const newline = latest.includes('\r\n') ? '\r\n' : '\n';
            const rows = latest.slice(first + start.length, last).split(newline);
            const index = rows.findIndex(line => line.startsWith('- ') && line.trimEnd().endsWith(' ' + block));
            if (index >= 0) rows[index] = row;
            else rows.splice(1, 0, row);
            return latest.slice(0, first + start.length) + rows.join(newline) + latest.slice(last);
        });
        status.textContent = t("已添加：{0}", item.title) + (item.kind==='book' ? await linkBooks([item],true) : '');
    });
    const typeLabel = root.createEl('label');
    typeLabel.createEl('span', { text: t("收藏类型") + ' ' });
    const typeSelect = typeLabel.createEl('select');
    typeSelect.setAttribute('aria-label', t("收藏类型"));
    for (const [value, label] of [['book', t("书籍")], ['teleplay', t("剧集")], ['movie', t("电影")], ['music', t("音乐")], ['game', t("游戏")], ['theater', t("舞台剧")]]) {
        typeSelect.createEl('option', { value, text: label });
    }
    typeSelect.value = 'book';

    action(root, t("同步豆瓣收藏"), async () => {
        const syncKind = ['book', 'teleplay', 'movie', 'music', 'game', 'theater'].includes(typeSelect.value) ? typeSelect.value : 'book';
        let syncedEntries = [];
        await records.syncDouban({ kind: syncKind, path, catalogs: [{ path }], imageFolder: `${base}/image`, onProgress: () => { status.textContent = t("正在读取豆瓣收藏…"); } }, (latest, captured) => {
            syncedEntries = captured.entries;
            const begin = '<!-- douban:start -->', end = '<!-- douban:end -->';
            const first = latest.indexOf(begin), last = latest.indexOf(end);
            if (first < 0 || last <= first || first !== latest.lastIndexOf(begin) || last !== latest.lastIndexOf(end))
                throw Error(t("同步区域标记缺失，记录未替换。"));
            const region = latest.slice(first + begin.length, last);
            const startType = "<!-- douban:collection:" + syncKind + " -->";
            const endType = "<!-- douban:/collection:" + syncKind + " -->";
            const startIndex = region.indexOf(startType), endIndex = region.indexOf(endType);
            const hasSection = startIndex >= 0 && endIndex > startIndex;
            if ((startIndex >= 0 || endIndex >= 0) && (!hasSection || startIndex !== region.lastIndexOf(startType)
                || endIndex !== region.lastIndexOf(endType) || region.slice(startIndex + startType.length, endIndex).includes("<!-- douban:")))
                throw Error(t("同步区域标记缺失，记录未替换。"));
            const oldRegion = hasSection ? region.slice(startIndex + startType.length, endIndex) : "";
            const previousLines = new Map();
            for (const line of oldRegion.split(/\r?\n/)) {
                const id = /\^douban-(\d+)\s*$/.exec(line)?.[1];
                if (id)
                    previousLines.set(id, line);
            }
            const headings = syncKind === 'book'
                ? { do: t("在读"), collect: t("读过"), wish: t("想读") }
                : syncKind === 'music'
                    ? { do: t("在听"), collect: t("听过"), wish: t("想听") }
                    : syncKind === 'game'
                        ? { do: t("在玩"), collect: t("玩过"), wish: t("想玩") }
                        : { do: t("在看"), collect: t("看过"), wish: t("想看") };
            const states = syncKind === 'book'
                ? { do: '在读', collect: '读过', wish: '想读' }
                : syncKind === 'music'
                    ? { do: '在听', collect: '听过', wish: '想听' }
                    : syncKind === 'game'
                        ? { do: '在玩', collect: '玩过', wish: '想玩' }
                        : { do: '在看', collect: '看过', wish: '想看' };
            // Stable date-desc sort preserves Douban's newest-first order within the same day.
            const ordered = [...captured.entries].sort((a, b) => b.date.localeCompare(a.date));
            const stateOrder = syncKind === 'theater' ? ['collect', 'wish'] : ['do', 'collect', 'wish'];
            const sections = stateOrder.map(state => {
                const rows = ordered.filter(entry => entry.state === state).map(entry => {
                    const sources = /<!-- media-sources:start -->.*?<!-- media-sources:end -->/.exec(previousLines.get(entry.id) ?? '')?.[0] ?? '';
                    const typeMarker = syncKind === 'book' ? '' : ` <!-- douban-type: ${syncKind} -->`;
                    return `- ${entry.date} ${entry.cover ? `![|24](<${entry.cover}>) ` : ''}[${entry.label}](<${entry.url}>) <!-- douban-state: ${states[state]} -->${typeMarker}${sources ? ' ' + sources : ''} ^douban-${entry.id}`;
                });
                return '### ' + headings[state] + '\n\n' + rows.join('\n');
            }).join('\n\n');
            const label = Array.from(typeSelect.children).find(option => option.value === syncKind)?.textContent;
            const group = [startType, "## " + (label || syncKind), sections, endType].join("\n\n");
            const next = hasSection
                ? region.slice(0, startIndex) + group + region.slice(endIndex + endType.length)
                : region.trimEnd() + "\n\n" + group + "\n\n";
            return latest.slice(0, first + begin.length) + next + latest.slice(last);
        });
        if (syncKind === 'teleplay' && records.moduleEnabled('series')) {
            const collected = syncedEntries.filter(entry => entry.state === 'collect');
            if (collected.length) {
                const store = records.series(`${base}/data/series.json`);
                await store.completeCurrent(collected.map(entry => {
                    const day = diaryPath(entry.date);
                    return { id: entry.id, diaryPath: app.vault.getAbstractFileByPath(day) ? day : null };
                }));
            }
        }
        status.textContent = t("收藏已更新（共 {0} 条）；同步区之外的手写内容保留。", syncedEntries.length) + (syncKind==='book' ? await linkBooks(syncedEntries) : '');
    });
})();
