/* global document -- used inside page.evaluate(), which runs in the browser */
// Screenshots the development component gallery in dark, light and Plain mode (headless, nothing
// appears on screen). Usage: node scripts/gallery-shots.mjs <output folder>
// Elements marked data-force="hover|active|focus-visible" are forced into that state through the
// browser's DevTools protocol, so every state can be seen in one picture.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const out = path.resolve(process.argv[2] ?? 'gallery-shots');
mkdirSync(out, { recursive: true });
const server = await createServer({
  configFile: path.resolve('vite.config.js'),
  server: { port: 5190, strictPort: true },
  logLevel: 'error',
});
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const modes = {
  dark: { theme: 'dark' },
  light: { theme: 'light' },
  'plain-dark': { theme: 'dark', plain: true },
  'plain-light': { theme: 'light', plain: true },
};
const errors = [];
for (const [name, mode] of Object.entries(modes)) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  await page.goto('http://localhost:5190/gallery.html');
  await page.waitForSelector('.g-section');
  await page.evaluate(({ theme, plain }) => {
    document.documentElement.dataset.theme = theme;
    if (plain) document.documentElement.dataset.effects = 'off';
  }, mode);
  await page.evaluate(() => document.fonts.ready);
  const cdp = await context.newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', {
    nodeId: root.nodeId,
    selector: '[data-force]',
  });
  for (const nodeId of nodeIds) {
    const { attributes } = await cdp.send('DOM.getAttributes', { nodeId });
    const state = attributes[attributes.indexOf('data-force') + 1];
    await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [state] });
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, `gallery-${name}.png`), fullPage: true });
  await context.close();
}
await browser.close();
await server.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Gallery screenshots written to ${out}`);
