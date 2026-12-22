await (async () => {
    const { base, root, records, t, status, today, field, action, diaryPath, ensureDay, courseUrl } = input;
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
})();
