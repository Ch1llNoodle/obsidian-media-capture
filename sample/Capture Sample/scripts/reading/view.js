await (async () => {
    const { base, root, records, t, status, today, field, action, folder, diaryPath, ensureDay, blank, bookKey, bookMarker, bookIndex, cleanTitle, matchBook, fillBook } = input;
    const store = records.reading(`${base}/data/reading.json`);
    const book = field(t("书名"), 'text', 'sample-book');
    const date = field(t("记录日期"), 'date', today());
    const start = field(t("起始页"), 'number');
    const end = field(t("当前页"), 'number');
    start.min = end.min = '0';
    const renderSavedBooks = (data) => {
        savedBooks.empty();
        const latest = new Map();
        for (const path of Object.keys(data.days).sort()) {
            if (path > diaryPath(date.value)) continue;
            for (const [title, range] of Object.entries(data.days[path])) latest.set(title, range);
        }
        const entries = [...latest].sort(([a], [b]) => a.localeCompare(b));
        if (!entries.length)
            return;
        savedBooks.createEl('p', { text: t("已保存的书籍：") });
        for (const [title, info] of entries) {
            const page = typeof info === 'number' ? info : info?.end ?? 0;
            action(savedBooks, t("{0}（第 {1} 页）", title, page), async () => {
                book.value = title;
                await load();
            });
        }
    };
    const load = async () => {
        const data = await store.load();
        const value = store.progress(data, diaryPath(date.value), book.value.trim());
        start.value = String(value.start);
        end.value = String(value.end);
        renderSavedBooks(data);
        status.textContent = value.saved ? t("已存：{0} → {1} 页", value.start, value.end) : t("尚无当天记录，起始页沿用此前进度。");
    };
    action(root, t("载入这本书的进度"), load);
    action(root, t("保存阅读页码"), async () => {
        if (!book.value.trim() || !start.value || !end.value)
            throw Error(t("请填写书名、起始页和当前页。"));
        const from = Number(start.value), to = Number(end.value);
        if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to < from)
            throw Error(t("页码须为非负整数，当前页不能小于起始页。"));
        const path = await ensureDay(date.value);
        await store.save(path, book.value.trim(), from, to);
        renderSavedBooks(await store.load());
        status.textContent = t("已保存 {0} 页；重新打开本页后载入同一本书即可核对。", to - from);
    });
    action(root, t("同步微信读书划线"), async () => {
        const quoteLine = line => "> " + records.markdownText(line);
        const notebooks = (await records.services.fetchWereadNotebooks())
            .filter(item => item && item.bookType !== 3 && ((item.noteCount ?? 0) > 0 || (item.reviewCount ?? 0) > 0));
        await folder(`${base}/reading`);
        const notes = await bookIndex();
        let updated = 0, added = 0, skipped = 0;
        for (const item of notebooks) {
            const { highlights } = await records.services.fetchWereadHighlights(item.bookId);
            if (!highlights.length) continue;
            const marker = bookMarker(item.bookId);
            const repeated = notebooks.some(other=>other.bookId!==item.bookId && cleanTitle(other.title)===cleanTitle(item.title));
            const match = matchBook(notes,'weread_id',item.bookId,item.originalTitle || item.title,repeated);
            if (match===false) { skipped++; continue; }
            let file = match?.file;
            if (!file) {
                const stem = base + "/reading/" + records.safeName(item.title || "WeRead");
                const path = app.vault.getAbstractFileByPath(stem+'.md') ? stem+' ('+bookKey(item.bookId)+').md' : stem+'.md';
                if (app.vault.getAbstractFileByPath(path)) { skipped++; continue; }
                file = await app.vault.create(path, `---\ntitle: ${JSON.stringify(item.title)}\nkind: book\nweread_id: ${JSON.stringify(item.bookId)}\n---\n\n### Notes\n\n### Quotes\n`);
            }
            await fillBook(file,'weread_id',item.bookId,item);
            let bookAdded = 0;
            await app.vault.process(file, latest => {
                const id = records.readFrontmatter(latest)?.weread_id;
                if ((!blank(id) && String(id)!==item.bookId) || (latest.includes("<!-- weread-book:") && !latest.includes(marker)))
                    throw Error(t("同步区域标记缺失，记录未替换。"));
                const existing = latest.replace(/\r\n/g, "\n") + "\n";
                const positions = new Map();
                // Index whole legacy blockquotes only. A phrase inside a personal note is not a saved highlight.
                const legacy = new Map();
                if (!existing.includes(marker)) {
                    for (const match of existing.matchAll(/^(?:>[^\n]*\n)+/gm)) {
                        const block = match[0].trimEnd();
                        if (block.endsWith("WeRead")) legacy.set(block, match.index);
                    }
                }
                const tags = new Map();
                for (const match of existing.matchAll(/^<!-- weread-quote:[^\n]+ -->$/gm))
                    positions.set(match[0], match.index);
                const seen = new Set();
                const blocks = [];
                for (const quote of highlights) {
                    const body = String(quote.text ?? "").trim();
                    if (!body || seen.has(quote.id)) continue;
                    seen.add(quote.id);
                    const identity = "<!-- weread-quote:" + bookKey(quote.id) + " -->";
                    const lines = body.split(/\r?\n/).map(quoteLine);
                    if (quote.thought) {
                        lines.push(">");
                        lines.push(...String(quote.thought).trim().split(/\r?\n/).map((line, i) =>
                            quoteLine(i === 0 ? t("想法：{0}", line) : line)));
                    }
                    const meta = [quote.date, "WeRead"].filter(Boolean).join(" · ");
                    lines.push(`> —— ${meta}`);
                    const rendered = lines.join("\n");
                    const previous = positions.get(identity);
                    const offset = legacy.get(rendered);
                    if (previous === undefined && offset !== undefined) {
                        tags.set(offset, identity);
                        legacy.delete(rendered);
                        continue;
                    }
                    if (previous !== undefined && existing.startsWith(identity + "\n" + rendered + "\n", previous)) continue;
                    // Append revisions so that annotations in older quotes survive a sync.
                    blocks.push(identity + "\n" + rendered);
                }
                if (!blocks.length && !tags.size) return latest;
                bookAdded = blocks.length;
                const eol = latest.includes("\r\n") ? "\r\n" : "\n";
                if (tags.size) {
                    let ownership = marker + "\n";
                    const tagged = existing.replace(/^(?:>[^\n]*\n)+/gm, (block, offset) => {
                        if (!tags.has(offset)) return block;
                        const tag = ownership + tags.get(offset) + "\n";
                        ownership = "";
                        return tag + block;
                    });
                    latest = tagged.slice(0, -1).replaceAll("\n", eol);
                    if (!blocks.length) return latest;
                }
                const trimmed = latest.replace(/(?:\r?\n)+$/, "");
                const section = /^###\s+Quotes\s*$/m.test(trimmed) ? "" : `${eol}${eol}### Quotes`;
                const ownership = latest.includes(marker) ? "" : marker + eol + eol;
                return trimmed + section + eol + eol + ownership + blocks.join("\n\n").replaceAll("\n", eol) + eol;
            });
            if (bookAdded > 0) { updated++; added += bookAdded; }
        }
        status.textContent = skipped ? t('身份冲突，已跳过 {0} 本书。',skipped) : added > 0
            ? t("已同步微信读书划线：{0} 条（更新 {1} 本书）。", added, updated)
            : t("微信读书划线已是最新（共 {0} 本书，无新增）。", notebooks.length);
    });
    const savedBooks = root.createDiv();
    await load();
})();
