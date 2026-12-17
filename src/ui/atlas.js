// Atlas hero: the welcome card on the home page. Intro text, original helix art, the three data
// sources (a fixed list, nothing is fetched) and two real numbers about the saved genes.
import { formatCount } from '../core/format.js';
import { atlasStats } from '../core/atlas.js';
import { el, fill } from './dom.js';
import { helixStrands } from './helix.js';

// Draws the helix art into its slot (once).
export function drawHeroArt(slot) {
  // One extra period is drawn so the slow drift (translateX by one period) loops without a jump.
  fill(slot, helixStrands({ width: 400, height: 110, period: 80 }));
}

// Fills the stats row from the saved library entries.
export function renderAtlasStats(slot, entries) {
  const s = atlasStats(entries);
  if (s.genes === 0) {
    fill(
      slot,
      el('p', { class: 'note', text: 'No genes saved yet. The first one you open appears here.' }),
    );
    return;
  }
  const stat = (label, value, detail) =>
    el(
      'div',
      { class: 'hero-stat' },
      el('div', { class: 'stat-label', text: label }),
      el('div', { class: 'stat-value', text: value }),
      el('div', { class: 'stat-detail', text: detail }),
    );
  fill(
    slot,
    stat('Genes saved on this device', formatCount(s.genes), 'opens instantly, no network needed'),
    stat(
      'Variants analysed in saved genes',
      s.genesWithCount === 0 ? 'not available' : formatCount(s.variants),
      s.genesWithCount === s.genes
        ? `across all ${formatCount(s.genes)} saved genes`
        : `across ${formatCount(s.genesWithCount)} of ${formatCount(s.genes)} saved genes (the rest have no count)`,
    ),
  );
}
