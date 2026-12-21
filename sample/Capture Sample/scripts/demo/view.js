await(async () => {
    // Copied as part of Capture Sample. Requires Dataview JavaScript queries.
    const base = 'Capture Sample';
    const language = String(input?.lang ?? 'en').toLowerCase().split(/[-_]/)[0];
    const locale = ['zh', 'fr', 'ja', 'de'].includes(language) ? language : 'en';
    const dictionaries = JSON.parse(await app.vault.adapter.read(base + '/scripts/strings.json'));
    const t = (key, ...values) => {
        const text = locale === 'zh' ? key : dictionaries[locale][key] ?? key;
        return text.replace(/\{(\d+)\}/g, (match, index) => Number(index) < values.length ? String(values[Number(index)]) : match);
    };

    const kind = input?.module;
    const moduleId = kind === 'courses' ? 'series' : kind;
    const plugin = app.plugins.plugins['media-capture'];
    if (!plugin) {
        dv.paragraph(t("先安装并启用 Media Capture，再重新打开本页。"));
        return;
    }
    const records = plugin.records;
    if (!records?.readFrontmatter || (kind !== 'desk' && !records.moduleEnabled(moduleId))) {
        dv.paragraph(t("先到 Media Capture → 功能开启本页对应的模块，再重新打开本页。"));
        return;
    }
    const root = dv.container.createDiv({ cls: 'cs-tracker' });
    const status = root.createEl('p', { attr: { role: 'status', 'aria-live': 'polite' } });
    const today = () => {
        const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
        const value = type => parts.find(part => part.type === type).value;
        return value('year') + '-' + value('month') + '-' + value('day');
    };
    const field = (name, type = 'text', value = '') => {
        const label = root.createEl('label');
        label.createEl('span', { text: name + ' ' });
        const element = label.createEl('input', { type });
        element.value = value;
        element.setAttribute('aria-label', name);

        return element;
    };
    const action = (parent, name, work) => {
        const button = parent.createEl('button', { text: name });
        button.addEventListener('click', async () => {
            button.disabled = true;
            status.textContent = t("处理中…");
            try {
                await work();
                if (status.textContent === t("处理中…")) status.textContent = "";
            }
            catch (error) {
                status.textContent = error.message ?? String(error);
            }
            finally {
                button.disabled = false;
            }
        });
        return button;
    };
    const folder = async (path) => {
        let current = '';
        for (const part of path.split('/')) {
            current = current ? current + '/' + part : part;
            if (!app.vault.getAbstractFileByPath(current))
                await app.vault.createFolder(current);
        }
    };
    const diaryPath = date => `${base}/daily/${date}.md`;
    const ensureDay = async (date) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date)
            throw Error(t("请选择有效日期。"));
        await folder(`${base}/daily`);
        const path = diaryPath(date);
        if (!app.vault.getAbstractFileByPath(path))
            await app.vault.create(path, t("---\ndate: {0}\n---\n\n### 示例日记\n\n记录由 Capture Sample 页面保存。\n", date));
        return path;
    };
    const linkTarget = value => {
        if (value && typeof value === 'object' && typeof value.path === 'string')
            return value.path.replace(/\.md$/, '');
        const raw = String(value ?? '');
        return /^\[\[([^|\]]+)/.exec(raw)?.[1]?.replace(/\.md$/, '') ?? raw;
    };
    const linkLabel = value => {
        if (value && typeof value === 'object' && typeof value.display === 'string' && value.display)
            return value.display;
        const raw = String(value ?? '');
        return /\|([^\]]+)\]\]$/.exec(raw)?.[1] ?? linkTarget(raw).split('/').pop();
    };
    const courseUrl = courseId => {
        if (courseId.startsWith('bilibili:'))
            return `https://www.bilibili.com/video/${courseId.slice('bilibili:'.length)}`;
        if (courseId.startsWith('youtube:'))
            return `https://www.youtube.com/playlist?list=${courseId.slice('youtube:'.length)}`;
        return '';
    };
    // Provider IDs survive renames. A title is only a fallback when both sides are unique.
    const blank = v => v == null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length);
    const bookKey = id => encodeURIComponent(id).replaceAll('-', '%2D');
    const bookMarker = id => '<!-- weread-book:' + bookKey(id) + ' -->';
    const bookIndex = async () => {
        const notes = [];
        for (const file of app.vault.getMarkdownFiles().filter(f=>f.path.startsWith(base+'/reading/'))) {
            const body = await app.vault.read(file);
            const fm = records.readFrontmatter(body) ?? {};
            notes.push({file, fm, body, title:String(fm.title || file.path.split('/').pop().slice(0,-3))});
        }
        return notes;
    };
    const cleanTitle = title => records.cleanBookTitle(title).normalize('NFKC');
    function matchBook(notes, field, id, title, repeated) {
        const ids = notes.filter(n=>String(n.fm[field] ?? '')===id ||
            (field==='weread_id' && n.body.includes(bookMarker(id))));
        if (ids.length) return ids.length===1 ? ids[0] : false;
        const available = notes.filter(n=>blank(n.fm[field]) &&
            (field!=='weread_id' || !n.body.includes('<!-- weread-book:')));
        let found = available.filter(n=>n.title===title);
        if (!found.length) found = available.filter(n=>cleanTitle(n.title)===cleanTitle(title));
        if (found.length && (repeated || found.length!==1)) return false;
        return found[0];
    }
    const fillBook = (file,field,id,book) => records.metadata(file.path,fm=>{
        if (!blank(fm[field]) && String(fm[field])!==id) throw Error(t('内容已改变，请刷新后重试'));
        fm[field] = id;
        for (const key of ['author','translator']) if (blank(fm[key]) && book[key]) fm[key]=book[key];
    });
    async function linkBooks(entries, single=false) {
        const notes = await bookIndex();
        const seen = new Set();
        let skipped=0;
        for (const entry of entries) {
            if (seen.has(entry.id)) continue;
            seen.add(entry.id);
            const repeated=entries.some(other=>other.id!==entry.id && cleanTitle(other.title)===cleanTitle(entry.title));
            const match=matchBook(notes,'douban_id',String(entry.id),entry.originalTitle || entry.title,repeated);
            if (match===false) { skipped++; continue; }
            if (!match) continue;
            const needDetail = blank(match.fm.author) && !entry.author || blank(match.fm.translator) && !match.fm.douban_id;
            const details = !single && records.bookCreditsEnabled() && needDetail
                ? await records.services.fetchDoubanItem(entry.url) : entry;
            await fillBook(match.file,'douban_id',String(entry.id),{
                author:entry.author || details.author, translator:details.translator,
            });
        }
        return skipped ? ' '+t('身份冲突，已跳过 {0} 本书。',skipped) : '';
    }
    try {
        if (kind === 'desk') {
            await dv.view(base+'/scripts/desk', {base, root, records, t, locale, today, folder, ensureDay, diaryPath, action, status});
        }
        else if (kind === 'reading') {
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
        }
        else if (kind === 'series') {
            const store = records.series(`${base}/data/series.json`);
            const query = field(t("剧集名称"));
            const renderCompleted = async () => {
                const day = await store.readDiary(diaryPath(today()));
                const current = await store.readCurrent();
                const done = Object.entries(day).filter(([id]) => !Object.prototype.hasOwnProperty.call(current, id));
                if (!done.length)
                    return;
                progress.createEl('p', { text: t("今日已完成：") });
                for (const [, snapshot] of done)
                    for (const season of Object.values(snapshot.seasons ?? {})) {
                        if (season.active === false)
                            continue;
                        progress.createEl('p', { text: t("{0}（已看 {1}/{2} 集）", season.name, season.watched.length, season.episodes.length) });
                    }
            };
            const render = async () => {
                progress.empty();
                for (const [id, snapshot] of Object.entries(await store.readCurrent()))
                    for (const [key, season] of Object.entries(snapshot.seasons)) {
                        if (season.active === false)
                            continue;
                        const header = progress.createDiv();
                        header.createEl('p', { text: t("{0}（已看 {1}/{2} 集）", season.name, season.watched.length, season.episodes.length) });
                        const [seriesId, seasonNumber] = key.split(':').map(Number);
                        if (Number.isFinite(seriesId) && Number.isFinite(seasonNumber)) {
                            action(header, t("更新分集"), async () => {
                                const episodes = await records.services.tvEpisodes(seriesId, seasonNumber);
                                const path = await ensureDay(today());
                                await store.change({ id, path, syncCurrent: true, fallback: snapshot }, { type: 'episodes', key, episodes });
                                status.textContent = t("分集列表已更新（共 {0} 集）。", episodes.length);
                                await render();
                            });
                        }
                        action(header, t("标记看完"), async () => {
                            const path = await ensureDay(today());
                            await store.completeCurrent([{ id, diaryPath: path }]);
                            status.textContent = t("已标记看完；全部集数已记录到今天的示例日记并移出在看列表。");
                            await render();
                        });
                        action(header, t("取消关联"), async () => {
                            const path = await ensureDay(today());
                            await store.change({ id, path, syncCurrent: true, fallback: snapshot }, { type: 'deactivate', key });
                            status.textContent = t("已取消关联。");
                            await render();
                        });
                        for (const episode of season.episodes) {
                            const label = progress.createEl('label');
                            const checked = label.createEl('input', { type: 'checkbox' });
                            checked.checked = season.watched.includes(episode.number);
                            label.createEl('span', { text: ` ${episode.number}. ${episode.name ?? ''}${episode.date ? ` (${episode.date})` : ''} ` });
                            checked.addEventListener('change', async () => {
                                checked.disabled = true;
                                try {
                                    const path = await ensureDay(today());
                                    await store.change({ id, path, syncCurrent: true, fallback: snapshot }, { type: 'toggle', key, number: episode.number, checked: checked.checked });
                                    status.textContent = t("观看进度已保存。勾选到某一集会补齐前面的未看集数，取消只影响这一集。");
                                    await render();
                                }
                                catch (error) {
                                    checked.checked = !checked.checked;
                                    checked.disabled = false;
                                    status.textContent = error.message;
                                }
                            });
                        }
                    }
                await renderCompleted();
            };
            action(root, t("搜索剧集"), async () => {
                const results = await records.services.searchTv(query.value);
                choices.empty();
                for (const show of results)
                    action(choices, `${show.name} ${show.year}`, async () => {
                        choices.empty();
                        for (const season of await records.services.tvSeasons(show.id)) {
                            if (!season.count)
                                continue;
                            action(choices, t("{0}（{1} 集）", season.name, season.count), async () => {
                                const episodes = await records.services.tvEpisodes(show.id, season.number);
                                const path = await ensureDay(today());
                                await store.change({ id: String(show.id), path, syncCurrent: true, fallback: (await store.readCurrent())[String(show.id)] }, { type: 'season', seriesId: show.id, season: season.number, name: show.name + ' · ' + season.name, episodes });
                                status.textContent = t("季度已关联，可以勾选集数。");
                                await render();
                            });
                        }
                        status.textContent = t("选择一个季度。");
                    });
                status.textContent = results.length ? t("选择剧集，再选择季度。") : t("没有找到剧集，请换个名称。");
            });
            const choices = root.createDiv(), progress = root.createDiv();
            await render();
        }
        else if (kind === 'courses') {
            const store = records.series(`${base}/data/courses.json`);
            const url = field(t("课程播放列表链接"));
            const render = async () => {
                progress.empty();
                const current = await store.readCurrent();
                let count = 0;
                for (const [id, snapshot] of Object.entries(current))
                    for (const [key, season] of Object.entries(snapshot.seasons)) {
                        if (season.active === false)
                            continue;
                        count++;
                        const header = progress.createDiv();
                        header.createEl('p', { text: t("{0}（已看 {1}/{2} 集）", season.name, season.watched.length, season.episodes.length) });
                        const refreshTarget = courseUrl(id);
                        if (refreshTarget) {
                            action(header, t("更新分集"), async () => {
                                const fetched = await records.services.fetchPlaylist(refreshTarget);
                                const path = await ensureDay(today());
                                await store.change({ id, path, syncCurrent: true, fallback: snapshot }, { type: 'episodes', key, episodes: fetched.episodes });
                                status.textContent = t("分集列表已更新（共 {0} 集）。", fetched.episodes.length);
                                await render();
                            });
                        }
                        action(header, t("标记看完"), async () => {
                            const path = await ensureDay(today());
                            await store.completeCurrent([{ id, diaryPath: path }]);
                            status.textContent = t("已标记看完；全部集数已记录到今天的示例日记并移出在看列表。");
                            await render();
                        });
                        action(header, t("取消关联"), async () => {
                            const path = await ensureDay(today());
                            await store.change({ id, path, syncCurrent: true, fallback: snapshot }, { type: 'deactivate', key });
                            status.textContent = t("已取消关联。");
                            await render();
                        });
                        for (const episode of season.episodes) {
                            const label = progress.createEl('label');
                            const checked = label.createEl('input', { type: 'checkbox' });
                            checked.checked = season.watched.includes(episode.number);
                            label.createEl('span', { text: ` ${episode.number}. ${episode.name ?? ''}${episode.date ? ` (${episode.date})` : ''} ` });
                            checked.addEventListener('change', async () => {
                                checked.disabled = true;
                                try {
                                    const path = await ensureDay(today());
                                    await store.change({ id, path, syncCurrent: true, fallback: snapshot }, { type: 'toggle', key, number: episode.number, checked: checked.checked });
                                    status.textContent = t("观看进度已保存。勾选到某一集会补齐前面的未看集数，取消只影响这一集。");
                                    await render();
                                }
                                catch (error) {
                                    checked.checked = !checked.checked;
                                    checked.disabled = false;
                                    status.textContent = error.message;
                                }
                            });
                        }
                    }
                const day = await store.readDiary(diaryPath(today()));
                const done = Object.entries(day).filter(([id]) => !Object.prototype.hasOwnProperty.call(current, id));
                if (done.length) {
                    progress.createEl('p', { text: t("今日已完成：") });
                    for (const [, snapshot] of done)
                        for (const season of Object.values(snapshot.seasons ?? {})) {
                            if (season.active === false)
                                continue;
                            progress.createEl('p', { text: t("{0}（已看 {1}/{2} 集）", season.name, season.watched.length, season.episodes.length) });
                        }
                }
                if (!count && !done.length)
                    progress.createEl('p', { text: t("暂无课程记录。粘贴 Bilibili 分 P／合集或 YouTube 播放列表链接获取分集。") });
            };
            action(root, t("获取分集列表"), async () => {
                const raw = url.value.trim();
                if (!raw)
                    throw Error(t("请粘贴 Bilibili 或 YouTube 课程播放列表链接。"));
                const fetched = await records.services.fetchPlaylist(raw);
                const courseId = `${fetched.provider}:${fetched.id}`;
                const path = await ensureDay(today());
                await store.change({ id: courseId, path, syncCurrent: true, fallback: (await store.readCurrent())[courseId] }, { type: 'collection', key: fetched.key, name: fetched.title, episodes: fetched.episodes });
                url.value = '';
                status.textContent = t("已添加课程：{0}（共 {1} 集）。", fetched.title, fetched.episodes.length);
                await render();
            });
            const progress = root.createDiv();
            await render();
        }
        else if (kind === 'places') {
            const query = field(t("地点关键词")), city = field(t("城市（可留空）"));
            let results, visitsHost, mapHost, savedHost;
            let mapKey = '';
            const buildMapSource = paths => [
                '```base',
                'filters:',
                '  and:',
                '    - coordinates != null',
                '    - or:',
                ...paths.map(filePath => `      - ${JSON.stringify(`file.path == ${JSON.stringify(filePath)}`)}`),
                'properties:',
                '  file.name:',
                '    displayName: Place',
                'views:',
                '  - type: map',
                '    name: Map',
                '    coordinates: note.coordinates',
                '    markerIcon: note.icon',
                '    markerColor: note.color',
                '    mapHeight: 320',
                '```',
            ].join('\n');
            const renderTodayMap = current => {
                if (typeof dv.el !== 'function')
                    return;
                if (app.plugins?.enabledPlugins && !app.plugins.enabledPlugins.has('maps')) {
                    mapHost.empty();
                    mapKey = '';
                    return;
                }
                const paths = [];
                for (const entry of current) {
                    const targetPath = linkTarget(entry);
                    if (!targetPath)
                        continue;
                    const filePath = targetPath.endsWith('.md') ? targetPath : `${targetPath}.md`;
                    const file = app.vault.getAbstractFileByPath(filePath);
                    if (!file)
                        continue;
                    const fm = app.metadataCache.getFileCache(file)?.frontmatter;
                    if (fm && fm.coordinates == null)
                        continue;
                    if (!paths.includes(filePath))
                        paths.push(filePath);
                }
                if (!paths.length) {
                    if (mapKey)
                        mapHost.empty();
                    mapKey = '';
                    return;
                }
                const nextKey = JSON.stringify([...paths].sort());
                if (nextKey === mapKey)
                    return;
                mapKey = nextKey;
                mapHost.empty();
                dv.el('div', buildMapSource(paths), { container: mapHost });
            };
            const renderVisits = saved => {
                visitsHost.empty();
                savedHost.empty();
                const day = diaryPath(today());
                const dayFile = app.vault.getAbstractFileByPath(day);
                const rawPlaces = dayFile ? app.metadataCache.getFileCache(dayFile)?.frontmatter?.places : null;
                const current = saved ?? (Array.isArray(rawPlaces) ? rawPlaces : rawPlaces ? [rawPlaces] : []);
                if (current.length) {
                    visitsHost.createEl('p', { text: t("今日到访顺序：") });
                    current.forEach((entry, index) => {
                        const row = visitsHost.createDiv();
                        const itemTarget = linkTarget(entry);
                        row.createEl('span', { text: `${index + 1}. ${linkLabel(entry)} ` });
                        if (index > 0) {
                            action(row, t("上移"), async () => {
                                const updated = await records.moveLink(day, 'places', itemTarget, linkTarget(current[index - 1]), null);
                                status.textContent = t("已调整到访顺序。");
                                renderVisits(updated);
                            });
                        }
                        if (index < current.length - 1) {
                            action(row, t("下移"), async () => {
                                const updated = await records.moveLink(day, 'places', itemTarget, null, linkTarget(current[index + 1]));
                                status.textContent = t("已调整到访顺序。");
                                renderVisits(updated);
                            });
                        }
                        action(row, t("移除"), async () => {
                            const updated = await records.link(day, 'places', String(entry), false);
                            status.textContent = t("已从今日到访中移除；地点笔记仍保留。");
                            renderVisits(updated);
                        });
                    });
                }
                renderTodayMap(current);
                const placeFiles = app.vault.getMarkdownFiles().filter(file => file.path.startsWith(`${base}/places/`)).sort((a, b) => a.path.localeCompare(b.path));
                if (placeFiles.length) {
                    savedHost.createEl('p', { text: t("复用已有地点：") });
                    for (const file of placeFiles) {
                        const target = file.path.replace(/\.md$/, '');
                        const name = target.split('/').pop();
                        action(savedHost, name, async () => {
                            const path = await ensureDay(today());
                            const updated = await records.link(path, 'places', `[[${target}|${name}]]`, true);
                            status.textContent = t("已记录已有地点到今天的示例日记。");
                            renderVisits(updated);
                        });
                    }
                }
            };
            action(root, t("搜索地点"), async () => {
                const places = await records.services.searchPlaces(query.value, city.value);
                results.empty();
                for (const place of places)
                    action(results, `${place.name} ${place.district}`, async () => {
                        const link = await records.place(`${base}/places`, place);
                        const path = await ensureDay(today());
                        const updated = await records.link(path, 'places', `[[${link}|${place.name.replaceAll('[', '').replaceAll(']', '').replaceAll('|', '')}]]`, true);
                        status.textContent = t("地点已保存，到访链接已写入今天的示例日记。");
                        renderVisits(updated);
                        await app.workspace.getLeaf(false).openFile(app.vault.getFileByPath(path));
                    });
                status.textContent = places.length ? t("选择地点记录今天的到访。") : t("未找到地点。");
            });
            results = root.createDiv();
            visitsHost = root.createDiv();
            mapHost = root.createDiv();
            savedHost = root.createDiv();
            renderVisits();
        }
        else if (kind === 'study') {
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
        }
        else if (kind === 'exercise') {
            const weightHost = root.createDiv();
            await dv.view(base + '/scripts/weight', { host: weightHost, t, base, today, ensureDay, records, status });
            const store = records.selections(`${base}/data/exercise.json`);
            const video = field(t("视频链接或稳定名称"), 'text', 'sample-workout');
            const options = root.createDiv();
            const selected = new Map();
            let refreshBody = () => {};
            for (const name of ['chest', 'back', 'shoulders', 'arms', 'core', 'legs']) {
                const label = options.createEl('label');
                const checkbox = label.createEl('input', { type: 'checkbox' });
                selected.set(name, checkbox);
                checkbox.addEventListener('change', () => refreshBody());
                label.createEl('span', { text: ({ chest: t("胸"), back: t("背"), shoulders: t("肩"), arms: t("手臂"), core: t("核心"), legs: t("腿") }[name]) + ' ' });
            }
            const bodyHost = root.createDiv();
            await dv.view(base + '/scripts/body', {
                host: bodyHost, t,
                selected: name => selected.get(name).checked,
                toggle: name => { const checkbox = selected.get(name); checkbox.checked = !checkbox.checked; },
                ready: refresh => { refreshBody = refresh; },
            });
            const load = async () => {
                const saved = (await store.load())[video.value.trim()] ?? [];
                for (const [name, checkbox] of selected)
                    checkbox.checked = saved.includes(name);
                refreshBody();
                status.textContent = t("已载入这个视频的肌群选择。");
            };
            action(root, t("载入已有选择"), load);
            action(root, t("保存肌群选择"), async () => {
                if (!video.value.trim())
                    throw Error(t("请填写视频链接或稳定名称。"));
                await store.save(video.value.trim(), [...selected].filter(([, checkbox]) => checkbox.checked).map(([name]) => name));
                status.textContent = t("已保存；重新打开页面后载入相同视频即可核对。");
            });
            await load();
        }
        else if (kind === 'douban') {
            const itemLink = field(t("豆瓣条目链接"), 'url');
            action(root, t("添加条目"), async () => {
                const path = input.path;
                if (typeof path !== 'string' || !path.startsWith(base + '/')) throw Error(t("请从示例笔记打开豆瓣同步。"));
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
                const path = input.path;
                if (typeof path !== 'string' || !path.startsWith(base + '/'))
                    throw Error(t("请从示例笔记打开豆瓣同步。"));
                const syncKind = ['book', 'teleplay', 'movie', 'music', 'game', 'theater'].includes(typeSelect.value) ? typeSelect.value : 'book';
                let syncedEntries = [];
                await records.syncDouban({ kind: syncKind, path, catalogs: [{ path }], imageFolder: `${base}/image`, onProgress: () => { status.textContent = t("正在读取豆瓣收藏…"); } }, (latest, captured) => {
                    syncedEntries = captured.entries;
                    const begin = '<!-- douban:start -->', end = '<!-- douban:end -->';
                    const first = latest.indexOf(begin), last = latest.indexOf(end);
                    if (first < 0 || last <= first || first !== latest.lastIndexOf(begin) || last !== latest.lastIndexOf(end))
                        throw Error(t("同步区域标记缺失，记录未替换。"));
                    let region = latest.slice(first + begin.length, last);
                    // Preserve the old collection even when the first sync after upgrading is for another type.
                    if (!region.includes("<!-- douban:collection:")) {
                        const legacyKind = /<!-- douban-type: (movie|teleplay|game|music|theater) -->/.exec(region)?.[1]
                            ?? (region.includes("https://book.douban.com/subject/") ? "book" : "");
                        if (legacyKind) region = "\n\n<!-- douban:collection:" + legacyKind + " -->" + region
                            + "<!-- douban:/collection:" + legacyKind + " -->\n\n";
                    }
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
        }
    }
    catch (error) {
        status.textContent = error.message ?? String(error);
    }
})();
