<%*
const records = app.plugins.plugins['media-capture'].records;
const fresh = () => records.daily();
const sources = fresh();
const retry = async (run) => (await run(sources)) ?? (await run(fresh()));
const fallbackMoon = (title) => {
    const phases = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(title) ? Date.parse(title + 'T12:00:00Z') : NaN;
    const baseMs = Number.isNaN(parsed) ? Date.now() : parsed;
    const days = (baseMs - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
    const cycle = 29.53058867;
    const phase = ((days % cycle) + cycle) % cycle;
    return phases[Math.floor((phase / cycle) * 8 + 0.5) % 8];
};
const poetryPromise = retry(s => s.poetry());
const location = await retry(s => s.location());
const [weather, moonValue] = await Promise.all([retry(s => s.weather(location?.adcode ?? '110000')), sources.moon(location?.city ?? '北京')]);
const moon = moonValue ?? fallbackMoon(tp.file.title);
const [greeting, poetry] = await Promise.all([retry(s => s.greeting('写一句温和简短的日常问候，30字以内。只输出问候语。')), poetryPromise]);
const weatherLine = weather ? `${weather.dayweather} / ${weather.nightweather}${weather.daytemp != null && weather.nighttemp != null ? `（${weather.daytemp}℃ ~ ${weather.nighttemp}℃）` : ''}` : '未获取天气';
const lines = ['### ' + tp.file.title, '', '位置：' + (location?.city ?? '未获取位置'), '', '天气：' + weatherLine, '', '月相：' + moon, '', greeting ?? '祝你今天过得轻松。', ''].map(records.markdownText);
if (poetry?.content) {
    const attribution = [poetry.dynasty, poetry.author].filter(Boolean).join(' · ') + (poetry.title ? '《' + poetry.title + '》' : '');
    lines.push('> ' + records.markdownText(poetry.content + (attribution ? ' —— ' + attribution : '')), '');
}
lines.push('## Notes', '');
tR += lines.join(String.fromCharCode(10));
%>
