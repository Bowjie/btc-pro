// Tokens and shared UI pieces of the mockup (soft dark, revision 2). Every colour, size, radius
// and shadow below comes from project/tokens.css; the generator writes the resolved values
// inline so each artboard is self-contained and editable on the canvas.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TOKENS = {};
for (const m of fs.readFileSync(path.join(ROOT, 'project', 'tokens.css'), 'utf8').matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) TOKENS[m[1]] = m[2].trim();
const t = (name) => { if (!(name in TOKENS)) throw new Error(`Unknown token --${name}`); return TOKENS[name]; };

export const C = {
  app: t('color-surface-app'), chart: t('color-surface-chart'), panel: t('color-surface-panel'), raised: t('color-surface-raised'), hover: t('color-surface-hover'),
  borderSubtle: t('color-border-subtle'), borderDefault: t('color-border-default'), borderControl: t('color-border-control'),
  primary: t('color-text-primary'), secondary: t('color-text-secondary'), muted: t('color-text-muted'), onFill: t('color-text-on-fill'),
  accent: t('color-accent'), ring: t('color-focus-ring'), up: t('color-up'), down: t('color-down'),
  state: { bullish: t('color-state-bullish'), neutral: t('color-state-neutral'), bearish: t('color-state-bearish'), unavailable: t('color-state-unavailable') },
  status: { live: t('color-status-live'), warning: t('color-status-warning'), stale: t('color-status-stale') },
  ind: {
    bmsb: t('color-ind-bmsb'), sma200w: t('color-ind-sma200w'), smaCross: t('color-ind-sma-cross'), piCycle: t('color-ind-pi-cycle'), twoYearMa: t('color-ind-two-year-ma'),
    bollinger: t('color-ind-bollinger'), goldenRatio: t('color-ind-golden-ratio'), powerLaw: t('color-ind-power-law'), halving: t('color-ind-halving'), rsi: t('color-ind-rsi'),
    macd: t('color-ind-macd'), macdSignal: t('color-ind-macd-signal'), mayer: t('color-ind-mayer'), volumeAvg: t('color-ind-volume-avg'), volume: t('color-ind-volume-avg'), stochRsi: t('color-ind-stoch-rsi'),
    mvrv: t('color-ind-mvrv'), fearGreed: t('color-ind-fear-greed'), atr: t('color-ind-atr'), obv: t('color-ind-obv'),
  },
  font: t('font-sans').replace(/"/g, "'"),
  radiusSm: t('radius-sm'), radiusMd: t('radius-md'), radiusLg: t('radius-lg'), radiusPill: t('radius-pill'),
  axisW: t('size-price-axis'), timeAxisH: t('size-time-axis'), headerH: t('size-header'), sidebarW: t('size-sidebar'), rowH: t('size-row'), control: t('size-control'),
  gap: t('space-card-gap'), pad: t('space-card-pad'),
  lineW: parseFloat(t('stroke-line')), lineW2: parseFloat(t('stroke-line-second')),
  shadowCard: t('shadow-card'), shadow: t('shadow-popover'),
};
export const FONT_LINK = 'https://fonts.googleapis.com/css2?family=Nunito:wght@500;600;700;800&display=swap';

// ---- helpers ----------------------------------------------------------------------------------
export const st = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false).map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}:${v}`).join(';');
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const MINUS = '−';
const abs = (n, d) => Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const num = (n, d = 2) => (n < 0 ? MINUS : '') + abs(n, d);
export const signed = (n, d = 2) => (n < 0 ? MINUS : '+') + abs(n, d);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dateD = (ms) => { const d = new Date(ms); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
export const dateLabel = (tf, ms) => (tf === '1D' ? dateD(ms) : tf === '1W' ? `Week of ${dateD(ms)}` : `${MONTHS[new Date(ms).getUTCMonth()]} ${new Date(ms).getUTCFullYear()}`);
export const BTN = { font: 'inherit', color: 'inherit', background: 'none', border: '0', padding: '0', margin: '0', cursor: 'pointer' };
export const focusRing = { outline: `${t('stroke-focus')} solid ${C.ring}`, outlineOffset: t('focus-offset') };
export const card = (extra = {}) => ({ background: C.panel, borderRadius: C.radiusLg, boxShadow: C.shadowCard, ...extra });

// WCAG 2.x contrast ratio.
const lin = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const lum = (h) => { const [r, g, b] = lin(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

// ---- glyphs: small, round-cornered -------------------------------------------------------------
const icon = (size, inner) => `<svg width="${size}" height="${size}" viewBox="0 0 12 12" aria-hidden="true" style="flex:none;display:block">${inner}</svg>`;
const soft = 'stroke-linejoin:round;stroke-linecap:round';
export const stateGlyph = (state, color = C.state[state]) => icon(11, {
  bullish: `<path d="M6 2.6 10 9.2H2Z" fill="${color}" stroke="${color}" style="stroke-width:1.8px;${soft}"></path>`,
  bearish: `<path d="M2 2.8H10L6 9.4Z" fill="${color}" stroke="${color}" style="stroke-width:1.8px;${soft}"></path>`,
  neutral: `<rect x="1.5" y="4.4" width="9" height="3.2" rx="1.6" fill="${color}"></rect>`,
  unavailable: `<circle cx="6" cy="6" r="4" fill="none" stroke="${color}" style="stroke-width:1.6px;stroke-dasharray:0.1 3.1;stroke-linecap:round"></circle>`,
}[state]);
const statusGlyph = (kind) => (kind === 'none' ? '' : icon(12, {
  live: `<circle cx="6" cy="6" r="4.2" fill="${C.status.live}"></circle>`,
  polling: `<circle cx="6" cy="6" r="4.2" fill="none" stroke="${C.status.warning}" style="stroke-width:1.8px"></circle><circle cx="6" cy="6" r="1.8" fill="${C.status.warning}"></circle>`,
  reconnecting: `<circle cx="6" cy="6" r="4.2" fill="none" stroke="${C.status.warning}" style="stroke-width:1.8px;stroke-dasharray:0.1 3.3;stroke-linecap:round"></circle>`,
  stale: `<path d="M6 1.8 10.6 10H1.4Z" fill="none" stroke="${C.status.stale}" style="stroke-width:1.5px;${soft}"></path><path d="M6 5V7.2M6 8.6V8.7" fill="none" stroke="${C.status.stale}" style="stroke-width:1.5px;${soft}"></path>`,
}[kind]));
const chevron = icon(10, `<path d="M2.5 4.5 6 8 9.5 4.5" fill="none" stroke="${C.secondary}" style="stroke-width:1.6px;${soft}"></path>`);
const infoIcon = (color) => icon(15, `<circle cx="6" cy="6" r="4.9" fill="none" stroke="${color}" style="stroke-width:1.2px"></circle><path d="M6 5.6V8.4" fill="none" stroke="${color}" style="stroke-width:1.4px;${soft}"></path><circle cx="6" cy="3.6" r=".85" fill="${color}"></circle>`);
const okIcon = icon(12, `<path d="M2.4 6.4 5 8.9 9.6 3.6" fill="none" stroke="${C.status.live}" style="stroke-width:1.8px;${soft}"></path>`);
const failIcon = icon(12, `<path d="M3.2 3.2 8.8 8.8M8.8 3.2 3.2 8.8" fill="none" stroke="${C.status.stale}" style="stroke-width:1.8px;${soft}"></path>`);
export const resetIcon = (color = C.secondary) => icon(12, `<path d="M9.9 6.4A3.9 3.9 0 1 1 8.6 3.3" fill="none" stroke="${color}" style="stroke-width:1.5px;${soft}"></path><path d="M8.9 1.2V3.6H6.5" fill="none" stroke="${color}" style="stroke-width:1.5px;${soft}"></path>`);

// ---- shared components (src/shared/components) -------------------------------------------------
export function segmented({ label, options, component }) {
  const btn = (o) => `<button type="button" aria-pressed="${o.selected ? 'true' : 'false'}" style="${st({ ...BTN, height: '26px', minWidth: '42px', padding: '0 12px', fontSize: '13px', fontWeight: o.selected ? 800 : 600, color: o.selected ? C.onFill : C.secondary, background: o.selected ? C.accent : 'transparent', borderRadius: C.radiusPill, ...(o.focus ? focusRing : {}) })}">${o.text}</button>`;
  return `<fieldset data-component="${component}" aria-label="${label}" style="${st({ display: 'flex', gap: '2px', margin: '0', padding: '3px', minWidth: '0', border: `1px solid ${C.borderDefault}`, borderRadius: C.radiusPill, background: C.panel })}">${options.map(btn).join('')}</fieldset>`;
}

export function toggle({ on, label, disabled, focus, describedBy }) {
  const track = st({ display: 'block', position: 'relative', width: '32px', height: '18px', boxSizing: 'border-box', borderRadius: C.radiusPill, background: on ? C.accent : C.app, border: `1.5px ${disabled ? 'dashed' : 'solid'} ${on ? C.accent : C.borderControl}`, opacity: disabled ? 0.5 : undefined });
  const knob = st({ position: 'absolute', top: '1.5px', left: on ? '15.5px' : '1.5px', width: '12px', height: '12px', borderRadius: '50%', background: on ? C.onFill : C.secondary });
  return `<button type="button" role="switch" aria-checked="${on ? 'true' : 'false'}" aria-label="${esc(label)}"${disabled ? ' disabled="true"' : ''}${describedBy ? ` aria-describedby="${describedBy}"` : ''} style="${st({ ...BTN, flex: 'none', width: '36px', height: C.control, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: C.radiusPill, cursor: disabled ? 'not-allowed' : 'pointer', ...(focus ? focusRing : {}) })}"><span style="${track}"><span style="${knob}"></span></span></button>`;
}

export function stateChip(state, { flag, width = '86px' } = {}) {
  return `<span data-component="shared/components/StateChip" style="${st({ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px', width, fontSize: '12.5px', fontWeight: 600, color: C.state[state], whiteSpace: 'nowrap' })}">${stateGlyph(state)}<span>${state}${flag ? `<span style="color:${C.secondary}">, ${flag}</span>` : ''}</span></span>`;
}

export function button(text, { kind = 'default', focus, disabled, height = '30px', icon: ic = '' } = {}) {
  const look = kind === 'primary' ? { background: C.accent, color: C.onFill, border: `1px solid ${C.accent}`, fontWeight: 800 }
    : kind === 'ghost' ? { background: 'transparent', color: C.secondary, border: '1px solid transparent', fontWeight: 600 }
      : { background: C.raised, color: C.primary, border: `1px solid ${C.borderDefault}`, fontWeight: 600 };
  return `<button type="button"${disabled ? ' disabled="true"' : ''} style="${st({ ...BTN, ...look, display: 'inline-flex', alignItems: 'center', gap: '6px', height, padding: '0 12px', fontSize: '13px', borderRadius: C.radiusPill, whiteSpace: 'nowrap', opacity: disabled ? 0.5 : undefined, cursor: disabled ? 'not-allowed' : 'pointer', ...(focus ? focusRing : {}) })}">${ic}${text}</button>`;
}

// ---- hover hint (CR 2026-12-08, Contract table: exact text) ------------------------------------
export const HINTS = {
  bmsb: ['Shades the zone between the 20-week SMA and the 21-week EMA.', 'Shows whether price is holding above the zone that has tended to support bull markets.'],
  sma200w: ['Averages the last 200 weekly closes.', 'Marks the very long-term trend. Price has spent little time below it.'],
  smaCross: ['Compares the 50-day and 200-day averages and marks where they cross.', 'Shows whether the medium-term trend is above or below the long-term one.'],
  rsi: ['Measures recent gains against recent losses on a 0–100 scale.', 'Shows whether momentum is with buyers (above 50) or sellers (below 50), and when it is stretched.'],
  macd: ['Tracks the gap between a fast and a slow average, with a signal line.', 'Shows whether momentum is strengthening or fading.'],
  piCycle: ['Compares the 111-day average with twice the 350-day average.', 'Warns when price has run up unusually fast, as it did near some past cycle tops.'],
  twoYearMa: ['Draws the 2-year average and five times that average.', 'Frames where price sits between historically cheap and historically overheated.'],
  mayer: ['Divides price by its 200-day average.', 'Shows how far price is stretched above or below its long-term trend.'],
  fearGreed: ['Scores market mood from 0 (extreme fear) to 100 (extreme greed).', 'A contrarian gauge: extreme fear has tended to come with low prices, extreme greed with high ones.'],
  mvrv: ['Compares Bitcoin\'s market value with the value at which its coins last moved.', 'Shows whether holders overall sit on large profits (overheated) or on losses (cheap).'],
  bollinger: ['Draws a band two standard deviations either side of the 20-bar average.', 'Shows how volatile price is and when it is stretched to an edge.'],
  volume: ['Shows how much bitcoin traded on Bitstamp in each bar, with a 20-bar average.', 'Helps judge whether a move had real participation behind it.'],
  halving: ['Marks the dates when the new-bitcoin reward was halved.', 'Gives the four-year supply cycle as context for the chart.'],
  atr: ['Averages the size of recent price ranges.', 'Shows how much price typically moves per bar.'],
  obv: ['Adds volume on up bars and subtracts it on down bars.', 'Shows whether volume is flowing in or out over time.'],
  stochRsi: ['Shows where the RSI sits within its own recent range.', 'A faster, more sensitive read of momentum swings.'],
  goldenRatio: ['Draws the 350-day average multiplied by 1.6, 2, 3, 5, 8, 13 and 21.', 'Offers reference levels where past cycles met resistance.'],
  powerLaw: ['Draws a fixed long-term growth curve fitted to Bitcoin\'s whole history.', 'A rough reference for where price sits against its long-run path.'],
};
export const HINT_W = 292;

// The visible bubble: two labelled lines and "Click for details".
export function hintBubble(id) {
  const [does, purpose] = HINTS[id];
  const line = (k, v) => `<span style="display:flex;flex-direction:column;gap:1px"><span style="${st({ fontSize: '11.5px', lineHeight: '15px', fontWeight: 800, color: C.muted })}">${k}</span><span style="${st({ fontSize: '13px', lineHeight: '18px', fontWeight: 500, color: C.primary })}">${esc(v)}</span></span>`;
  return `<span data-component="shared/components/HintTooltip" style="${st({ flex: 'none', width: `${HINT_W}px`, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px 14px', background: C.raised, border: `1px solid ${C.borderDefault}`, borderRadius: '14px', boxShadow: C.shadow, textAlign: 'left', whiteSpace: 'normal', pointerEvents: 'auto' })}">${line('What it does', does)}${line('Purpose', purpose)}<span style="${st({ fontSize: '12px', lineHeight: '16px', fontWeight: 700, color: C.accent })}">Click for details</span></span>`;
}

// Info control with its hint. The hint opens to the left of the list, level with the row, so it
// never covers the row's state label or toggle, nor the info icons above and below. A transparent
// bridge keeps it open while the pointer travels from the icon to the bubble (WCAG 1.4.13).
// place: 'down' = bubble top level with the row; 'up' = bubble bottom level with the row.
export function infoButton(name, { open, focus, hint, place = 'down', force, hover } = {}) {
  const tipId = hint ? `hint-${hint}` : '';
  const btn = `<button type="button" aria-label="About ${esc(name)}" aria-expanded="${open ? 'true' : 'false'}"${tipId ? ` aria-describedby="${tipId}"` : ''} style="${st({ ...BTN, flex: 'none', width: C.control, height: C.control, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: open || hover ? C.hover : 'transparent', ...(focus ? focusRing : {}) })}">${infoIcon(open || hover || focus ? C.primary : C.secondary)}</button>`;
  if (!hint) return btn;
  const bridge = `<span aria-hidden="true" style="${st({ flex: '1 1 auto', height: C.rowH, pointerEvents: 'auto' })}"></span>`;
  const tip = `<span id="${tipId}" role="tooltip" class="hint" style="${st({ position: 'absolute', right: '70px', [place === 'down' ? 'top' : 'bottom']: '0', width: `${HINT_W + 308}px`, alignItems: place === 'down' ? 'flex-start' : 'flex-end', zIndex: 30, pointerEvents: 'none', display: force ? 'flex' : undefined })}">${hintBubble(hint)}${bridge}</span>`;
  return `<span class="hint-anchor" style="display:flex;flex:none">${btn}${tip}</span>`;
}

export function fearGreedBadge(fng) {
  const inner = fng.unavailable ? `<span style="color:${C.state.unavailable}">Fear &amp; Greed unavailable</span>`
    : `<span style="color:${C.secondary}">Fear &amp; Greed</span><span style="font-weight:800;color:${C.primary}">${fng.value} · ${fng.label}</span>`;
  return `<div data-component="features/chart/FearGreedBadge" style="${st({ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', whiteSpace: 'nowrap' })}"><span style="${st({ display: 'inline-flex', alignItems: 'center', gap: '8px', height: '30px', padding: '0 14px', background: C.panel, border: `1px ${fng.unavailable ? 'dashed' : 'solid'} ${C.borderDefault}`, borderRadius: C.radiusPill })}">${inner}</span><a href="https://alternative.me/crypto/fear-and-greed-index/" target="_blank" rel="noopener">alternative.me</a></div>`;
}

export function statusPill(kind, label, { open, focus } = {}) {
  return `<button type="button" data-component="features/data-status/StatusIndicator" aria-haspopup="true" aria-expanded="${open ? 'true' : 'false'}" aria-label="Data status: ${esc(label)}" style="${st({ ...BTN, flex: 'none', display: 'flex', alignItems: 'center', gap: '8px', height: '30px', padding: '0 12px 0 13px', fontSize: '13px', fontWeight: 700, color: C.primary, whiteSpace: 'nowrap', background: open ? C.raised : C.panel, border: `1px solid ${C.borderDefault}`, borderRadius: C.radiusPill, ...(focus ? focusRing : {}) })}">${statusGlyph(kind)}<span>${label}</span>${chevron}</button>`;
}

export function sourceList(rows, { style = {} } = {}) {
  const row = (r, i) => `<li style="${st({ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '30px', fontSize: '13px', borderTop: i ? `1px solid ${C.borderDefault}` : undefined })}"><span style="flex:0 0 112px;color:${C.primary};font-weight:600">${r.name}</span>${r.ok ? okIcon : failIcon}<span style="flex:1 1 auto;color:${r.ok ? C.secondary : C.status.stale}">${r.ok ? 'OK' : r.failure}</span>${r.ok ? '' : `<span style="color:${C.secondary}">${r.time}</span>`}</li>`;
  const failed = rows.some((r) => !r.ok);
  return `<div data-component="features/data-status/SourceList" style="${st({ width: '364px', boxSizing: 'border-box', padding: '12px 16px 10px', background: C.raised, border: `1px solid ${C.borderDefault}`, borderRadius: C.radiusLg, boxShadow: C.shadow, ...style })}"><div style="${st({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '6px' })}"><h2 style="${st({ margin: '0', fontSize: '14px', fontWeight: 800, color: C.primary })}">Sources</h2>${button('Retry', { disabled: !failed, height: '26px' })}</div><ul style="margin:0;padding:0;list-style:none">${rows.map(row).join('')}</ul></div>`;
}
export const SOURCES_OK = ['Candles', 'Live price', 'Fear &amp; Greed', 'MVRV Z-score', 'Block height'].map((name) => ({ name, ok: true }));

// ---- header (features/chart) -------------------------------------------------------------------
export function header(o) {
  const tone = o.dir === 'up' ? C.up : o.dir === 'down' ? C.down : C.secondary;
  const change = o.dir ? `<span style="${st({ display: 'inline-flex', alignItems: 'center', height: '24px', padding: '0 10px', fontSize: '13px', fontWeight: 700, color: tone, background: C.raised, borderRadius: C.radiusPill })}">${o.change}</span>` : `<span style="font-size:14px;color:${tone}">${o.change}</span>`;
  return `<header data-component="features/chart/ChartHeader" style="${st({ display: 'flex', alignItems: 'center', gap: '14px', height: C.headerH, boxSizing: 'border-box', padding: '0 4px' })}">`
    + `<div style="display:flex;align-items:center;gap:12px;white-space:nowrap;margin-right:6px"><h1 style="${st({ margin: '0', fontSize: '15px', fontWeight: 800, color: C.secondary })}">BTC/USD</h1><span style="${st({ fontSize: '22px', fontWeight: 800, lineHeight: '26px', color: C.primary })}">${o.price}</span>${change}</div>`
    + segmented({ label: 'Timeframe', component: 'features/chart/TimeframeSwitch', options: ['1D', '1W', '1M'].map((x) => ({ text: x, selected: x === o.tf, focus: x === o.focusTf })) })
    + segmented({ label: 'Price scale', component: 'features/chart/ScaleControl', options: [{ text: 'Linear', selected: o.scale === 'linear' }, { text: 'Log', selected: o.scale === 'log' }] })
    + '<div style="flex:1 1 auto"></div>'
    + fearGreedBadge(o.fng)
    + statusPill(o.status.kind, o.status.label, { open: o.statusOpen })
    + '</header>';
}

// ---- indicator list (features/indicators) ------------------------------------------------------
export const GROUPS = [
  { name: 'Trend &amp; Momentum', tally: true, items: [['bmsb', 'Bull Market Support Band'], ['sma200w', '200-week SMA'], ['smaCross', '50/200-day SMA cross'], ['rsi', 'RSI', 'pane'], ['macd', 'MACD', 'pane']] },
  { name: 'Cycle Valuation', tally: true, items: [['piCycle', 'Pi Cycle Top'], ['twoYearMa', '2-Year MA Multiplier'], ['mayer', 'Mayer Multiple', 'pane'], ['fearGreed', 'Fear &amp; Greed Index', 'pane'], ['mvrv', 'MVRV Z-score', 'pane']] },
  { name: 'Context', items: [['bollinger', 'Bollinger Bands'], ['volume', 'Volume', 'pane'], ['halving', 'Halving markers']] },
  { name: 'Optional', items: [['atr', 'ATR', 'pane'], ['obv', 'OBV', 'pane'], ['stochRsi', 'Stochastic RSI', 'pane'], ['goldenRatio', 'Golden Ratio Multiplier'], ['powerLaw', 'Power-law trend']] },
];
export const NAMES = Object.fromEntries(GROUPS.flatMap((g) => g.items.map(([id, name]) => [id, name])));
const ORDER = GROUPS.flatMap((g) => g.items.map(([id]) => id));
export const DEFAULT_ON = {
  '1D': ['smaCross', 'bollinger', 'sma200w', 'halving', 'volume', 'rsi', 'macd'],
  '1W': ['bmsb', 'sma200w', 'piCycle', 'halving', 'rsi', 'macd', 'mayer'],
  '1M': ['sma200w', 'twoYearMa', 'halving', 'rsi', 'macd', 'mayer'],
};

function swatch(id) {
  const dotted = id === 'halving';
  return `<span aria-hidden="true" style="${st({ flex: 'none', width: '14px', height: '0', borderTop: `3px ${dotted ? 'dotted' : 'solid'} ${C.ind[id]}`, borderRadius: dotted ? undefined : '2px' })}"></span>`;
}

// o: { on, states, paneLimit, infoOpen, focusToggle, hints (default true), hintOpen, hintFocus }
export function indicatorRow([id, name, pane], o) {
  const on = o.on.includes(id);
  const blocked = pane && o.paneLimit && !on;
  const nameBlock = `<span style="${st({ flex: '1 1 auto', minWidth: '0', display: 'flex', flexDirection: 'column' })}"><span style="${st({ fontSize: '13px', lineHeight: '15px', fontWeight: 600, color: on ? C.primary : C.secondary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' })}">${name}</span>${blocked ? `<span id="pane-limit-${id}" style="font-size:11.5px;line-height:13px;color:${C.muted}">Hide a pane first</span>` : ''}</span>`;
  const plain = name.replace(/&amp;/g, '&');
  const active = o.infoOpen === id || o.hintOpen === id;
  const info = infoButton(plain, { open: o.infoOpen === id, hint: o.hints === false ? null : id, place: ORDER.indexOf(id) >= 10 ? 'up' : 'down', force: o.hintOpen === id, hover: o.hintOpen === id && !o.hintFocus, focus: o.hintOpen === id && o.hintFocus });
  return `<li data-component="features/indicators/IndicatorRow" style="${st({ position: 'relative', flex: `1 1 ${C.rowH}`, maxHeight: blocked ? '40px' : '34px', display: 'flex', alignItems: 'center', gap: '6px', minHeight: blocked ? '32px' : C.rowH, margin: '0 6px', padding: blocked ? '2px 4px 2px 10px' : '0 4px 0 10px', boxSizing: 'border-box', borderRadius: C.radiusMd, background: active ? C.raised : undefined })}">${swatch(id)}${nameBlock}${o.states && o.states[id] ? stateChip(o.states[id]) : ''}${info}${toggle({ on, label: `Show ${plain}`, disabled: blocked, describedBy: blocked ? `pane-limit-${id}` : undefined, focus: o.focusToggle === id })}</li>`;
}

export function indicatorGroup(g, o) {
  return `<section style="${st({ display: 'flex', flexDirection: 'column', flex: `${g.items.length} 1 auto`, minHeight: '0' })}"><h3 style="${st({ flex: 'none', margin: '0', padding: '4px 16px 0', height: '24px', boxSizing: 'border-box', display: 'flex', alignItems: 'center', fontSize: '12px', fontWeight: 800, color: C.muted })}">${g.name}</h3><ul style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;flex:1 1 auto;min-height:0">${g.items.map((it) => indicatorRow(it, { ...o, states: g.tally ? o.states : null })).join('')}</ul></section>`;
}

