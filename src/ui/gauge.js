// Ring gauge for a real bounded value (a share n of N). The number is always printed in the ring
// and the denominator beside it; when the denominator is zero it says "not available", never 0%.
import { NOT_AVAILABLE, formatCount } from '../core/format.js';
import { el, svgEl } from './dom.js';

const RADIUS = 34;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// Works out what the ring should show for n of N (pure, so it can be unit tested).
export function gaugeSpec(n, of) {
  if (!of || of <= 0 || n === null || n === undefined) {
    return { pct: null, text: NOT_AVAILABLE, dash: 0, circumference: CIRCUMFERENCE };
  }
  const pct = (100 * Math.min(n, of)) / of;
  return {
    pct,
    text: `${pct.toFixed(1)}%`,
    dash: Number(((pct / 100) * CIRCUMFERENCE).toFixed(1)),
    circumference: Number(CIRCUMFERENCE.toFixed(1)),
  };
}

// Builds just the ring (no text beside it) for use inside a stat card; same rules as ringGauge.
export function ringOnly({ n, of, label }) {
  return ringGauge({ n, of, label }).querySelector('svg');
}

// Builds the gauge: ring + label + "n of N". `note` adds a source line such as "ClinVar".
export function ringGauge({ n, of, label, note = null }) {
  const spec = gaugeSpec(n, of);
  const detail = spec.pct === null ? NOT_AVAILABLE : `${formatCount(n)} of ${formatCount(of)}`;
  const ring = svgEl(
    'svg',
    {
      class: 'gauge-ring',
      viewBox: '0 0 80 80',
      width: 84,
      height: 84,
      role: 'img',
      'aria-label': `${label}: ${spec.text}${spec.pct === null ? '' : `, ${detail}`}`,
    },
    svgEl('circle', { class: 'ring-bg', cx: 40, cy: 40, r: RADIUS }),
    spec.pct === null
      ? null
      : svgEl('circle', {
          class: 'ring-fg',
          cx: 40,
          cy: 40,
          r: RADIUS,
          'stroke-dasharray': `${spec.dash} ${spec.circumference}`,
          transform: 'rotate(-90 40 40)',
        }),
    (() => {
      const t = svgEl('text', {
        class: `ring-num${spec.pct === null ? ' ring-na' : ''}`,
        x: 40,
        y: 45,
        'text-anchor': 'middle',
      });
      t.textContent = spec.pct === null ? 'n/a' : spec.text;
      return t;
    })(),
  );
  return el(
    'div',
    { class: 'gauge' },
    ring,
    el(
      'div',
      {},
      el('div', { class: 'gauge-label', text: label }),
      el('div', { class: 'gauge-detail', text: detail }),
      note && el('div', { class: 'gauge-note', text: note }),
    ),
  );
}
