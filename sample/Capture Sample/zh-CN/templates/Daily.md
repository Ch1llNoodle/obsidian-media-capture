<%*
const sources = app.plugins.plugins['media-capture'].records.daily();
const poetryPromise = sources.poetry();
const location = await sources.location();
const [weather, moon] = await Promise.all([sources.weather(location?.adcode ?? '110000'), sources.moon(location?.city ?? '北京')]);
const [greeting, poetry] = await Promise.all([sources.greeting('写一句温和简短的日常问候，30字以内。只输出问候语。'), poetryPromise]);
const lines = ['### ' + tp.file.title, '', '位置：' + (location?.city ?? '未获取位置'), '', '天气：' + (weather ? weather.dayweather + ' / ' + weather.nightweather : '未获取天气'), '', '月相：' + (moon ?? '未获取月相'), '', greeting ?? '祝你今天过得轻松。', ''];
if (poetry?.content) {
    const attribution = [poetry.dynasty, poetry.author].filter(Boolean).join(' · ') + (poetry.title ? '《' + poetry.title + '》' : '');
    lines.push('> ' + poetry.content + (attribution ? ' —— ' + attribution : ''), '');
}
lines.push('## Notes', '');
tR += lines.join(String.fromCharCode(10));
%>