export function sidebar(o) {
  return `<aside data-component="features/indicators/IndicatorList" aria-label="Indicators" style="${st({ ...card(), display: 'flex', flexDirection: 'column', minHeight: '0', padding: '4px 0 8px' })}">`
    + `<div style="${st({ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '38px', padding: '0 6px 0 16px' })}"><h2 style="${st({ margin: '0', fontSize: '15px', fontWeight: 800, color: C.primary })}">Indicators</h2>${button('Reset to defaults', { kind: 'ghost', height: '26px', icon: resetIcon() })}</div>`
    + GROUPS.map((g) => indicatorGroup(g, o)).join('') + '</aside>';
}

// ---- confluence panel (features/confluence) ----------------------------------------------------
export function tallyBar(counts, height = '10px') {
  const seg = ['bullish', 'neutral', 'bearish'].filter((k) => counts[k] > 0).map((k) => `<span style="${st({ flex: `${counts[k]} 1 0px`, background: C.state[k], borderRadius: C.radiusPill })}"></span>`).join('');
  return `<div aria-hidden="true" data-component="shared/components/TallyBar" style="${st({ display: 'flex', gap: '3px', height, borderRadius: C.radiusPill, background: seg ? undefined : C.borderDefault })}">${seg}</div>`;
}

export function tally({ title, cycleNote, groups, total = 5 }) {
  const counts = { bullish: groups.bullish.length, neutral: groups.neutral.length, bearish: groups.bearish.length };
  const available = counts.bullish + counts.neutral + counts.bearish;
  const label = { bullish: 'Bullish', neutral: 'Neutral', bearish: 'Bearish' };
  const count = (k) => `<div style="display:flex;align-items:baseline;gap:5px;white-space:nowrap"><span style="${st({ fontSize: TOKENS['font-size-xl'], lineHeight: '30px', fontWeight: 800, color: counts[k] ? C.primary : C.muted })}">${counts[k]}</span><span style="${st({ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '12px', fontWeight: 700, color: C.state[k] })}">${stateGlyph(k)}${label[k]}</span></div>`;
  const nameRow = (lab, color, text) => `<div style="display:flex;gap:6px;font-size:12px;line-height:16px"><span style="flex:0 0 70px;font-weight:700;color:${color}">${lab}</span><span style="color:${C.secondary}">${text}</span></div>`;
  const names = (k) => (groups[k].length ? nameRow(label[k], C.state[k], groups[k].join(', ')) : '');
  const right = available < total ? `<span style="font-size:12.5px;font-weight:700;color:${C.state.unavailable};white-space:nowrap">${available} of ${total} available</span>` : '';
  return `<section data-component="features/confluence/Tally" style="${st({ ...card(), minWidth: '0', display: 'flex', flexDirection: 'column', gap: '8px', padding: `12px ${C.pad}` })}">`
    + `<div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px"><h2 style="${st({ margin: '0', fontSize: '14px', fontWeight: 800, color: C.primary, whiteSpace: 'nowrap' })}">${title}</h2>${right}</div>`
    + `<div style="display:flex;justify-content:space-between;gap:4px;max-width:330px">${count('bullish')}${count('neutral')}${count('bearish')}</div>`
    + tallyBar(counts)
    + `<div style="display:flex;flex-direction:column;gap:2px">${names('bullish')}${names('neutral')}${names('bearish')}${groups.unavailable && groups.unavailable.length ? nameRow('Unavailable', C.state.unavailable, groups.unavailable.join(', ')) : ''}</div>`
    + (cycleNote ? `<p style="${st({ margin: 'auto 0 0', fontSize: '12px', lineHeight: '16px', color: C.muted })}">The same on every timeframe. Here bullish means historically cheap and bearish means historically overheated.</p>` : '')
    + '</section>';
}

