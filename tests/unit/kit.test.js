// Tests for the pure logic behind the component kit: evidence classes, ring gauges and the
// frequency scale. (The drawing code itself is checked by the component gallery screenshots.)
import { describe, expect, it } from 'vitest';
import { NOT_AVAILABLE } from '../../src/core/format.js';
import { HEIGHT_CAP, frequencyBarPercent } from '../../src/core/frequency.js';
import { EVIDENCE, evidenceSpec } from '../../src/ui/evidence.js';
import { gaugeSpec } from '../../src/ui/gauge.js';
import { CLASS_STYLE } from '../../src/ui/palette.js';

describe('evidence classes', () => {
  it('covers every class the app can produce', () => {
    for (const name of Object.keys(CLASS_STYLE)) expect(EVIDENCE[name], name).toBeDefined();
  });

  it('gives every class its own icon shape and its own colour (never colour alone)', () => {
    const shapes = Object.values(EVIDENCE).map((e) => e.shape);
    const colours = Object.values(EVIDENCE).map((e) => e.css);
    expect(new Set(shapes).size).toBe(shapes.length);
    expect(new Set(colours).size).toBe(colours.length);
  });

  it('never uses a brand colour for evidence', () => {
    for (const e of Object.values(EVIDENCE)) expect(e.css).toMatch(/^ev-/);
  });

  it('uses the neutral step for an unknown class instead of guessing a clinical one', () => {
    expect(evidenceSpec('not provided').css).toBe('ev-other');
  });
});

describe('shapes match across the app', () => {
  it('uses the same family shape in the plot as in the badge', () => {
    const family = {
      'solid-triangle': 'triangle',
      'outline-triangle': 'triangle',
      diamond: 'rectRot',
      'outline-circle': 'circle',
      'solid-circle': 'circle',
      'dash-square': 'rect',
    };
    for (const [name, spec] of Object.entries(EVIDENCE)) {
      expect(CLASS_STYLE[name].pointStyle, name).toBe(family[spec.shape]);
    }
  });

  it('keeps one glyph per class on the filter chips', () => {
    const glyphs = Object.values(CLASS_STYLE).map((c) => c.glyph);
    expect(new Set(glyphs).size).toBe(glyphs.length);
  });
});

describe('ring gauge', () => {
  it('computes the share and the arc length from n of N', () => {
    const g = gaugeSpec(227, 1440);
    expect(g.text).toBe('15.8%');
    expect(g.dash).toBeCloseTo((227 / 1440) * g.circumference, 0);
  });

  it('says "not available" when there is no denominator (never 0%)', () => {
    for (const [n, of] of [
      [0, 0],
      [5, 0],
      [null, 10],
      [undefined, 10],
    ]) {
      const g = gaugeSpec(n, of);
      expect(g.pct).toBeNull();
      expect(g.text).toBe(NOT_AVAILABLE);
      expect(g.dash).toBe(0);
    }
  });

  it('never draws more than a full ring', () => {
    expect(gaugeSpec(12, 10).pct).toBe(100);
  });
});

describe('frequency bar scale', () => {
  it('draws no bar when the frequency is not available', () => {
    expect(frequencyBarPercent(null)).toBeNull();
    expect(frequencyBarPercent(undefined)).toBeNull();
    expect(frequencyBarPercent(Number.NaN)).toBeNull();
  });

  it('gives rarer variants longer bars, and absent (AF 0) a full bar', () => {
    expect(frequencyBarPercent(0)).toBe(100);
    expect(frequencyBarPercent(1e-6)).toBeGreaterThan(frequencyBarPercent(1e-2));
    expect(frequencyBarPercent(1e-7)).toBe(100); // 10^-7 is exactly the cap
    expect(frequencyBarPercent(1)).toBe(0);
  });

  it('shares its cap with the lollipop plot', () => {
    expect(HEIGHT_CAP).toBe(7);
  });
});

describe('atlas hero stats', () => {
  it('counts only saved genes that have a variant count, and says how many that covers', async () => {
    const { atlasStats } = await import('../../src/core/atlas.js');
    expect(atlasStats([{ analysed: 100 }, { analysed: null }, { analysed: 50 }])).toEqual({
      genes: 3,
      variants: 150,
      genesWithCount: 2,
    });
    expect(atlasStats([])).toEqual({ genes: 0, variants: 0, genesWithCount: 0 });
  });
});
