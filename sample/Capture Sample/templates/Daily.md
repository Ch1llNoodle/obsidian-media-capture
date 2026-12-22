<%*
const labels = {
    en: ["Location: ","Location unavailable","Weather: ","Weather unavailable","Moon phase: ","Have a peaceful day.","Write a short, gentle daily greeting in English. Reply with only the greeting, under 25 words."],
    zh: ["位置：","未获取位置","天气：","未获取天气","月相：","祝你今天过得轻松。","写一句温和简短的日常问候，30字以内。只输出问候语。"],
    fr: ["Lieu: ","Lieu indisponible","Météo: ","Météo indisponible","Phase lunaire: ","Passez une journée paisible.","Écris un bref message quotidien chaleureux en français. Réponds uniquement par le message, en moins de 25 mots."],
    ja: ["場所：","場所を取得できません","天気：","天気を取得できません","月相：","穏やかな一日になりますように。","日本語で短く穏やかな毎日の挨拶を1文だけ書いてください。挨拶文のみを30文字以内で出力してください。"],
    de: ["Ort: ","Ort nicht verfügbar","Wetter: ","Wetter nicht verfügbar","Mondphase: ","Hab einen ruhigen Tag.","Schreibe eine kurze, freundliche tägliche Begrüßung auf Deutsch. Antworte nur mit der Begrüßung, unter 25 Wörtern."],
};
const language = (tp.obsidian?.getLanguage?.() ?? 'en').split('-')[0];
const [locationLabel, noLocation, weatherLabel, noWeather, moonLabel, fallback, prompt] = labels[language] ?? labels.en;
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
const [greeting, poetry] = await Promise.all([retry(s => s.greeting(prompt)), poetryPromise]);
const weatherLine = weather ? `${weather.dayweather} / ${weather.nightweather}${weather.daytemp != null && weather.nighttemp != null ? ` (${weather.daytemp}°C ~ ${weather.nighttemp}°C)` : ''}` : noWeather;
const lines = ['### ' + tp.file.title, '', locationLabel + (location?.city ?? noLocation), '', weatherLabel + weatherLine, '', moonLabel + moon, '', greeting ?? fallback, ''].map(records.markdownText);
if (poetry?.content) {
    const attribution = [poetry.dynasty, poetry.author, poetry.title].filter(Boolean).join(' · ');
    lines.push('> ' + records.markdownText(poetry.content + (attribution ? ' — ' + attribution : '')), '');
}
lines.push('## Notes', '');
tR += lines.join(String.fromCharCode(10));
%>