export function contextNotes(o) {
  const row = (k, v) => `<div style="display:flex;gap:8px;font-size:12px;line-height:16px"><dt style="flex:none;font-weight:700;color:${C.muted}">${k}</dt><dd style="margin:0;color:${C.primary}">${v}</dd></div>`;
  const live = o.stale
    ? `<p style="${st({ margin: '0', fontSize: '12px', lineHeight: '16px', color: C.status.stale })}">Stale — last updated ${o.stale}</p>`
    : `<p style="${st({ margin: '0', fontSize: '12px', lineHeight: '16px', color: C.secondary })}">Live — based on the forming candle; readings can change until it closes <span style="color:${C.primary};font-weight:700;white-space:nowrap">(${o.countdown} left)</span></p>`;
  return `<section data-component="features/confluence/ContextNotes" style="${st({ ...card(), minWidth: '0', display: 'flex', flexDirection: 'column', gap: '8px', padding: `12px ${C.pad}` })}">`
    + `<dl style="margin:0;display:flex;flex-direction:column;gap:4px">${row(`Bollinger Bands · ${o.tf}`, o.bollinger)}${row(`Volume · ${o.tf}`, o.volume)}${row('Halving', o.halving)}</dl>`
    + `<div style="${st({ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '2px', padding: '6px 10px', background: C.app, borderRadius: C.radiusMd })}">${live}<p style="${st({ margin: '0', fontSize: '12px', lineHeight: '16px', color: C.secondary })}">No indicator set guarantees results.</p></div>`
    + '</section>';
}

