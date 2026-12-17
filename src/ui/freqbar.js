// Frequency mini-bar for a table cell: a short bar plus the printed value and its sample size.
// No bar is drawn when the frequency is not available (so a missing value can't look like zero).
import { NOT_AVAILABLE, formatAf, formatCount } from '../core/format.js';
import { frequencyBarPercent } from '../core/frequency.js';
import { el, svgEl } from './dom.js';

const WIDTH = 56;

// `an` is the allele number (the sample size) when gnomAD gave one.
export function frequencyBar(af, an = null) {
  const percent = frequencyBarPercent(af);
  if (percent === null) return el('span', { class: 'freq freq-na', text: NOT_AVAILABLE });
  const bar = svgEl(
    'svg',
    {
      class: 'freq-bar',
      width: WIDTH,
      height: 6,
      viewBox: `0 0 ${WIDTH} 6`,
      'aria-hidden': 'true',
      focusable: 'false',
    },
    svgEl('rect', { class: 'freq-track', width: WIDTH, height: 6, rx: 3 }),
    svgEl('rect', {
      class: 'freq-fill',
      width: Math.max(3, (percent / 100) * WIDTH),
      height: 6,
      rx: 3,
    }),
  );
  return el(
    'span',
    { class: 'freq' },
    bar,
    el('span', { class: 'freq-value', text: formatAf(af) }),
    an ? el('span', { class: 'freq-n', text: `of ${formatCount(an)}` }) : null,
  );
}
