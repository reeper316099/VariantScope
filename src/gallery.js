// Development-only component gallery: renders every kit component in every state so it can be
// checked by eye and by screenshot in dark, light and Plain mode. Not included in production builds.
// Elements with data-force="hover|active|focus-visible" are put into that state by the screenshot
// script (scripts/gallery-shots.mjs) using the browser's DevTools protocol.
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/accent.css';
import './styles/legacy.css';
import './styles/base.css';
import './styles/components.css';
import './styles/kit.css';
import './styles/effects.css';
import './styles/evidence.css';
import './styles/gallery.css';
import { el } from './ui/dom.js';
import { EVIDENCE, evidenceBadge } from './ui/evidence.js';
import { frequencyBar } from './ui/freqbar.js';
import { ringGauge } from './ui/gauge.js';
import { helixMark, helixStrands } from './ui/helix.js';

const root = document.getElementById('gallery');
const html = document.documentElement;

// Adds a titled section to the page and returns its body.
function section(title, note = null) {
  const body = el('div', { class: 'g-grid' });
  root.append(
    el(
      'section',
      { class: 'g-section' },
      el('h2', { text: title }),
      note && el('p', { class: 'muted', text: note }),
      body,
    ),
  );
  return body;
}
// A labelled sample cell.
const cell = (label, ...nodes) =>
  el(
    'div',
    { class: 'g-cell' },
    el('div', { class: 'g-label muted', text: label }),
    el('div', { class: 'g-sample' }, ...nodes),
  );
// Makes a cell span the full row (for wide samples such as tabs and tables).
const wide = (node) => {
  node.classList.add('g-wide');
  return node;
};
// Marks an element so the screenshot script forces a pseudo state on it.
const forced = (node, state) => {
  node.dataset.force = state;
  return node;
};
const button = (text, cls = '', attrs = {}) =>
  el('button', { class: `button ${cls}`.trim(), type: 'button', text, ...attrs });

// ---------- Buttons ----------
const buttons = section(
  'Buttons',
  'Default, primary, ghost, danger; each in rest, hover, pressed, focus, disabled and loading.',
);
for (const [name, cls] of [
  ['Default', ''],
  ['Primary', 'button-primary'],
  ['Ghost', 'button-ghost'],
  ['Danger', 'button-danger'],
]) {
  buttons.append(
    cell(`${name}: rest`, button(name, cls)),
    cell(`${name}: hover`, forced(button(name, cls), 'hover')),
    cell(`${name}: pressed`, forced(button(name, cls), 'active')),
    cell(`${name}: focus-visible`, forced(button(name, cls), 'focus-visible')),
    cell(`${name}: disabled`, button(name, cls, { disabled: '' })),
    cell(`${name}: loading`, button('Saving', cls, { 'aria-busy': 'true' })),
  );
}
buttons.append(
  cell(
    'Toggle button (aria-pressed)',
    button('Spin', '', { 'aria-pressed': 'true' }),
    button('Spin', '', { 'aria-pressed': 'false' }),
  ),
);

// ---------- Inputs ----------
const inputs = section('Inputs and selection controls');
inputs.append(
  cell(
    'Text input',
    el('input', {
      class: 'input',
      type: 'search',
      placeholder: 'Gene symbol, e.g. BRCA1',
      'aria-label': 'Gene symbol',
    }),
  ),
  cell(
    'Focused',
    forced(
      el('input', {
        class: 'input',
        type: 'search',
        value: 'BRCA1',
        'aria-label': 'Focused input',
      }),
      'focus-visible',
    ),
  ),
  cell(
    'Invalid',
    el('input', {
      class: 'input',
      value: 'BRCA1!',
      'aria-invalid': 'true',
      'aria-label': 'Invalid input',
    }),
    el('div', { class: 'dialog-error', text: 'Use letters and digits only.' }),
  ),
  cell(
    'Disabled',
    el('input', {
      class: 'input',
      value: 'Disabled',
      disabled: '',
      'aria-label': 'Disabled input',
    }),
  ),
  cell(
    'Select',
    el(
      'select',
      { 'aria-label': 'Sort' },
      el('option', { text: 'Recently opened' }),
      el('option', { text: 'Name (A to Z)' }),
    ),
  ),
  cell(
    'Checkbox toggle',
    el('label', { class: 'toggle' }, el('input', { type: 'checkbox', checked: '' }), 'Benign'),
    el('label', { class: 'toggle' }, el('input', { type: 'checkbox' }), 'VUS & conflicting'),
  ),
  cell(
    'Switch',
    el(
      'label',
      { class: 'toggle' },
      el('input', { class: 'switch', type: 'checkbox', role: 'switch', checked: '' }),
      'On',
    ),
    el(
      'label',
      { class: 'toggle' },
      el('input', { class: 'switch', type: 'checkbox', role: 'switch' }),
      'Off',
    ),
    el(
      'label',
      { class: 'toggle' },
      el('input', { class: 'switch', type: 'checkbox', role: 'switch', disabled: '' }),
      'Disabled',
    ),
  ),
);

