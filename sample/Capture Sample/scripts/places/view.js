await (async () => {
    const { base, root, records, t, status, today, field, action, diaryPath, ensureDay, linkTarget, linkLabel } = input;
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
})();
