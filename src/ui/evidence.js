// Evidence badges: the one way a ClinVar class is drawn. Shape + text label + colour, never colour
// alone. The label is the source's own wording when we have it; otherwise the canonical class name.
import { el, svgEl } from './dom.js';

// For each class the app uses: the CSS modifier (colour), the icon shape and the canonical label.
export const EVIDENCE = {
  Pathogenic: { css: 'ev-path', shape: 'solid-triangle', label: 'Pathogenic' },
  'Likely pathogenic': { css: 'ev-lpath', shape: 'outline-triangle', label: 'Likely pathogenic' },
  VUS: { css: 'ev-vus', shape: 'diamond', label: 'Uncertain significance' },
  'Likely benign': { css: 'ev-lben', shape: 'outline-circle', label: 'Likely benign' },
  Benign: { css: 'ev-ben', shape: 'solid-circle', label: 'Benign' },
  Conflicting: { css: 'ev-other', shape: 'dash-square', label: 'Conflicting' },
};
// Anything not in the table (for example "not provided") gets the neutral step.
const OTHER = { css: 'ev-other', shape: 'dash-square', label: 'Not classified' };

// Looks up the evidence spec for a class name.
export function evidenceSpec(classification) {
  return EVIDENCE[classification] ?? OTHER;
}

// Draws the icon for a shape name (a 16x16 SVG that takes its colour from the badge).
function icon(shape) {
  const fill = { fill: 'currentColor' };
  const line = {
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.8,
    'stroke-linejoin': 'round',
  };
  const parts = {
    'solid-triangle': [svgEl('path', { d: 'M8 2 15 14H1z', ...fill })],
    'outline-triangle': [svgEl('path', { d: 'M8 3 14 13H2z', ...line })],
    diamond: [svgEl('path', { d: 'M8 1.5 14.5 8 8 14.5 1.5 8z', ...fill })],
    'outline-circle': [svgEl('circle', { cx: 8, cy: 8, r: 5.4, ...line })],
    'solid-circle': [svgEl('circle', { cx: 8, cy: 8, r: 6, ...fill })],
    'dash-square': [
      svgEl('rect', { x: 2, y: 2, width: 12, height: 12, rx: 2, ...line }),
      svgEl('path', { d: 'M5 8h6', stroke: 'currentColor', 'stroke-width': 1.8 }),
    ],
  }[shape];
  return svgEl('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' }, parts);
}

// Builds the badge element. `sourceLabel` is ClinVar's own wording, shown as the visible text.
export function evidenceBadge(classification, sourceLabel = null) {
  const spec = evidenceSpec(classification);
  return el(
    'span',
    { class: `ev ${spec.css}` },
    icon(spec.shape),
    el('span', { text: sourceLabel || spec.label }),
  );
}
