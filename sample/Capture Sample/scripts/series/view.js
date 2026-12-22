await (async () => {
    const { base, root, records, t, status, today, field, action, diaryPath, ensureDay } = input;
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
})();
