const { base, root, records, t, status, field, action } = input;
const SILENT_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const form = root.createDiv({ cls: 'cs-music-form' });
const urlInput = field(t('网易云单曲链接'), 'text', '');
urlInput.placeholder = 'https://music.163.com/#/song?id=186016';
form.appendChild(urlInput.parentElement);

const card = root.createDiv({ cls: 'cs-music-card' });
card.hidden = true;

let currentSong = null;
let audio = null;
let priming = false;
let seeking = false;

function formatTime(sec) {
    const total = Math.max(0, Math.floor(Number(sec) || 0));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function renderSong(song) {
    currentSong = song;
    card.replaceChildren();
    card.hidden = false;

    const coverBox = card.createDiv({ cls: 'cs-music-cover' });
    const file = song.cover ? app.vault.getAbstractFileByPath(song.cover) : null;
    const src = file ? app.vault.getResourcePath(file) : (/^https:\/\//i.test(song.cover ?? '') ? song.cover : '');
    if (src) {
        const img = coverBox.createEl('img');
        img.src = src;
        img.alt = song.title;
    }

    const body = card.createDiv({ cls: 'cs-music-body' });
    body.createDiv({ cls: 'cs-music-title', text: song.title });
    const sub = [song.artistText, song.album].filter(Boolean).join(' · ');
    if (sub) body.createDiv({ cls: 'cs-music-sub', text: sub });

    const controls = body.createDiv({ cls: 'cs-music-controls' });
    const playBtn = controls.createEl('button', { cls: 'cs-music-play', text: t('播放') });
    playBtn.type = 'button';
    const range = controls.createEl('input', { cls: 'cs-music-range' });
    range.type = 'range';
    range.min = '0';
    range.max = '1000';
    range.value = '0';
    const timeEl = controls.createSpan({ cls: 'cs-music-time', text: `00:00 / ${song.durationMs ? formatTime(song.durationMs / 1000) : '--:--'}` });

    const sync = () => {
        if (!audio || seeking) return;
        const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (song.durationMs || 0) / 1000;
        const now = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
        range.value = duration > 0 ? String(Math.round(Math.min(1, now / duration) * 1000)) : '0';
        timeEl.textContent = `${formatTime(now)} / ${duration > 0 ? formatTime(duration) : '--:--'}`;
    };

    range.addEventListener('pointerdown', () => { seeking = true; });
    range.addEventListener('pointerup', () => { seeking = false; });
    range.addEventListener('pointercancel', () => { seeking = false; });
    range.addEventListener('change', () => {
        seeking = false;
        if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
            audio.currentTime = (Number(range.value) / 1000) * audio.duration;
        }
    });

    const ensureAudio = () => {
        if (audio) return audio;
        audio = new Audio();
        audio.preload = 'auto';
        audio.playsInline = true;
        audio.setAttribute('playsinline', '');
        audio.addEventListener('timeupdate', sync);
        audio.addEventListener('loadedmetadata', sync);
        audio.addEventListener('play', () => { if (!priming) playBtn.textContent = t('暂停'); });
        audio.addEventListener('pause', () => { if (!priming) playBtn.textContent = t('播放'); });
        audio.addEventListener('ended', () => { if (!priming) playBtn.textContent = t('播放'); });
        return audio;
    };

    playBtn.addEventListener('click', async () => {
        if (audio && !audio.paused && !priming) {
            audio.pause();
            return;
        }
        const player = ensureAudio();
        if (!player.src || player.src === SILENT_WAV) {
            priming = true;
            player.src = SILENT_WAV;
            const unlock = player.play();
            if (unlock && typeof unlock.then === 'function') {
                void unlock.then(() => { if (priming) { player.pause(); priming = false; } }).catch(() => { priming = false; });
            } else {
                priming = false;
            }
        }
        playBtn.disabled = true;
        status.textContent = t('处理中…');
        try {
            const stream = await records.services.fetchNeteaseSongUrl(currentSong.id);
            priming = false;
            if (player.src !== stream.url) player.src = stream.url;
            await player.play();
            status.textContent = stream.isTrial ? t('当前账号返回试听片段。') : '';
        } catch (error) {
            priming = false;
            status.textContent = error.message ?? String(error);
        } finally {
            playBtn.disabled = false;
        }
    });
}

action(form, t('获取歌曲'), async () => {
    const raw = urlInput.value.trim();
    if (!raw) throw Error(t('请粘贴网易云单曲链接或歌曲 ID。'));
    if (audio) { audio.pause(); audio.removeAttribute('src'); audio = null; }
    const song = await records.services.fetchNeteaseSong(raw, { imageFolder: `${base}/image` });
    renderSong(song);
    status.textContent = t('已获取歌曲：{0}', song.title);
});
