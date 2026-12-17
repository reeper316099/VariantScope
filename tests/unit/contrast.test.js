// Accessibility: every text/background pair in the design tokens (both themes) must reach WCAG AA:
// 4.5:1 for text, 3:1 for UI parts. Reads the real CSS through scripts/lib/contrast.mjs, so a token
// edit that breaks contrast fails here. Includes text on glass over a bright accent blob.
import { describe, expect, it } from 'vitest';
import { colorOf, contrast, lightness, pairs, readTheme } from '../../scripts/lib/contrast.mjs';

describe.each(['dark', 'light'])('%s theme contrast', (theme) => {
  it.each(pairs(theme).map((p) => [p[0], ...p.slice(1)]))('%s', (_label, fg, bg, min) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(min);
  });
});

describe('evidence palette stays distinguishable in grayscale', () => {
  it.each(['dark', 'light'])('%s: the five clinical steps differ by at least 6 L*', (theme) => {
    const t = readTheme(theme);
    const l = ['ev-path', 'ev-lpath', 'ev-vus', 'ev-lben', 'ev-ben'].map((n) =>
      lightness(colorOf(t, n)),
    );
    l.sort((a, b) => a - b);
    for (let i = 1; i < l.length; i++) expect(l[i] - l[i - 1]).toBeGreaterThanOrEqual(6);
  });
});
