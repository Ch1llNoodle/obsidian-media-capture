import { t } from './i18n';
import type { App, RequestUrlParam } from 'obsidian';
import { request } from './request';
import { safeCover } from './metadata-helpers';
import { safeName, vaultPath } from './vault-path';
import { ensureFolder, isVaultFile } from './storage';
import { errorMessage } from './validation';
import { readArtwork, sameArtwork } from './artwork';

const maxBytes = 10 * 1024 * 1024;
let pending = 0;

export async function cacheCover(app: App, input: string, folder: string, stem: string, candidates: readonly string[] = [], showCandidates: readonly string[] = [], active: () => void = () => {}): Promise<string> {
    active();
    const url = safeCover(input);
    if (!url) throw new Error(t("封面地址无效。"));
    vaultPath(folder, '', app.vault.configDir);
    const name = safeName(stem);
    const options: RequestUrlParam = { url, throw: false };
    if (new URL(url).hostname.endsWith('.doubanio.com')) options.headers = { Referer: 'https://www.douban.com/' };
    let response;
    if (pending >= 4) throw new Error(t('Image decode timed out'));
    pending++;
    try { response = await request(options, active); }
    catch (error) { throw new Error(t("下载封面失败：{0}", errorMessage(error))); }
    finally { pending--; }
    if (response.status !== 200) throw new Error(t("下载封面失败：图片服务器返回 HTTP {0}", response.status));
    if (Number(response.headers?.['content-length']) > maxBytes || response.arrayBuffer.byteLength > maxBytes) throw new Error(t("封面超过 10 MB，未保存"));
    const bytes = new Uint8Array(response.arrayBuffer);
    const extension = bytes[0] === 0xff && bytes[1] === 0xd8 ? 'jpg'
        : bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 ? 'png'
        : String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP' ? 'webp'
        : /^GIF8[79]a$/.test(String.fromCharCode(...bytes.slice(0, 6))) ? 'gif'
        : String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp' && /^(avif|avis)$/.test(String.fromCharCode(...bytes.slice(8, 12))) ? 'avif' : '';
    if (!extension) throw new Error(t("图片服务器返回了无法识别的图片格式（{0} 字节）", bytes.length));
    const incoming = await readArtwork(response.arrayBuffer);
    if (typeof Image !== 'undefined' && typeof document !== 'undefined' && !incoming) throw new Error(t('Image decode failed'));
    active();
    // Reuse reads within this operation only; no persistent artwork cache.
    const images = new Map<string, ArrayBuffer>();
    const readImage = async (path: string): Promise<ArrayBuffer | undefined> => {
        const cached = images.get(path);
        if (cached) return cached;
        const file = app.vault.getAbstractFileByPath(path);
        if (!isVaultFile(file) || file.stat?.size > maxBytes) return;
        const saved = await app.vault.readBinary(file);
        if (images.size >= 4) images.clear();
        images.set(path, saved);
        return saved;
    };
    const sameBytes = async (path: string): Promise<boolean> => {
        const file = app.vault.getAbstractFileByPath(path);
        if (!isVaultFile(file) || (file.stat && file.stat.size !== bytes.length)) return false;
        const image = await readImage(path);
        if (!image) return false;
        const saved = new Uint8Array(image);
        return saved.length === bytes.length && saved.every((value, index) => value === bytes[index]);
    };
    // Only images referenced by this plugin's configured logs or metadata are candidates.
    for (const candidate of new Set(candidates)) {
        try { vaultPath(candidate, '', app.vault.configDir); } catch { continue; }
        if (candidate.startsWith(folder + '/') && await sameBytes(candidate)) return candidate;
    }
    if (showCandidates.length) {
        if (incoming) for (const candidate of new Set(showCandidates)) {
            try { vaultPath(candidate, '', app.vault.configDir); } catch { continue; }
            if (!candidate.startsWith(folder + '/')) continue;
            const image = await readImage(candidate);
            if (!image) continue;
            const saved = await readArtwork(image);
            if (saved && sameArtwork(incoming, saved)) return candidate;
        }
    }
    const base = `${folder}/${name}`;
    let path = `${base}.${extension}`;
    let digest: string | undefined;
    for (let suffix = 1; app.vault.getAbstractFileByPath(path); suffix++) {
        if (await sameBytes(path)) return path;
        if (!digest) {
            let first = 2166136261;
            for (const byte of bytes) first = Math.imul(first ^ byte, 16777619);
            digest = (first >>> 0).toString(16).padStart(8, '0');
        }
        path = `${base}-${digest}${suffix > 1 ? "-" + suffix : ""}.${extension}`;
    }
    active();
    await ensureFolder(app.vault, folder);
    active();
    await app.vault.createBinary(path, response.arrayBuffer);
    return path;
}
