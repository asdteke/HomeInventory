// Places the HomeInventory logo on the launcher icon: one flat tile, no inner frames.
// Usage: node scripts/app-icon.mjs [--preview file.png]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TILE = '#17171a';
const logo = readFileSync(path.join(root, 'client/public/brand/logo-symbol-dark.svg'));
const [, , LOGO_WIDTH, LOGO_HEIGHT] = String(logo).match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);

/** 'mac' keeps Apple's margin around the tile; 'full' fills the canvas for Windows and Linux. */
async function icon(shape, size) {
    const [inset, radius, width] = { mac: [100, 186, 580], full: [0, 230, 730] }[shape];
    const tileSize = 1024 - inset * 2;
    const height = Math.round((width * LOGO_HEIGHT) / LOGO_WIDTH);
    const tile = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect x="${inset}" y="${inset}" width="${tileSize}" height="${tileSize}" rx="${radius}" fill="${TILE}"/></svg>`);
    const mark = await sharp(logo, { density: 300 }).resize(width, height).png().toBuffer();
    // The roof is light and the base is heavy, so the optical centre sits slightly above the middle.
    const full = await sharp(tile).composite([{ input: mark, left: Math.round((1024 - width) / 2), top: Math.round((1024 - height) / 2) - 14 }]).png().toBuffer();
    return sharp(full).resize(size, size).png().toBuffer();
}

/** A PNG-compressed .ico, readable since Windows Vista. */
function ico(images) {
    const head = Buffer.alloc(6 + images.length * 16);
    head.writeUInt16LE(1, 2);
    head.writeUInt16LE(images.length, 4);
    let offset = head.length;
    images.forEach(({ size, data }, index) => {
        const at = 6 + index * 16;
        head[at] = head[at + 1] = size === 256 ? 0 : size;
        head.writeUInt16LE(1, at + 4);
        head.writeUInt16LE(32, at + 6);
        head.writeUInt32LE(data.length, at + 8);
        head.writeUInt32LE(offset, at + 12);
        offset += data.length;
    });
    return Buffer.concat([head, ...images.map(({ data }) => data)]);
}

const previewAt = process.argv.indexOf('--preview');
if (previewAt > 0) {
    const layers = [];
    for (const [shape, top] of [['mac', 20], ['full', 340]]) {
        for (const [left, size] of [[20, 300], [350, 128], [500, 64], [585, 32], [635, 16]]) layers.push({ input: await icon(shape, size), left, top });
    }
    await sharp({ create: { width: 680, height: 660, channels: 4, background: '#5b6784' } }).composite(layers).png().toFile(process.argv[previewAt + 1]);
} else {
    const icons = path.join(root, 'apps/launcher/src-tauri/icons');
    for (const [name, size] of [['32x32', 32], ['64x64', 64], ['128x128', 128], ['128x128@2x', 256], ['icon', 512], ['source', 1024]]) {
        writeFileSync(path.join(icons, `${name}.png`), await icon('full', size));
    }
    writeFileSync(path.join(icons, 'icon.ico'), ico(await Promise.all([16, 24, 32, 48, 64, 256].map(async (size) => ({ size, data: await icon('full', size) })))));
    if (process.platform === 'darwin') {
        const set = path.join(icons, 'icon.iconset');
        mkdirSync(set, { recursive: true });
        for (const size of [16, 32, 128, 256, 512]) {
            writeFileSync(path.join(set, `icon_${size}x${size}.png`), await icon('mac', size));
            writeFileSync(path.join(set, `icon_${size}x${size}@2x.png`), await icon('mac', size * 2));
        }
        execFileSync('iconutil', ['-c', 'icns', '-o', path.join(icons, 'icon.icns'), set]);
        rmSync(set, { recursive: true });
    }
}
