<%*
const sources = app.plugins.plugins['media-capture'].records.daily();
const poetryPromise = sources.poetry();
const location = await sources.location();
const [weather, moon] = await Promise.all([sources.weather(location?.adcode ?? '110000'), sources.moon(location?.city ?? 'Beijing')]);
const [greeting, poetry] = await Promise.all([sources.greeting("Écris un bref message quotidien chaleureux en français. Réponds uniquement par le message, en moins de 25 mots."), poetryPromise]);
const lines = ['### ' + tp.file.title, '', "Lieu: " + (location?.city ?? "Lieu indisponible"), '', "Météo: " + (weather ? weather.dayweather + ' / ' + weather.nightweather : "Météo indisponible"), '', "Phase lunaire: " + (moon ?? "Phase lunaire indisponible"), '', greeting ?? "Passez une journée paisible.", ''];
if (poetry?.content) {
    const attribution = [poetry.author, poetry.title].filter(Boolean).join(' · ');
    lines.push('> ' + poetry.content + (attribution ? ' — ' + attribution : ''), '');
}
lines.push('## Notes', '');
tR += lines.join(String.fromCharCode(10));
%>