export function confluence(o) {
  return `<section data-component="features/confluence/ConfluencePanel" aria-label="Confluence" style="${st({ flex: 'none', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.12fr)', gap: C.gap })}">`
    + tally({ title: `Trend &amp; Momentum · ${o.tf}`, groups: o.trend })
    + tally({ title: 'Cycle Valuation', cycleNote: true, groups: o.cycle })
    + contextNotes(o) + '</section>';
}

// ---- footer (CHART-9, exact wording) -----------------------------------------------------------
export function footer() {
  const item = (inner) => `<span style="white-space:nowrap">${inner}</span>`;
  return `<footer data-component="features/chart/AttributionFooter" style="${st({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: '28px', rowGap: '2px', boxSizing: 'border-box', padding: '2px 8px 0', fontSize: '12px', lineHeight: '18px', color: C.secondary })}">`
    + `<div style="display:flex;flex-wrap:wrap;column-gap:20px">${item('Price data: Bitstamp')}${item('<a href="https://alternative.me/crypto/fear-and-greed-index/" target="_blank" rel="noopener">Fear &amp; Greed Index: alternative.me</a>')}${item('<a href="https://bitview.space/" target="_blank" rel="noopener">MVRV Z-score: Bitview (CC BY 4.0)</a>')}${item('Block height: mempool.space')}</div>`
    + `<p style="margin:0;color:${C.muted}">For personal information only. Not financial advice. Indicators describe the past and guarantee nothing.</p>`
    + '</footer>';
}

