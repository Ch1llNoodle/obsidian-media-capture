await (async () => {
    const { host, t, base, today, ensureDay, records, status } = input;
    const document = host.ownerDocument;
    const ns = 'http://www.w3.org/2000/svg';
    const dailyPrefix = `${base}/daily/`;

    function parseWeight(value) {
        if (value == null || value === '' || typeof value === 'boolean') return null;
        if (typeof value === 'number') return Number.isFinite(value) && value > 0 && value < 500 ? value : null;
        const match = /^\s*(\d+(?:\.\d+)?)\s*(?:kg)?\s*$/i.exec(String(value));
        if (!match) return null;
        const num = Number(match[1]);
        return Number.isFinite(num) && num > 0 && num < 500 ? num : null;
    }

    function parseFrontmatterWeight(text) {
        const fm = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text ?? '');
        if (!fm) return null;
        const line = /^weight:\s*(.+?)\s*$/m.exec(fm[1]);
        return line ? parseWeight(line[1].replace(/^["']|["']$/g, '')) : null;
    }

    function shiftDate(iso, days) {
        const ms = Date.parse(`${iso}T00:00:00Z`) + days * 86400000;
        return new Date(ms).toISOString().slice(0, 10);
    }

    const card = host.createDiv({ cls: 'capture-sample-weight' });
    const head = card.createDiv({ cls: 'capture-weight-head' });
    head.createEl('h4', { text: t('体重趋势') });
    const rangeRow = head.createDiv({ attr: { role: 'group', 'aria-label': t('时间范围') } });
    const rangeButtons = [];
    let range = 'all';
    let weights = [];

    const form = card.createDiv({ cls: 'capture-weight-form' });
    const dateLabel = form.createEl('label');
    dateLabel.createEl('span', { text: t('体重日期') + ' ' });
    const dateInput = dateLabel.createEl('input', { type: 'date' });
    dateInput.value = today();
    dateInput.setAttribute('aria-label', t('体重日期'));

    const valueLabel = form.createEl('label');
    valueLabel.createEl('span', { text: t('体重（kg）') + ' ' });
    const valueInput = valueLabel.createEl('input', { type: 'number', attr: { step: '0.1', min: '20', max: '300', inputmode: 'decimal', placeholder: '—' } });
    valueInput.setAttribute('aria-label', t('体重（kg）'));

    const saveBtn = form.createEl('button', { text: t('保存体重'), attr: { type: 'button' } });
    const chartHost = card.createDiv({ cls: 'capture-weight-chart' });

    function syncInputForDate() {
        const match = weights.find(item => item.date === dateInput.value);
        valueInput.value = match ? String(match.value) : '';
    }

    async function loadWeights(changedDate, changedWeight) {
        const todayIso = today();
        const found = [];
        for (const file of app.vault.getMarkdownFiles()) {
            if (!file.path.startsWith(dailyPrefix)) continue;
            const fileName = file.path.slice(dailyPrefix.length);
            const match = /^(\d{4}-\d{2}-\d{2})\.md$/.exec(fileName);
            if (!match) continue;
            const date = match[1];
            if (date > todayIso) continue;
            if (date === changedDate) {
                if (changedWeight !== null) found.push({ date, path: file.path, value: changedWeight });
                continue;
            }
            const cached = app.metadataCache.getFileCache(file)?.frontmatter;
            let weight = cached && 'weight' in cached ? parseWeight(cached.weight) : null;
            if (weight === null && (!cached || !('weight' in cached))) {
                const raw = await app.vault.read(file);
                weight = parseFrontmatterWeight(raw);
            }
            if (weight !== null) found.push({ date, path: file.path, value: weight });
        }
        found.sort((a, b) => a.date.localeCompare(b.date));
        weights = found;
    }

    function renderChart() {
        chartHost.empty();
        for (const [key, button] of rangeButtons) {
            button.setAttribute('aria-pressed', String(range === key));
        }
        const todayIso = today();
        const cutoff = range === '30d' ? shiftDate(todayIso, -29) : range === '90d' ? shiftDate(todayIso, -89) : null;
        const points = cutoff ? weights.filter(item => item.date >= cutoff) : weights;
        if (!points.length) {
            chartHost.createEl('p', {
                text: weights.length ? t('当前时间范围内暂无体重记录。') : t('暂无体重记录。填写日期与体重并保存后自动生成折线图。'),
                cls: 'capture-weight-empty',
            });
            return;
        }

        const values = points.map(p => p.value);
        const latest = points[points.length - 1];
        const first = points[0];
        const minVal = Math.min(...values);
        const maxVal = Math.max(...values);
        const avgVal = values.reduce((sum, v) => sum + v, 0) / values.length;
        const diff = latest.value - first.value;

        const stats = chartHost.createDiv({ cls: 'capture-weight-stats' });
        stats.createEl('span', { text: t('最新 {0} kg（{1}）', latest.value.toFixed(1), latest.date), cls: 'capture-weight-latest' });
        if (points.length >= 2) {
            const signed = `${diff > 0 ? '+' : ''}${diff.toFixed(1)}`;
            stats.createEl('span', { text: t('变化 {0} kg', signed), cls: 'capture-weight-meta' });
        }
        stats.createEl('span', { text: t('最低 {0} · 最高 {1} · 均 {2} kg', minVal.toFixed(1), maxVal.toFixed(1), avgVal.toFixed(1)), cls: 'capture-weight-meta' });

        const width = 680, height = 210;
        const pad = { top: 16, right: 20, bottom: 28, left: 46 };
        const plotW = width - pad.left - pad.right;
        const plotH = height - pad.top - pad.bottom;
        const span = maxVal - minVal;
        const yPad = span < 0.8 ? 1 : Math.max(0.5, span * 0.18);
        const yMin = Math.floor((minVal - yPad) * 2) / 2;
        const yMax = Math.ceil((maxVal + yPad) * 2) / 2;
        const yRange = Math.max(0.5, yMax - yMin);

        const dayMs = points.map(p => Date.parse(`${p.date}T00:00:00Z`));
        const minDay = dayMs[0];
        const maxDay = dayMs[dayMs.length - 1];
        const dayRange = Math.max(1, maxDay - minDay);
        const xOf = ms => points.length === 1 ? pad.left + plotW / 2 : pad.left + ((ms - minDay) / dayRange) * plotW;
        const yOf = val => pad.top + (1 - (val - yMin) / yRange) * plotH;

        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        svg.setAttribute('class', 'capture-weight-svg');
        svg.setAttribute('aria-label', t('体重变化折线图'));
        chartHost.append(svg);

        const gradId = 'capture-weight-grad-' + Math.random().toString(36).slice(2);
        const defs = document.createElementNS(ns, 'defs');
        const grad = document.createElementNS(ns, 'linearGradient');
        for (const [k, v] of Object.entries({ id: gradId, x1: '0', y1: '0', x2: '0', y2: '1' })) grad.setAttribute(k, v);
        const stop1 = document.createElementNS(ns, 'stop');
        for (const [k, v] of Object.entries({ offset: '0%', 'stop-color': 'var(--interactive-accent)', 'stop-opacity': '0.22' })) stop1.setAttribute(k, v);
        const stop2 = document.createElementNS(ns, 'stop');
        for (const [k, v] of Object.entries({ offset: '100%', 'stop-color': 'var(--interactive-accent)', 'stop-opacity': '0' })) stop2.setAttribute(k, v);
        grad.append(stop1, stop2);
        defs.append(grad);
        svg.append(defs);

        const ticks = 4;
        for (let i = 0; i <= ticks; i++) {
            const val = yMin + (yRange * i) / ticks;
            const y = yOf(val);
            const line = document.createElementNS(ns, 'line');
            for (const [k, v] of Object.entries({ x1: String(pad.left), x2: String(width - pad.right), y1: y.toFixed(1), y2: y.toFixed(1), class: 'capture-weight-grid' })) line.setAttribute(k, v);
            svg.append(line);
            const label = document.createElementNS(ns, 'text');
            for (const [k, v] of Object.entries({ x: String(pad.left - 8), y: (y + 3.5).toFixed(1), 'text-anchor': 'end', class: 'capture-weight-axis' })) label.setAttribute(k, v);
            label.textContent = val.toFixed(1);
            svg.append(label);
        }

        const coords = points.map((p, idx) => ({ ...p, x: xOf(dayMs[idx]), y: yOf(p.value) }));
        if (coords.length >= 2) {
            const linePath = coords.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
            const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L${coords[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;
            const area = document.createElementNS(ns, 'path');
            area.setAttribute('d', areaPath);
            area.setAttribute('fill', `url(#${gradId})`);
            svg.append(area);
            const stroke = document.createElementNS(ns, 'path');
            stroke.setAttribute('d', linePath);
            stroke.setAttribute('class', 'capture-weight-line');
            svg.append(stroke);
        }

        const maxXLabels = Math.min(coords.length, 6);
        const xIndices = new Set();
        if (maxXLabels === 1) xIndices.add(0);
        else {
            for (let i = 0; i < maxXLabels; i++) xIndices.add(Math.round((i * (coords.length - 1)) / (maxXLabels - 1)));
        }
        for (const idx of xIndices) {
            const pt = coords[idx];
            const tx = document.createElementNS(ns, 'text');
            const anchor = idx === 0 && coords.length > 1 ? 'start' : idx === coords.length - 1 && coords.length > 1 ? 'end' : 'middle';
            for (const [k, v] of Object.entries({ x: pt.x.toFixed(1), y: String(height - 8), 'text-anchor': anchor, class: 'capture-weight-axis' })) tx.setAttribute(k, v);
            tx.textContent = pt.date.slice(5);
            svg.append(tx);
        }

        for (const pt of coords) {
            const dot = document.createElementNS(ns, 'circle');
            for (const [k, v] of Object.entries({
                cx: pt.x.toFixed(1),
                cy: pt.y.toFixed(1),
                r: coords.length > 45 ? '3' : '4',
                class: 'capture-weight-point',
                tabindex: '0',
                role: 'button',
                'aria-label': `${pt.date} · ${pt.value} kg`,
            })) dot.setAttribute(k, v);
            const open = async () => {
                const targetFile = app.vault.getAbstractFileByPath(pt.path);
                if (targetFile) await app.workspace.getLeaf(false).openFile(targetFile);
            };
            dot.addEventListener('click', () => { void open(); });
            dot.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); void open(); }
            });
            svg.append(dot);
        }
    }

    for (const [key, label] of [['30d', t('30天')], ['90d', t('90天')], ['all', t('全部')]]) {
        const button = rangeRow.createEl('button', { text: label, attr: { type: 'button' } });
        button.addEventListener('click', () => { range = key; renderChart(); });
        rangeButtons.push([key, button]);
    }

    dateInput.addEventListener('change', syncInputForDate);
    saveBtn.addEventListener('click', async () => {
        saveBtn.disabled = true;
        status.textContent = t('处理中…');
        try {
            const raw = valueInput.value.trim();
            if (raw === '') {
                const existingPath = `${dailyPrefix}${dateInput.value}.md`;
                if (app.vault.getAbstractFileByPath(existingPath)) {
                    await records.metadata(existingPath, data => { delete data.weight; });
                }
                await loadWeights(dateInput.value, null);
                syncInputForDate();
                renderChart();
                status.textContent = t('已清除该日体重。');
                return;
            }
            const parsed = parseWeight(raw);
            if (parsed === null) throw Error(t('请填写有效的体重数值（kg）。'));
            const rounded = Math.round(parsed * 100) / 100;
            const path = await ensureDay(dateInput.value);
            await records.metadata(path, data => { data.weight = rounded; });
            await loadWeights(dateInput.value, rounded);
            syncInputForDate();
            renderChart();
            status.textContent = t('已保存体重：{0} kg。', rounded);
        } catch (error) {
            status.textContent = error.message ?? String(error);
        } finally {
            saveBtn.disabled = false;
        }
    });

    await loadWeights();
    syncInputForDate();
    renderChart();
})();
