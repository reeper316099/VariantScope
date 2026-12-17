// WCAG contrast helpers and a reader for the design tokens in src/styles (used by the unit test
// and by scripts/contrast-report.mjs, so both always look at the real CSS).
import { readFileSync } from 'node:fs';
import path from 'node:path';

const STYLES = path.join(import.meta.dirname, '../../src/styles');

// Returns the declarations of every rule block matching `selector` in a CSS file, as {name: value}.
function blocks(file, selector) {
  const css = readFileSync(path.join(STYLES, file), 'utf8');
  const found = {};
  const re = /([^{}]+)\{([^{}]*)\}/g;
  for (const m of css.matchAll(re)) {
    const selectors = m[1]
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split(',')
      .map((s) => s.trim());
    if (!selectors.includes(selector)) continue;
    for (const d of m[2].matchAll(/--([\w-]+):\s*([^;]+);/g)) found[d[1]] = d[2].trim();
  }
  return found;
}

// Reads all tokens for a theme ("dark" or "light"): tokens.css, then accent.css, then legacy aliases.
export function readTheme(theme) {
  const t = {};
  for (const file of ['tokens.css', 'accent.css', 'legacy.css']) {
    Object.assign(t, blocks(file, ':root'));
    Object.assign(t, blocks(file, `[data-theme='${theme}']`));
  }
  return t;
}

// Parses "#rrggbb" or "rgb(r g b / a%)" into [r, g, b, a].
export function parseColor(value) {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1);
  const rgb = /^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*(?:\/\s*([\d.]+)%)?\s*\)$/.exec(value);
  if (rgb) return [+rgb[1], +rgb[2], +rgb[3], rgb[4] === undefined ? 1 : +rgb[4] / 100];
  throw new Error(`Cannot parse colour "${value}"`);
}

// Resolves a token name to a colour, following var(--other) references.
export function colorOf(tokens, name) {
  let value = tokens[name];
  for (let i = 0; value && value.startsWith('var(') && i < 5; i++)
    value = tokens[/var\(--([\w-]+)\)/.exec(value)[1]];
  if (value === undefined) throw new Error(`Missing token --${name}`);
  return parseColor(value);
}

// Composites a (possibly translucent) colour over an opaque background.
export function over(fg, bg) {
  const a = fg[3];
  return [0, 1, 2].map((i) => Math.round(fg[i] * a + bg[i] * (1 - a))).concat(1);
}

// WCAG relative luminance of an opaque colour.
function luminance(c) {
  const [r, g, b] = c.slice(0, 3).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// CIE lightness L* (0 to 100) of an opaque colour: how light it looks in grayscale.
export function lightness(c) {
  const y = luminance(c);
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
}

// WCAG contrast ratio between two opaque colours.
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Every pair the app relies on: [label, foreground, background, minimum ratio], for one theme.
// "glass over a bright blob" is a stress test: 35% of the accent colour behind the glass.
export function pairs(theme) {
  const t = readTheme(theme);
  const c = (n) => colorOf(t, n);
  const page = c('abyss');
  const blob = over([...c('primary').slice(0, 3), 0.35], page);
  const glassOverBlob = over(c('glass'), blob);
  const glassPlain = over(c('glass'), page);
  const evidence = ['ev-path', 'ev-lpath', 'ev-vus', 'ev-lben', 'ev-ben', 'ev-other'];
  const rarity = [
    'rar-absent',
    'rar-ultra-rare',
    'rar-rare',
    'rar-low-frequency',
    'rar-common',
    'rar-unknown',
  ];
  return [
    ...['abyss', 'surface', 'surface-2'].flatMap((bg) => [
      [`text on ${bg}`, c('text'), c(bg), 4.5],
      [`text-muted on ${bg}`, c('text-muted'), c(bg), 4.5],
    ]),
    ['text on glass (plain page behind)', c('text'), glassPlain, 4.5],
    ['text on glass over a bright accent blob', c('text'), glassOverBlob, 4.5],
    ['text-muted on glass over a bright accent blob', c('text-muted'), glassOverBlob, 4.5],
    ['primary as text on surface', c('primary'), c('surface'), 4.5],
    ['primary as text on abyss', c('primary'), c('abyss'), 4.5],
    ['button label on primary fill', c('on-primary'), c('primary'), 4.5],
    ['secondary as text on surface', c('secondary'), c('surface'), 4.5],
    ['accent as text on surface', c('accent'), c('surface'), 4.5],
    ['focus ring on abyss (UI 3:1)', c('focus'), c('abyss'), 3],
    ['focus ring on surface (UI 3:1)', c('focus'), c('surface'), 3],
    ['control border on surface (UI 3:1)', c('control-border'), c('surface'), 3],
    ['control border on surface-2 (UI 3:1)', c('control-border'), c('surface-2'), 3],
    ['banner info text on banner', c('text'), c('banner-info-bg'), 4.5],
    ['banner warning text', c('banner-warn-text'), c('banner-warn-bg'), 4.5],
    ['banner error text', c('banner-error-text'), c('banner-error-bg'), 4.5],
    ...evidence.map((n) => [`evidence icon ${n} on badge (UI 3:1)`, c(n), c('surface-2'), 3]),
    ...rarity.map((n) => [`rarity edge ${n} on badge (UI 3:1)`, c(n), c('surface-2'), 3]),
  ];
}
