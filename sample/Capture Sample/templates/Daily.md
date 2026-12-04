<%*
const sources = app.plugins.plugins['media-capture'].records.daily();
const poetryPromise = sources.poetry();
const location = await sources.location();
const [weather, moon] = await Promise.all([sources.weather(location?.adcode ?? '110000'), sources.moon(location?.city ?? 'Beijing')]);
const [greeting, poetry] = await Promise.all([sources.greeting("Write a short, gentle daily greeting in English. Reply with only the greeting, under 25 words."), poetryPromise]);
const lines = ['### ' + tp.file.title, '', "Location: " + (location?.city ?? "Location unavailable"), '', "Weather: " + (weather ? weather.dayweather + ' / ' + weather.nightweather : "Weather unavailable"), '', "Moon phase: " + (moon ?? "Moon phase unavailable"), '', greeting ?? "Have a peaceful day.", ''];
if (poetry?.content) {
    const attribution = [poetry.author, poetry.title].filter(Boolean).join(' · ');
    lines.push('> ' + poetry.content + (attribution ? ' — ' + attribution : ''), '');
}
lines.push('## Notes', '');
tR += lines.join(String.fromCharCode(10));
%>
