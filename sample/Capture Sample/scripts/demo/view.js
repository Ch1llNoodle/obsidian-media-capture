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
        if (!["desk","reading","series","courses","places","study","exercise","douban","music"].includes(kind)) return;
        await dv.view(base + '/scripts/' + kind, {
            base, locale, root, records, t, status, today, field, action, folder, diaryPath, ensureDay,
            linkTarget, linkLabel, courseUrl, blank, bookKey, bookMarker, bookIndex, cleanTitle, matchBook, fillBook, linkBooks,
        });
    } catch (error) {
        status.textContent = error.message ?? String(error);
    }
})();
