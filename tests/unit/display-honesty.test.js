// Display honesty: a missing value must read "not available" (or stay empty in the CSV), never 0,
// NaN or a made-up number. A failed gnomAD lookup must read "unknown", never "absent".
// This guards the data layer that every screen (before and after a redesign) renders from.
import { describe, expect, it } from 'vitest';
import { NOT_AVAILABLE, formatAf, formatPct, formatScore } from '../../src/core/format.js';
import { joinVariants } from '../../src/core/join.js';
import { summarize } from '../../src/core/stats.js';
import { buildSummarySentences } from '../../src/core/summaryText.js';
import { variantsToCsv } from '../../src/core/csv.js';

// One synthetic demo record (not real patient data): a missense change at residue 4 of a toy protein.
const demoClinvar = {
  clinvarId: 'demo-1',
  refAA: 'H',
  position: 4,
  altAA: 'R',
  classification: 'Pathogenic',
  clinvarLabel: 'Pathogenic',
  reviewStatus: '',
  coordKey: '17-100-A-G',
};
// Joins the demo record with a gnomAD answer (and no pLDDT scores).
const joinDemo = (gnomad) =>
  joinVariants({ clinvar: [demoClinvar], gnomad, sequence: 'MKRHAGLQ', plddt: null });

describe('missing numbers are never shown as zero', () => {
  it('formats null and undefined as "not available"', () => {
    expect(formatAf(null)).toBe(NOT_AVAILABLE);
    expect(formatAf(undefined)).toBe(NOT_AVAILABLE);
    expect(formatScore(null)).toBe(NOT_AVAILABLE);
    expect(formatScore(undefined)).toBe(NOT_AVAILABLE);
  });

  it('shows a percentage as "not available" when its denominator is zero', () => {
    const empty = summarize([], { skippedCount: 0 });
    for (const share of [
      empty.pathogenicShare,
      empty.pathogenicInConfidentRegions,
      empty.pathogenicAbsentOrUltraRare,
    ]) {
      expect(share.pct).toBeNull();
      expect(formatPct(share)).toBe(NOT_AVAILABLE);
    }
  });
});

describe('a failed gnomAD lookup is "unknown", not "absent"', () => {
  it('keeps the frequency empty and the rarity unknown', () => {
    const [row] = joinDemo({ ok: false });
    expect(row.gnomad.af).toBeNull();
    expect(row.rarity).toBe('unknown');
    expect(formatAf(row.gnomad.af)).toBe(NOT_AVAILABLE);
  });

  it('keeps missing pLDDT as null (the table prints "not available")', () => {
    const [row] = joinDemo({ ok: false });
    expect(row.plddt).toBeNull();
  });

  it('leaves missing values empty in the CSV export (never 0)', () => {
    const rows = joinDemo({ ok: false });
    const [header, line] = variantsToCsv(rows, { gene: 'DEMO' }).trim().split('\n');
    const cols = header.split(',');
    const cells = line.split(',');
    for (const name of ['gnomad_af', 'gnomad_ac', 'gnomad_an', 'plddt', 'review_status']) {
      expect(cells[cols.indexOf(name)], name).toBe('');
    }
  });
});

describe('summary sentences admit missing data', () => {
  it('says "not available" when no pathogenic variant has a pLDDT or a frequency', () => {
    const rows = joinDemo({ ok: false });
    const summary = summarize(rows, { skippedCount: 0 });
    const text = buildSummarySentences({
      gene: 'DEMO',
      summary,
      variants: rows,
      length: 8,
      constraint: null,
      plddt: null,
    }).join(' ');
    expect(text).toContain('AlphaFold confidence scores are not available');
    expect(text).toContain('gnomAD frequencies are not available');
    expect(text).not.toMatch(/NaN|undefined|null/);
  });
});
