<%*
const sources = app.plugins.plugins['media-capture'].records.daily();
const poetryPromise = sources.poetry();
const location = await sources.location();
const [weather, moon] = await Promise.all([sources.weather(location?.adcode ?? '110000'), sources.moon(location?.city ?? 'Beijing')]);
const [greeting, poetry] = await Promise.all([sources.greeting("Schreibe eine kurze, freundliche tägliche Begrüßung auf Deutsch. Antworte nur mit der Begrüßung, unter 25 Wörtern."), poetryPromise]);
const lines = ['### ' + tp.file.title, '', "Ort: " + (location?.city ?? "Ort nicht verfügbar"), '', "Wetter: " + (weather ? weather.dayweather + ' / ' + weather.nightweather : "Wetter nicht verfügbar"), '', "Mondphase: " + (moon ?? "Mondphase nicht verfügbar"), '', greeting ?? "Hab einen ruhigen Tag.", ''];
if (poetry?.content) {
    const attribution = [poetry.author, poetry.title].filter(Boolean).join(' · ');
    lines.push('> ' + poetry.content + (attribution ? ' — ' + attribution : ''), '');
}
lines.push('## Notes', '');
tR += lines.join(String.fromCharCode(10));
%>