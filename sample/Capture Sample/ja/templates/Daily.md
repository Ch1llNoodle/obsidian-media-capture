<%*
const sources = app.plugins.plugins['media-capture'].records.daily();
const poetryPromise = sources.poetry();
const location = await sources.location();
const [weather, moon] = await Promise.all([sources.weather(location?.adcode ?? '110000'), sources.moon(location?.city ?? 'Beijing')]);
const [greeting, poetry] = await Promise.all([sources.greeting("日本語で短く穏やかな毎日の挨拶を1文だけ書いてください。挨拶文のみを30文字以内で出力してください。"), poetryPromise]);
const lines = ['### ' + tp.file.title, '', "場所：" + (location?.city ?? "場所を取得できません"), '', "天気：" + (weather ? weather.dayweather + ' / ' + weather.nightweather : "天気を取得できません"), '', "月相：" + (moon ?? "月相を取得できません"), '', greeting ?? "穏やかな一日になりますように。", ''];
if (poetry?.content) {
    const attribution = [poetry.author, poetry.title].filter(Boolean).join(' · ');
    lines.push('> ' + poetry.content + (attribution ? ' — ' + attribution : ''), '');
}
lines.push('## Notes', '');
tR += lines.join(String.fromCharCode(10));
%>