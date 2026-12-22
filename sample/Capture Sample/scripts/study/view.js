await (async () => {
    const { base, root, records, t, status, today, action, ensureDay } = input;
    let historyHost;
    const renderHistory = () => {
        historyHost.empty();
        const rows = [];
        for (const file of app.vault.getMarkdownFiles()) {
            if (!file.path.startsWith(`${base}/daily/`))
                continue;
            const match = /^(\d{4}-\d{2}-\d{2})\.md$/.exec(file.path.slice(`${base}/daily/`.length));
            if (!match)
                continue;
            const fm = app.metadataCache.getFileCache(file)?.frontmatter;
            const newWords = typeof fm?.new_words === 'number' ? fm.new_words : 0;
            const reviewWords = typeof fm?.review_words === 'number' ? fm.review_words : 0;
            if (newWords + reviewWords > 0)
                rows.push({ date: match[1], newWords, reviewWords });
        }
        rows.sort((a, b) => b.date.localeCompare(a.date));
        if (!rows.length)
            return;
        historyHost.createEl('p', { text: t("已同步记录（共 {0} 天）：", rows.length) });
        for (const row of rows.slice(0, 7))
            historyHost.createEl('p', { text: t("{0} · 新学 {1} · 复习 {2}", row.date, row.newWords, row.reviewWords) });
    };
    action(root, t("同步今天的学习数据"), async () => {
        const path = await ensureDay(today());
        const result = await records.syncStudy(path, { new_finished: 'new_words', review_finished: 'review_words' }, { timeZone: 'Asia/Shanghai', activityField: 'studied' });
        status.textContent = t("已同步：新学 {0}，复习 {1}。", result.new_finished, result.review_finished);
        renderHistory();
        await app.workspace.getLeaf(false).openFile(app.vault.getFileByPath(path));
    });
    historyHost = root.createDiv();
    renderHistory();
})();
