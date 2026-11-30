// Builds build/icon.png (1024), build/icon.ico and build/icon.icns from build/icon.svg, and copies
// the PNG to desktop/build/appicon.png (the Go app's icon).
// macOS only: it uses headless Chrome (through Playwright) to draw the SVG, `sips` to resize and
// `iconutil` for .icns. On Linux/Windows, just use the committed files.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const build = path.join(root, 'build');
const png = path.join(build, 'icon.png');

// Draws the SVG at exactly 1024x1024 with a transparent background in headless Chrome (the
// installed Google Chrome, as the browser tests use; it never opens a window).
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 1024 },
    deviceScaleFactor: 1,
  });
  const svg = readFileSync(path.join(build, 'icon.svg'), 'utf8').replace(
    '<svg ',
    '<svg style="display:block" ',
  );
  await page.setContent(`<body style="margin:0;background:transparent">${svg}</body>`);
  await page.screenshot({
    path: png,
    omitBackground: true,
    clip: { x: 0, y: 0, width: 1024, height: 1024 },
  });
} finally {
  await browser.close();
}

// Resizes the master PNG to a square size with sips.
const resize = (size, out) =>
  execFileSync('sips', ['-z', String(size), String(size), png, '--out', out], { stdio: 'ignore' });
const work = mkdtempSync(path.join(tmpdir(), 'vs-icons-'));

// .icns: an .iconset folder of the sizes macOS expects, converted by iconutil.
const iconset = path.join(work, 'icon.iconset');
mkdirSync(iconset);
for (const size of [16, 32, 128, 256, 512]) {
  resize(size, path.join(iconset, `icon_${size}x${size}.png`));
  resize(size * 2, path.join(iconset, `icon_${size}x${size}@2x.png`));
}
execFileSync('iconutil', ['-c', 'icns', iconset, '-o', path.join(build, 'icon.icns')]);

// .ico: a small container holding PNG images (supported by Windows Vista and newer).
const sizes = [16, 24, 32, 48, 64, 128, 256];
const images = sizes.map((size) => {
  const file = path.join(work, `ico-${size}.png`);
  resize(size, file);
  return { size, data: readFileSync(file) };
});
const header = Buffer.alloc(6);
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(images.length, 4);
let offset = 6 + 16 * images.length;
const entries = images.map(({ size, data }) => {
  const entry = Buffer.alloc(16);
  entry.writeUInt8(size === 256 ? 0 : size, 0); // width (0 means 256)
  entry.writeUInt8(size === 256 ? 0 : size, 1); // height
  entry.writeUInt16LE(1, 4); // colour planes
  entry.writeUInt16LE(32, 6); // bits per pixel
  entry.writeUInt32LE(data.length, 8);
  entry.writeUInt32LE(offset, 12);
  offset += data.length;
  return entry;
});
writeFileSync(
  path.join(build, 'icon.ico'),
  Buffer.concat([header, ...entries, ...images.map((i) => i.data)]),
);
rmSync(work, { recursive: true, force: true });
copyFileSync(png, path.join(root, 'desktop', 'build', 'appicon.png'));
console.log('wrote icon.png, icon.ico, icon.icns in build/ and desktop/build/appicon.png');
