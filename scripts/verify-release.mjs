import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const PLUGIN_ID = /^[a-z0-9][a-z0-9-]*$/;

export async function verifyReleaseMetadata(root, options = {}) {
    const manifest = JSON.parse(await readFile(path.join(root, 'manifest.json'), 'utf8'));
    const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
    const versions = JSON.parse(await readFile(path.join(root, 'versions.json'), 'utf8'));

    if (typeof manifest.id !== 'string' || !PLUGIN_ID.test(manifest.id) || manifest.id.includes('obsidian') || manifest.id.endsWith('plugin')) {
        throw new Error(`Invalid plugin id in manifest.json: ${String(manifest.id)}`);
    }
    if (typeof manifest.version !== 'string' || !SEMVER.test(manifest.version)) {
        throw new Error(`Invalid semver version in manifest.json: ${String(manifest.version)}`);
    }
    if (typeof manifest.minAppVersion !== 'string' || !/^\d+\.\d+\.\d+$/.test(manifest.minAppVersion)) {
        throw new Error(`Invalid minAppVersion in manifest.json: ${String(manifest.minAppVersion)}`);
    }
    if (typeof manifest.description !== 'string' || !manifest.description.trim() || manifest.description.length > 250 || !manifest.description.endsWith('.')) {
        throw new Error('manifest.json description must be non-empty, <= 250 chars, and end with a period.');
    }
    if (pkg.version !== manifest.version) {
        throw new Error(`package.json version (${String(pkg.version)}) does not match manifest.json (${manifest.version}).`);
    }
    if (versions[manifest.version] !== manifest.minAppVersion) {
        throw new Error(`versions.json[${manifest.version}] (${String(versions[manifest.version])}) must match manifest.json minAppVersion (${manifest.minAppVersion}).`);
    }
    if (options.tag !== undefined && options.tag !== manifest.version) {
        throw new Error(`Git tag (${options.tag}) must exactly match manifest.json version (${manifest.version}) without a leading v.`);
    }
    return { manifest, pkg, versions };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
    const root = fileURLToPath(new URL('../', import.meta.url));
    const tagFlag = process.argv.indexOf('--tag');
    const tag = tagFlag >= 0 ? process.argv[tagFlag + 1] : undefined;
    await verifyReleaseMetadata(root, tag !== undefined ? { tag } : {});
    console.log('Release metadata verified.');
}
