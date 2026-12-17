// Original double-helix art, drawn from scratch: two sine strands with rungs that fade where the
// strands cross. Colours come from CSS classes (theme tokens), so it follows light/dark/Plain mode.
import { svgEl } from './dom.js';

// Builds the SVG: `width` x `height` px, one full twist every `period` px.
export function helixStrands({ width = 300, height = 90, period = 75 } = {}) {
  const amp = height * 0.32;
  const mid = height / 2;
  const y = (x, phase) => mid + amp * Math.sin((2 * Math.PI * x) / period + phase);
  let a = '';
  let b = '';
  for (let x = 0; x <= width; x += 4) {
    a += `${x ? 'L' : 'M'}${x},${y(x, 0).toFixed(1)}`;
    b += `${x ? 'L' : 'M'}${x},${y(x, Math.PI).toFixed(1)}`;
  }
  const rungs = [];
  for (let x = period / 16; x <= width; x += period / 8) {
    const depth = Math.abs(Math.cos((2 * Math.PI * x) / period));
    rungs.push(
      svgEl('line', {
        class: 'helix-rung',
        x1: x.toFixed(1),
        y1: y(x, 0).toFixed(1),
        x2: x.toFixed(1),
        y2: y(x, Math.PI).toFixed(1),
        opacity: (0.15 + 0.55 * depth).toFixed(2),
      }),
    );
  }
  return svgEl(
    'svg',
    {
      class: 'helix',
      viewBox: `0 0 ${width} ${height}`,
      width,
      height,
      'aria-hidden': 'true',
      focusable: 'false',
    },
    rungs,
    svgEl('path', { class: 'helix-a', d: a }),
    svgEl('path', { class: 'helix-b', d: b }),
  );
}

// The small logo mark (two crossing strands and two rungs).
export function helixMark() {
  return svgEl(
    'svg',
    {
      class: 'helix-mark',
      viewBox: '0 0 28 28',
      width: 24,
      height: 24,
      'aria-hidden': 'true',
      focusable: 'false',
    },
    svgEl('path', { class: 'helix-a', d: 'M7 3c0 6 14 6 14 11S7 20 7 25' }),
    svgEl('path', { class: 'helix-b', d: 'M21 3c0 6-14 6-14 11s14 6 14 11' }),
    svgEl('path', { class: 'helix-rung', d: 'M9.5 8.5h9M9.5 19.5h9' }),
  );
}