// ---------- Chips ----------
const chips = section(
  'Chips',
  'Filter chips (selected and not), a hovered chip, and non-clickable source chips.',
);
chips.append(
  cell(
    'Filter chip',
    el('button', { class: 'chip', type: 'button', 'aria-pressed': 'false', text: 'absent' }),
    el('button', { class: 'chip', type: 'button', 'aria-pressed': 'true', text: 'rare' }),
  ),
  cell(
    'Hover / focus',
    forced(
      el('button', { class: 'chip', type: 'button', 'aria-pressed': 'false', text: 'hover' }),
      'hover',
    ),
    forced(
      el('button', { class: 'chip', type: 'button', 'aria-pressed': 'false', text: 'focus' }),
      'focus-visible',
    ),
  ),
  cell(
    'Source chips (provenance)',
    el('span', { class: 'chip chip-static', text: 'ClinVar · fetched 12 Dec 2026' }),
    el('span', { class: 'chip chip-static', text: 'gnomAD v4.1 · GRCh38' }),
  ),
);

// ---------- Evidence and rarity badges ----------
const badges = section(
  'Evidence badges and rarity badges',
  'Evidence: shape + label + colour (clinical classes only). Rarity: a separate scale that is never the evidence colours.',
);
badges.append(
  cell('Evidence (as ClinVar reports)', ...Object.keys(EVIDENCE).map((c) => evidenceBadge(c))),
  cell(
    'Source wording kept',
    evidenceBadge('Pathogenic', 'Pathogenic/Likely pathogenic'),
    evidenceBadge('VUS', 'Uncertain significance'),
  ),
  cell('Unknown class', evidenceBadge('not provided', 'not provided')),
  cell(
    'Rarity',
    ...['absent', 'ultra-rare', 'rare', 'low-frequency', 'common', 'unknown'].map((r) =>
      el('span', { class: `badge badge-${r}`, text: r }),
    ),
  ),
  cell(
    'Status badges',
    el('span', { class: 'badge badge-outdated', text: 'out of date' }),
    el('span', { class: 'badge badge-partial', text: 'partial' }),
  ),
);

// ---------- Tabs, menu, tooltip ----------
const nav = section('Tabs, menu and tooltip');
nav.append(
  wide(
    cell(
      'Tabs',
      el(
        'div',
        { class: 'tabs', role: 'tablist', 'aria-label': 'Sections' },
        ...['Summary', 'Variants', 'Population', 'Links'].map((t, i) =>
          el('button', {
            class: 'tab',
            role: 'tab',
            type: 'button',
            'aria-selected': i === 0 ? 'true' : 'false',
            text: t,
          }),
        ),
        el('button', { class: 'tab', role: 'tab', type: 'button', disabled: '', text: 'Disabled' }),
      ),
    ),
  ),
  cell(
    'Menu',
    el(
      'div',
      { class: 'menu', role: 'menu' },
      el(
        'button',
        { class: 'menu-item', role: 'menuitem', type: 'button' },
        'Export CSV',
        el('span', { class: 'menu-hint', text: 'Ctrl+E' }),
      ),
      forced(
        el('button', { class: 'menu-item', role: 'menuitem', type: 'button' }, 'Save PNG'),
        'hover',
      ),
      el('button', {
        class: 'menu-item',
        role: 'menuitemcheckbox',
        'aria-checked': 'true',
        type: 'button',
        text: 'Show benign',
      }),
      el('button', {
        class: 'menu-item',
        role: 'menuitem',
        type: 'button',
        disabled: '',
        text: 'Disabled action',
      }),
    ),
  ),
  cell(
    'Tooltip',
    el('span', {
      class: 'tooltip',
      role: 'tooltip',
      text: 'ClinVar says: Pathogenic. Source: ClinVar, fetched 12 Dec 2026.',
    }),
  ),
);

