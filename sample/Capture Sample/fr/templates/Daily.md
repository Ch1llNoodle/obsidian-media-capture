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
const [weather, moonValue] = await Promise.all([retry(s => s.weather(location?.adcode ?? '110000')), sources.moon(location?.city ?? 'Beijing')]);
const moon = moonValue ?? fallbackMoon(tp.file.title);
const [greeting, poetry] = await Promise.all([retry(s => s.greeting("Écris un bref message quotidien chaleureux en français. Réponds uniquement par le message, en moins de 25 mots.")), poetryPromise]);
const weatherLine = weather ? `${weather.dayweather} / ${weather.nightweather}${weather.daytemp != null && weather.nighttemp != null ? ` (${weather.daytemp} °C ~ ${weather.nighttemp} °C)` : ''}` : "Météo indisponible";
const lines = ['### ' + tp.file.title, '', "Lieu: " + (location?.city ?? "Lieu indisponible"), '', "Météo: " + weatherLine, '', "Phase lunaire: " + moon, '', greeting ?? "Passez une journée paisible.", ''].map(records.markdownText);
if (poetry?.content) {
    const attribution = [poetry.author, poetry.title].filter(Boolean).join(' · ');
    lines.push('> ' + records.markdownText(poetry.content + (attribution ? ' — ' + attribution : '')), '');
}
lines.push('## Notes', '');
tR += lines.join(String.fromCharCode(10));
%>