// ---- full info note (CONF-6: the click state) --------------------------------------------------
export function infoPopover({ title, parts, source, style = {} }) {
  const part = ([h, body]) => `<div><h3 style="${st({ margin: '0 0 2px', fontSize: '11.5px', lineHeight: '15px', fontWeight: 800, color: C.muted })}">${h}</h3><p style="${st({ margin: '0', fontSize: '13px', lineHeight: '19px', color: C.primary })}">${body}</p></div>`;
  return `<div data-component="shared/components/InfoPopover" role="dialog" aria-label="About ${title}" style="${st({ width: '356px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px 18px 16px', background: C.raised, border: `1px solid ${C.borderDefault}`, borderRadius: C.radiusLg, boxShadow: C.shadow, ...style })}">`
    + `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><h2 style="${st({ margin: '0', fontSize: '15px', fontWeight: 800, color: C.primary })}">${title}</h2>${button('Close', { kind: 'ghost', height: '26px' })}</div>`
    + parts.map(part).join('')
    + `<div><h3 style="${st({ margin: '0 0 2px', fontSize: '11.5px', lineHeight: '15px', fontWeight: 800, color: C.muted })}">Source</h3><p style="margin:0;font-size:13px;line-height:19px"><a href="${source.href}" target="_blank" rel="noopener">${source.text}</a></p></div>`
    + '</div>';
}
export const PI_CYCLE_NOTE = {
  title: 'Pi Cycle Top',
  parts: [
    ['What it measures', 'Compares two averages of daily closes: the 111-day SMA and twice the 350-day SMA. A cross marker shows where the 111-day line moves up to or above the doubled 350-day line. The parameters are fixed.'],
    ['How its state is decided', 'Bearish while the 111-day SMA is at or above twice the 350-day SMA. Neutral otherwise. It is never bullish.'],
    ['Known weakness', 'Its two windows are fitted to a small number of past tops. It did not fire at the November 2021 high or in the 2024–25 rally.'],
  ],
  source: { href: 'https://www.coinglass.com/pro/onchain/bitcoin-pi-cycle-top-moving-average-signal', text: 'CoinGlass: Pi Cycle Top' },
};

// ---- artboard wrapper --------------------------------------------------------------------------
export const ROOT_TEXT = { fontFamily: C.font, fontVariantNumeric: 'tabular-nums', fontSize: '14px', fontWeight: 500, lineHeight: '1.4', color: C.primary };

export function artboard({ title, w, h, body }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="${FONT_LINK.replace(/&/g, '&amp;')}">
<style>
body{margin:0;background:${C.app}}
x-dc{display:block}
a{color:${C.accent};text-underline-offset:2px}a:hover{color:${C.ring}}
button:focus-visible,a:focus-visible{outline:${TOKENS['stroke-focus']} solid ${C.ring};outline-offset:${TOKENS['focus-offset']}}
.hint{display:none}
.hint-anchor:hover>.hint,.hint-anchor:has(:focus-visible)>.hint{display:flex}
</style>
</helmet>
${body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${w},"height":${h}}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>
</body>
</html>
`;
}