// ---------- Cards ----------
const cards = section(
  'Cards',
  'Glass is for chrome and hero cards only (at most 3 blur layers on a screen). Data sits on solid cards.',
);
cards.append(
  cell(
    'Glass card',
    el(
      'div',
      { class: 'glass g-pad' },
      el('h3', { text: 'Glass card' }),
      el('p', { class: 'muted', text: 'Frosted chrome or a hero card.' }),
    ),
  ),
  cell(
    'Glass card with glow (selected)',
    el(
      'div',
      { class: 'glass glow g-pad' },
      el('h3', { text: 'Selected' }),
      el('p', { class: 'muted', text: 'Glow means selected or live.' }),
    ),
  ),
  cell(
    'Solid card',
    el(
      'div',
      { class: 'card' },
      el('h3', { text: 'Solid card' }),
      el('p', { class: 'muted', text: 'Where data is read.' }),
    ),
  ),
  cell(
    'Stat card',
    el(
      'div',
      { class: 'card stat-card' },
      el('div', { class: 'stat-label', text: 'Pathogenic + likely pathogenic' }),
      el('div', { class: 'stat-value', text: '15.8%' }),
      el('div', { class: 'stat-detail', text: '227 of 1,440 analysed variants' }),
    ),
  ),
  cell(
    'Gene card',
    el(
      'div',
      { class: 'gene-card' },
      el('div', { class: 'gene-card-head' }, el('h3', { text: 'DEMOA1' })),
      el('p', { class: 'muted', text: 'Demo protein alpha' }),
      el(
        'div',
        { class: 'gene-card-actions' },
        button('Open', 'button-primary button-small'),
        button('Refresh', 'button-small'),
        button('Delete', 'button-danger button-small'),
      ),
    ),
  ),
);

// ---------- Gauges, progress, frequency ----------
const data = section(
  'Gauges, progress and frequency bars',
  'Gauges exist only for real bounded values; the number and denominator are always printed.',
);
data.append(
  cell(
    'Ring gauge',
    ringGauge({
      n: 227,
      of: 1440,
      label: 'Pathogenic or likely pathogenic',
      note: 'Source: ClinVar',
    }),
  ),
  cell('Ring gauge, high', ringGauge({ n: 225, of: 227, label: 'Absent or ultra-rare in gnomAD' })),
  cell(
    'Ring gauge, no denominator',
    ringGauge({ n: 0, of: 0, label: 'Pathogenic in confident regions' }),
  ),
  cell(
    'Progress (determinate)',
    el(
      'div',
      { class: 'progress' },
      el('progress', { max: 100, value: 42, 'aria-label': 'Loading variants' }),
      el('span', { text: '42% (630 of 1,500 variants)' }),
    ),
  ),
  cell(
    'Frequency bars',
    ...[
      [6.2e-7, 1613828],
      [1.2e-4, 1609320],
      [2.1e-2, 1611990],
      [0, 1613828],
      [null, null],
    ].map(([af, an]) => el('div', {}, frequencyBar(af, an))),
  ),
);

// ---------- Table ----------
const table = section('Table');
const row = (change, cls, label, af, an, rarity, plddt, selected = false) =>
  el(
    'tr',
    { class: `row${selected ? ' selected' : ''}` },
    el('td', { class: 'mono', text: change }),
    el('td', {}, evidenceBadge(cls, label)),
    el(
      'td',
      {},
      frequencyBar(af, an),
      ' ',
      el('span', { class: `badge badge-${rarity}`, text: rarity }),
    ),
    el('td', { text: plddt }),
  );
table.append(
  cell(
    'Variant table rows (one selected, one hovered)',
    el(
      'div',
      { class: 'table-wrap' },
      el(
        'table',
        { class: 'variant-table' },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            ...['Protein change', 'ClinVar classification', 'gnomAD allele frequency', 'pLDDT'].map(
              (h) => el('th', { text: h }),
            ),
          ),
        ),
        el(
          'tbody',
          {},
          row(
            'p.Arg12Trp',
            'Pathogenic',
            'Pathogenic',
            6.2e-7,
            1613828,
            'ultra-rare',
            '95.9 (very high)',
            true,
          ),
          forced(
            row(
              'p.Cys24Gly',
              'Likely pathogenic',
              'Likely pathogenic',
              null,
              null,
              'absent',
              '93.1 (very high)',
            ),
            'hover',
          ),
          row(
            'p.Gly31Asp',
            'VUS',
            'Uncertain significance',
            1.2e-4,
            1609320,
            'low-frequency',
            '88.2 (confident)',
          ),
          row(
            'p.Tyr97Cys',
            'Conflicting',
            'Conflicting classifications',
            null,
            null,
            'unknown',
            'not available',
          ),
        ),
      ),
    ),
  ),
);

