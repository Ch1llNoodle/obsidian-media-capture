// Only files indexed in the distributed ZIP are eligible. Never remove folders or change vault settings.
await (async () => {
    const {base, locale, action, status, t, langBar} = input;
    const {vault} = app;
    const manifest = vault.getFileByPath(base + '/scripts/pages.json');
    if (!manifest || !vault.trash || !crypto.subtle) return;
    const pages = JSON.parse(await vault.read(manifest));
    if (!Object.hasOwn(pages, locale)) return;
    const files = Object.entries(pages).flatMap(([lang, entries]) => {
        if (lang === locale || !['en','zh','fr','de','ja'].includes(lang)) return [];
        const dir = lang === 'en' ? '' : (lang === 'zh' ? 'zh-CN' : lang) + '/';
        return Object.entries(entries).filter(([name]) => /^[^./\\:]+\.md$/.test(name))
            .map(([name, digest]) => ({path: base + '/' + dir + name, digest}));
    });
    async function unchanged({path, digest}) {
        const file = vault.getFileByPath(path);
        if (!file) return false;
        const bytes = new TextEncoder().encode((await vault.read(file)).replace(/\r\n/g, '\n'));
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
        return file.path === path && Array.from(hash, x => x.toString(16).padStart(2,'0')).join('') === digest;
    }
    let busy = false;
    function show() {
        langBar.empty();
        if (!files.some(item => vault.getFileByPath(item.path))) return;
        action(langBar, t('仅保留当前语言'), async () => {
            const existing = files.filter(item => vault.getFileByPath(item.path));
            const targets = [];
            for (const item of existing) if (await unchanged(item)) targets.push(item);
            langBar.empty();
            const skipped = existing.length - targets.length;
            if (skipped) text(t('已保留 {0} 个修改过的页面。', skipped));
            if (!targets.length) return;
            text(t('将其他语言示例（{0} 个文件）移至回收站？', targets.length));
            const details = langBar.createEl('details');
            details.createEl('summary', { text: t('查看文件') });
            for (const item of targets) details.createDiv({text:item.path});
            action(langBar, t('确认移至回收站'), async () => {
                if (busy) return;
                busy = true;
                langBar.empty();
                let removed = 0;
                try {
                    for (const item of targets) {
                        const file = vault.getFileByPath(item.path);
                        if (!file || !await unchanged(item) || file.path !== item.path) continue;
                        await vault.trash(file, false);
                        removed++;
                    }
                    status.textContent = t('已将其他语言示例（{0} 个文件）移至回收站。', removed);
                    if (existing.length > removed) status.textContent += ' ' + t('已保留 {0} 个修改过的页面。', existing.length - removed);
                } finally {
                    busy = false;
                    show();
                }
            });
            action(langBar, t('取消'), show);
        });
    }
    function text(value) { langBar.createEl('span', { text: value }); }
    show();
})();
