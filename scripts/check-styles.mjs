// Style guard for the Helix Glow design system: node scripts/check-styles.mjs [--update-baseline]
// 1. Hard-coded colours (CSS and UI code) and off-scale spacing may not GROW. Old code still has
//    some, so the counts are kept in scripts/style-baseline.json and only ever go down (a ratchet).
// 2. Brand colours (--primary, --secondary, --accent) may not be used on evidence-style selectors,
//    and evidence/rarity colours (--ev-*, --rar-*) may not be used anywhere else. No baseline: always fails.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const BASELINE = path.join(import.meta.dirname, 'style-baseline.json');
const TOKEN_FILES = new Set(['tokens.css', 'accent.css', 'fonts.css']); // may define raw colours
const SPACING = new Set([0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64]); // px, see --space-* in tokens.css
const COLOR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g;
const EVIDENCE_SELECTOR =
  /\b(ev|pill|badge|shape|swatch|legend|track|plot|evidence)\b|\.ev-|\.pill-|\.badge-|\.shape-|\.swatch-/;

const read = (f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); // comments removed
const rel = (f) => path.relative(ROOT, f).replaceAll('\\', '/');
const list = (dir, ext) =>
  readdirSync(path.join(ROOT, dir))
    .filter((f) => f.endsWith(ext))
    .map((f) => path.join(ROOT, dir, f));

const cssFiles = list('src/styles', '.css');
const jsFiles = [...list('src/ui', '.js'), path.join(ROOT, 'src/main.js')];

const counts = {};
const hard = [];
for (const f of cssFiles) {
  const css = read(f);
  const name = rel(f);
  if (!TOKEN_FILES.has(path.basename(f)))
    counts[`colors:${name}`] = (css.match(COLOR) ?? []).length;
  let off = 0;
  for (const d of css.matchAll(/(?:padding|margin|gap)[\w-]*\s*:\s*([^;}]+)/g))
    for (const px of d[1].matchAll(/(-?[\d.]+)px/g))
      if (!SPACING.has(Math.abs(Number(px[1])))) off++;
  counts[`spacing:${name}`] = off;
  // Rule-level colour-role checks.
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1].trim();
    const body = m[2];
    const evidenceLike = EVIDENCE_SELECTOR.test(selector);
    if (evidenceLike && /var\(--(primary|secondary|accent)\b/.test(body))
      hard.push(`${name}: brand colour used on evidence selector "${selector}"`);
    if (!evidenceLike && /var\(--(ev|rar)-/.test(body) && !TOKEN_FILES.has(path.basename(f)))
      hard.push(`${name}: evidence/rarity colour used outside evidence selectors: "${selector}"`);
  }
}
for (const f of jsFiles)
  counts[`colors:${rel(f)}`] = (read(f).match(/#[0-9a-fA-F]{6}\b/g) ?? []).length;

if (process.argv.includes('--update-baseline')) {
  writeFileSync(
    BASELINE,
    `${JSON.stringify(
      Object.fromEntries(
        Object.entries(counts)
          .filter(([, n]) => n > 0)
          .sort(),
      ),
      null,
      2,
    )}\n`,
  );
  console.log('Baseline written to scripts/style-baseline.json');
  process.exit(0);
}

const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : {};
const problems = [...hard];
for (const [key, n] of Object.entries(counts)) {
  const allowed = baseline[key] ?? 0;
  if (n > allowed)
    problems.push(`${key}: ${n} found, ${allowed} allowed (use a token from tokens.css instead)`);
  else if (n < allowed)
    console.log(
      `note: ${key} went down to ${n} (was ${allowed}). Run with --update-baseline to lock it in.`,
    );
}
if (problems.length) {
  console.error(`Style check failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(
  `Style check passed (${Object.keys(counts).length} files, ${Object.values(baseline).reduce((a, b) => a + b, 0)} legacy items still to migrate).`,
);