// ---------- Banners, skeleton, states ----------
const states = section('Banners and states');
states.append(
  cell(
    'Banners',
    el(
      'div',
      { class: 'banners' },
      el('div', {
        class: 'banner banner-info',
        text: 'Showing 1,500 of 6,506 ClinVar missense records (loading cap).',
      }),
      el('div', {
        class: 'banner banner-warn',
        text: 'Some data could not be loaded. Showing what is available.',
      }),
      el('div', {
        class: 'banner banner-error',
        text: "Couldn't reach gnomAD. Frequencies are not available.",
      }),
    ),
  ),
  cell(
    'Loading skeleton (shimmer)',
    el(
      'div',
      { class: 'panel-skeleton' },
      el('div', { class: 'shimmer' }),
      el('div', { class: 'shimmer' }),
      el('div', { class: 'shimmer' }),
    ),
  ),
  cell(
    'Empty state',
    el(
      'div',
      { class: 'state' },
      helixStrands(),
      el('h3', { text: 'No variants match these filters' }),
      el('p', { text: 'Try widening the frequency range or clearing the text filter.' }),
      button('Clear filters', 'button-primary'),
    ),
  ),
  cell(
    'Error state',
    el(
      'div',
      { class: 'state state-error', role: 'alert' },
      el('h3', { text: "Couldn't load this gene" }),
      el('p', {
        text: 'The network request to NCBI timed out. Check your connection and try again.',
      }),
      button('Try again', 'button-primary'),
    ),
  ),
  cell(
    'Long text (wraps, never overflows)',
    el(
      'div',
      { class: 'state' },
      el('h3', {
        text: 'A_very_long_unbroken_identifier_NM_000546.6:c.524G>A_p.Arg175His_that_must_not_break_the_layout',
      }),
      el('p', { text: 'Long text wraps inside the card.' }),
    ),
  ),
);

// ---------- Dialog, drawer, toast, code ----------
const overlays = section('Dialog, drawer, toast and code');
overlays.append(
  cell(
    'Dialog (static preview)',
    el(
      'div',
      { class: 'dialog g-static' },
      el('h3', { text: 'Delete saved gene?' }),
      el('p', { text: 'This removes DEMOA1 from this device. You can search for it again later.' }),
      el('div', { class: 'dialog-actions' }, button('Cancel'), button('Delete', 'button-danger')),
    ),
  ),
  cell('Open a real dialog', button('Open dialog', '', { id: 'g-open-dialog' })),
  cell(
    'Drawer (inline preview)',
    el(
      'aside',
      { class: 'drawer drawer-inline', 'aria-label': 'Filters' },
      el(
        'div',
        { class: 'drawer-head' },
        el('h3', { text: 'Filters' }),
        button('Close', 'button-ghost button-small'),
      ),
      el('p', { class: 'muted', text: 'Classification, review status and frequency.' }),
    ),
  ),
  cell(
    'Toasts',
    el(
      'div',
      { class: 'toast', role: 'status' },
      el('span', { text: 'Saved. DEMOA1 opens instantly next time.' }),
    ),
    el(
      'div',
      { class: 'toast toast-error', role: 'alert' },
      el('span', { text: "Couldn't save the file: the folder is read-only." }),
    ),
  ),
  cell(
    'Code block',
    el(
      'pre',
      { class: 'codeblock' },
      el('code', {
        text: 'chr17:43,044,295-43,170,245 (GRCh38)\nNM_007294.4:c.5095C>T  p.Arg1699Trp',
      }),
    ),
  ),
  cell('Helix mark and art', helixMark(), helixStrands({ width: 240, height: 60, period: 60 })),
);

// ---------- Controls: theme and Plain mode ----------
const themeButton = document.getElementById('g-theme');
const plainButton = document.getElementById('g-plain');
themeButton.addEventListener('click', () => {
  const light = html.dataset.theme !== 'light';
  html.dataset.theme = light ? 'light' : 'dark';
  themeButton.setAttribute('aria-pressed', String(light));
  themeButton.textContent = light ? 'Dark theme' : 'Light theme';
});
plainButton.addEventListener('click', () => {
  const plain = html.dataset.effects !== 'off';
  if (plain) html.dataset.effects = 'off';
  else delete html.dataset.effects;
  plainButton.setAttribute('aria-pressed', String(plain));
});
document.getElementById('g-open-dialog').addEventListener('click', async () => {
  const { openDialog } = await import('./ui/dialog.js');
  openDialog({
    title: 'Rename folder',
    body: [
      el('input', { class: 'dialog-input', value: 'Cancer genes', 'aria-label': 'Folder name' }),
    ],
    actions: [{ label: 'Save', primary: true }],
  });
});
