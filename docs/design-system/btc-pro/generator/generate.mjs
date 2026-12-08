// Builds the BTC Pro mockup artboards (soft dark, revision 2).
//   node docs/design-system/btc-pro/generator/generate.mjs [--report] [--verify-dir=<folder>]
// Reads project/tokens.css, writes project/*.dc.html, project/canvas.json and index.html.
// --verify-dir also writes a few check-only variants (hint open on other rows) to that folder.
import fs from 'node:fs';
import path from 'node:path';
import { build, NOW } from './data.mjs';
import { chart } from './chart.mjs';
import {
  ROOT, TOKENS, C, st, num, signed, dateD, contrast, ROOT_TEXT, card, artboard, header, sidebar, confluence, footer, button, segmented, toggle, stateChip,
  statusPill, sourceList, SOURCES_OK, fearGreedBadge, infoPopover, PI_CYCLE_NOTE, infoButton, hintBubble, tally, tallyBar, indicatorGroup, indicatorRow, GROUPS, NAMES, DEFAULT_ON, resetIcon,
} from './ui.mjs';

const OUT = path.join(ROOT, 'project');
const M = build();
const TF = { '1D': M.timeframe('1D'), '1W': M.timeframe('1W'), '1M': M.timeframe('1M') };
const RANGE = { '1D': 365, '1W': 208, '1M': Infinity }; // CHART-1 default visible range
const PAD = { '1D': 8, '1W': 5, '1M': 4 };
const OVERLAYS = ['bmsb', 'sma200w', 'smaCross', 'piCycle', 'twoYearMa', 'bollinger', 'halving'];
const PANE_ORDER = ['volume', 'rsi', 'macd', 'stochRsi', 'mayer', 'mvrv', 'fearGreed', 'atr', 'obv']; // CHART-6
const TREND = ['bmsb', 'sma200w', 'smaCross', 'rsi', 'macd'], CYCLE = ['piCycle', 'twoYearMa', 'mayer', 'fearGreed', 'mvrv'];
const LOCAL_TIME = '01:20:02'; // sample "last updated" time in the browser's time zone

function statesFor(tf, { fngDown, noCandles } = {}) {
  const n = M.nativeStates(TF[tf]);
  const s = { ...M.fixedStates, rsi: n.rsi, macd: n.macd, fearGreed: fngDown ? 'unavailable' : M.fearGreed.state, mvrv: M.mvrv.state };
  if (noCandles) for (const id of [...TREND, 'piCycle', 'twoYearMa', 'mayer']) s[id] = 'unavailable';
  return s;
}
const groupsOf = (ids, states) => Object.fromEntries(['bullish', 'neutral', 'bearish', 'unavailable'].map((k) => [k, ids.filter((id) => states[id] === k).map((id) => NAMES[id])]));

function countdown(tf) {
  const d = new Date(NOW), y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate();
  const end = tf === '1D' ? Date.UTC(y, m, day + 1) : tf === '1W' ? Date.UTC(y, m, day + 7 - ((d.getUTCDay() + 6) % 7)) : Date.UTC(y, m + 1, 1);
  const s = Math.floor((end - NOW) / 1000), p = (n) => String(n).padStart(2, '0');
  return `${s >= 86400 ? `${Math.floor(s / 86400)}d ` : ''}${p(Math.floor((s % 86400) / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}
function notesFor(tf) {
  const n = M.notes(TF[tf]);
  return {
    tf, countdown: countdown(tf),
    bollinger: n.bollinger + (n.squeeze ? ', squeeze' : ''),
    volume: `last closed candle ${n.volumeAbove ? 'above' : 'below'} its 20-bar average`,
    halving: `${M.halving.daysSince} days since the last halving. Next estimated ${dateD(M.halving.nextDate)}, in ${M.halving.daysUntil} days.`,
  };
}
const change = M.price - M.dayOpen;
const LIVE_HEADER = { price: num(M.price), change: `${signed(change)} (${signed((change / M.dayOpen) * 100)}%)`, dir: change >= 0 ? 'up' : 'down' };
const FNG = { value: M.fearGreed.value, label: M.fearGreed.label };

const PAD_X = 12, COL_GAP = 10;
const rootStyle = (extra = {}) => st({ ...ROOT_TEXT, position: 'relative', display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr) auto', rowGap: C.gap, height: '100vh', minHeight: '720px', minWidth: '1280px', boxSizing: 'border-box', padding: `8px ${PAD_X}px 8px`, overflow: 'hidden', background: C.app, ...extra });
const mainStyle = st({ display: 'grid', gridTemplateColumns: `minmax(0, 1fr) ${C.sidebarW}`, columnGap: `${COL_GAP}px`, minHeight: '0' });
const leftStyle = st({ display: 'flex', flexDirection: 'column', gap: C.gap, minWidth: '0', minHeight: '0' });

// A full chart screen (App.tsx): header, chart + confluence panel, indicator list, footer.
function screen(o) {
  const tf = o.tf, d = TF[tf];
  const states = statesFor(tf, o);
  const on = o.on ?? DEFAULT_ON[tf];
  const panes = PANE_ORDER.filter((id) => on.includes(id));
  const to = o.to ?? d.bars.length, from = Math.max(0, to - (o.range ?? RANGE[tf]));
  const chartHtml = chart({ data: d, from, to, rightPad: o.to ? 1 : PAD[tf], scale: o.scale, overlays: OVERLAYS.filter((id) => on.includes(id)), panes, hover: o.hover ?? null, hoverPrice: o.hoverPrice });
  const panel = confluence({ ...notesFor(tf), trend: groupsOf(TREND, states), cycle: groupsOf(CYCLE, states) });
  return `<div style="${rootStyle()}">`
    + header({ ...LIVE_HEADER, tf, scale: o.scale, fng: FNG, status: { kind: 'live', label: 'Live' } })
    + `<main style="${mainStyle}"><div style="${leftStyle}">${chartHtml}${panel}</div>${sidebar({ on, states, paneLimit: panes.length >= 4, infoOpen: o.infoOpen, hintOpen: o.hintOpen, hintFocus: o.hintFocus })}</main>`
    + footer() + (o.float ?? '') + '</div>';
}

// Loading and error states (CHART-8): the chart area is replaced, the credits stay.
function emptyScreen(kind) {
  const states = statesFor('1D', { noCandles: true });
  const box = { ...card({ background: C.chart }), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', minWidth: '0' };
  const body = kind === 'loading'
    ? `<div role="status" style="${st(box)}"><p style="${st({ margin: '0', fontSize: '18px', fontWeight: 800 })}">Loading price history</p><div aria-hidden="true" style="display:flex;gap:6px">${[1, 1, 1, 0, 0, 0].map((x) => `<span style="${st({ width: '38px', height: '8px', borderRadius: C.radiusPill, background: x ? C.accent : C.borderDefault })}"></span>`).join('')}</div><p style="${st({ margin: '0', color: C.secondary })}">3 of 6 pages loaded</p></div>`
    : `<div role="alert" style="${st(box)}"><p style="${st({ margin: '0', fontSize: '18px', fontWeight: 800 })}">Could not load price history from Bitstamp</p>${button('Retry', { kind: 'primary', height: '34px' })}</div>`;
  return `<div style="${rootStyle()}">`
    + header({ price: '—', change: '—', dir: null, tf: '1D', scale: 'linear', fng: FNG, status: { kind: 'none', label: '—' } })
    + `<main style="${mainStyle}">${body}${sidebar({ on: DEFAULT_ON['1D'], states, paneLimit: false })}</main>`
    + footer() + '</div>';
}

// ---- specimen boards --------------------------------------------------------------------------
const specimen = (w, h, inner, extra = {}) => `<div style="${st({ ...ROOT_TEXT, width: `${w}px`, height: `${h}px`, boxSizing: 'border-box', padding: '30px 32px', background: C.app, overflow: 'hidden', ...extra })}">${inner}</div>`;
const caption = (text, extra = {}) => `<p style="${st({ margin: '0', fontSize: '13px', lineHeight: '18px', color: C.secondary, ...extra })}">${text}</p>`;
const heading = (text) => `<h2 style="${st({ margin: '0', fontSize: '15px', fontWeight: 800, color: C.primary })}">${text}</h2>`;
const h1 = (text, extra = {}) => `<h1 style="${st({ margin: '0', fontSize: '16px', fontWeight: 800, ...extra })}">${text}</h1>`;
const STALE_LABEL = `Stale — last updated ${LOCAL_TIME}`;
const listCard = (inner, extra = {}) => `<ul style="${st({ ...card(), margin: '0', padding: '6px 0', listStyle: 'none', width: C.sidebarW, ...extra })}">${inner}</ul>`;

function statusBoard() {
  const rows = [
    ['live', 'Live', 'The trade stream is connected.'],
    ['polling', 'Polling', 'The stream is down and the price comes from polling.'],
    ['reconnecting', 'Reconnecting', 'Neither has delivered yet after a drop.'],
    ['stale', STALE_LABEL, 'No price update for more than 60 seconds. The label carries the time of the last update in the browser’s local time zone.'],
  ].map(([k, label, text]) => `<div style="display:flex;flex-direction:column;align-items:flex-start;gap:6px">${statusPill(k, label)}${caption(text)}</div>`).join('')
    + `<div style="display:flex;flex-direction:column;align-items:flex-start;gap:6px">${caption('While the data is stale, the confluence panel shows this line in place of its Live line:')}<p style="${st({ margin: '0', fontSize: '12px', lineHeight: '16px', color: C.status.stale })}">${STALE_LABEL}</p></div>`;
  const sources = SOURCES_OK.map((s) => (s.name === 'MVRV Z-score' ? { ...s, ok: false, failure: 'Failed: HTTP 503', time: '01:02:44' } : s));
  return specimen(980, 540, `<div style="display:grid;grid-template-columns:minmax(0, 1fr) 400px;gap:56px;height:100%"><div style="display:flex;flex-direction:column;gap:20px">${h1('Data status')}${rows}</div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px">${heading('Opened: source list')}<div style="height:6px"></div>${statusPill('live', 'Live', { open: true })}${sourceList(sources)}${caption('Each source reads OK, or its failure and the time it happened. Retry requests every failed source again.', { width: '364px', marginTop: '8px' })}</div></div>`);
}

function feedDownBoard() {
  const states = statesFor('1W', { fngDown: true });
  const sources = SOURCES_OK.map((s) => (s.name.startsWith('Fear') ? { ...s, ok: false, failure: 'Failed: no response', time: '01:02:44' } : s));
  const g = GROUPS[1];
  const col = (title, inner, w) => `<div style="display:flex;flex-direction:column;gap:12px;flex:0 0 ${w}px;min-width:0">${heading(title)}${inner}</div>`;
  return specimen(1240, 540, `${h1('Optional feed down: Fear &amp; Greed', { marginBottom: '20px' })}<div style="display:flex;gap:32px;align-items:flex-start">`
    + col('Header', `<div style="display:flex;align-items:center;gap:16px">${fearGreedBadge({ unavailable: true })}</div><div style="display:flex;flex-direction:column;align-items:flex-start;gap:8px">${statusPill('live', 'Live', { open: true })}${sourceList(sources)}</div>${caption('The status still reads Live. The failed feed is listed and Retry requests it again.')}`, 372)
    + col('Indicator list', `<div style="${st({ ...card(), padding: '2px 0 8px' })}">${indicatorGroup(g, { on: DEFAULT_ON['1W'], states, hints: false })}</div>${caption('The row keeps its toggle, its hint and its info note; its state reads unavailable.')}`, 376)
    + col('Confluence panel', `${tally({ title: 'Cycle Valuation', cycleNote: true, groups: groupsOf(CYCLE, states) })}${caption('The unavailable indicator is left out of the counts.')}`, 360)
    + '</div>');
}

function focusBoard() {
  const seg = segmented({ label: 'Timeframe', component: 'features/chart/TimeframeSwitch', options: [{ text: '1D' }, { text: '1W', selected: true }, { text: '1M', focus: true }] });
  const row = listCard(indicatorRow(['rsi', 'RSI', 'pane'], { on: ['rsi'], states: { rsi: 'bearish' }, focusToggle: 'rsi', hints: false }));
  return specimen(760, 330, `<div style="display:flex;flex-direction:column;gap:22px">${h1('Keyboard focus')}`
    + `<div style="display:flex;align-items:center;gap:20px">${seg}${caption('Timeframe switch: focus on 1M while 1W is selected.')}</div>`
    + `<div style="display:flex;flex-direction:column;gap:8px">${row}${caption('Toggle: focus on the RSI switch.')}</div>`
    + caption(`Every control shows the same ring: ${TOKENS['stroke-focus']} solid --color-focus-ring (${C.ring}) with a ${TOKENS['focus-offset']} offset. It is ${contrast(C.ring, C.app).toFixed(1)}:1 against the page and ${contrast(C.ring, C.panel).toFixed(1)}:1 against a card. The info control’s focus state is on the hint frame.`, { maxWidth: '660px' })
    + '</div>');
}

// ---- contrast report --------------------------------------------------------------------------
const SURF = { app: C.app, chart: C.chart, panel: C.panel, raised: C.raised };
export const CONTRAST = [];
const check = (group, fgName, fg, bgName, bg, min) => { const r = contrast(fg, bg); CONTRAST.push({ group, fgName, fg, bgName, bg, ratio: r, min, pass: r >= min }); };
for (const [k, v] of [['--color-text-primary', C.primary], ['--color-text-secondary', C.secondary], ['--color-text-muted', C.muted]]) for (const [sn, sv] of Object.entries(SURF)) check('Text', k, v, `surface-${sn}`, sv, 4.5);
check('Text', '--color-text-primary', C.primary, 'surface-hover', C.hover, 4.5);
check('Text', '--color-text-secondary', C.secondary, 'surface-hover', C.hover, 4.5);
for (const [k, v] of [['--color-up', C.up], ['--color-down', C.down], ['--color-accent', C.accent]]) for (const sn of ['app', 'chart', 'panel', 'raised']) check('Direction and links', k, v, `surface-${sn}`, SURF[sn], 4.5);
for (const k of ['bullish', 'neutral', 'bearish', 'unavailable']) for (const sn of ['panel', 'raised']) check('State labels', `--color-state-${k}`, C.state[k], `surface-${sn}`, SURF[sn], 4.5);
for (const k of ['live', 'warning', 'stale']) for (const sn of ['app', 'panel', 'raised']) check('Status', `--color-status-${k}`, C.status[k], `surface-${sn}`, SURF[sn], 4.5);
for (const [k, v] of [['up', C.up], ['down', C.down], ['accent', C.accent]]) check('Text on a fill', '--color-text-on-fill', C.onFill, k, v, 4.5);
const IND_TOKENS = [['bmsb', 'bmsb'], ['sma200w', 'sma200w'], ['sma-cross', 'smaCross'], ['pi-cycle', 'piCycle'], ['two-year-ma', 'twoYearMa'], ['bollinger', 'bollinger'], ['golden-ratio', 'goldenRatio'], ['power-law', 'powerLaw'], ['halving', 'halving'], ['rsi', 'rsi'], ['macd', 'macd'], ['macd-signal', 'macdSignal'], ['mayer', 'mayer'], ['volume-avg', 'volumeAvg'], ['stoch-rsi', 'stochRsi'], ['mvrv', 'mvrv'], ['fear-greed', 'fearGreed'], ['atr', 'atr'], ['obv', 'obv']];
for (const [tk, key] of IND_TOKENS) check('Indicator legend text', `--color-ind-${tk}`, C.ind[key], 'surface-chart', C.chart, 4.5);
for (const sn of ['app', 'chart', 'panel', 'raised']) check('Control outlines (non-text)', '--color-border-control', C.borderControl, `surface-${sn}`, SURF[sn], 3);
for (const sn of ['app', 'panel']) check('Control outlines (non-text)', '--color-accent', C.accent, `surface-${sn}`, SURF[sn], 3);
for (const [sn, sv] of [...Object.entries(SURF), ['hover', C.hover]]) check('Focus ring (non-text)', '--color-focus-ring', C.ring, `surface-${sn}`, sv, 3);
const failed = CONTRAST.filter((c) => !c.pass);
if (failed.length) throw new Error('Contrast below target: ' + failed.map((c) => `${c.fgName} on ${c.bgName} ${c.ratio.toFixed(2)}`).join('; '));
const ratioOf = (fg, bg) => `${contrast(fg, bg).toFixed(1)}:1`;

// ---- design system board ----------------------------------------------------------------------
function designSystemBoard() {
  const section = (title, inner, extra = {}) => `<section style="${st({ ...card(), display: 'flex', flexDirection: 'column', gap: '14px', minWidth: '0', padding: '18px 20px 20px', ...extra })}"><h2 style="${st({ margin: '0', fontSize: '15px', fontWeight: 800 })}">${title}</h2>${inner}</section>`;
  const label = (name, sub) => `<div style="display:flex;flex-direction:column;min-width:0"><span style="font-size:12.5px;font-weight:600;color:${C.primary};white-space:nowrap">${name}</span><span style="font-size:12px;color:${C.muted};white-space:nowrap">${sub}</span></div>`;
  const chip = (token, note) => `<div style="display:flex;align-items:center;gap:10px"><span style="${st({ flex: 'none', width: '38px', height: '30px', borderRadius: C.radiusMd, background: TOKENS[token], border: `1px solid ${C.borderControl}` })}"></span>${label(`--${token}`, `${TOKENS[token]}${note ? ` · ${note}` : ''}`)}</div>`;
  const grid = (cols, inner, gap = '12px 20px') => `<div style="display:grid;grid-template-columns:repeat(${cols}, minmax(0, 1fr));gap:${gap}">${inner}</div>`;
  const textRow = (token, sample) => `<div style="display:flex;align-items:baseline;gap:12px"><span style="flex:0 0 160px;font-size:12.5px;color:${C.muted}">--${token}</span><span style="flex:none;color:${TOKENS[token]};font-size:14px;white-space:nowrap">${sample}</span><span style="font-size:12px;color:${C.muted}">${Object.entries(SURF).map(([n, v]) => `${n} ${ratioOf(TOKENS[token], v)}`).join(' · ')}</span></div>`;
  const stateRow = (token, sample, on = ['panel', 'raised']) => `<div style="display:flex;align-items:center;gap:12px"><span style="flex:0 0 182px;font-size:12.5px;color:${C.muted}">--${token}</span><span style="flex:0 0 160px;white-space:nowrap">${sample}</span><span style="font-size:12px;color:${C.muted}">${TOKENS[token]} · ${on.map((n) => `${n} ${ratioOf(TOKENS[token], SURF[n])}`).join(' · ')}</span></div>`;
  const lineRow = (tk, name, note) => `<div style="display:flex;align-items:center;gap:10px"><svg width="44" height="12" viewBox="0 0 44 12" aria-hidden="true" style="flex:none"><path d="M1 3.5H43" fill="none" stroke="${TOKENS[`color-ind-${tk}`]}" style="stroke-width:${C.lineW}px;stroke-linecap:round"></path><path d="M1 9.5H43" fill="none" stroke="${TOKENS[`color-ind-${tk}`]}" style="stroke-width:${C.lineW2}px;stroke-linecap:round;opacity:0.7"></path></svg>${label(name, `--color-ind-${tk} · ${TOKENS[`color-ind-${tk}`]} · ${ratioOf(TOKENS[`color-ind-${tk}`], C.chart)}${note ? ` · ${note}` : ''}`)}</div>`;
  const typeRow = (token, sample, weight = 500) => `<div style="display:flex;align-items:baseline;gap:14px"><span style="flex:0 0 156px;font-size:12.5px;color:${C.muted}">--${token} · ${TOKENS[token]}</span><span style="font-size:${TOKENS[token]};font-weight:${weight};line-height:1.2;white-space:nowrap">${sample}</span></div>`;
  const comp = (name, inner) => `<div style="display:flex;flex-direction:column;gap:10px;min-width:0"><span style="font-size:12.5px;font-weight:700;color:${C.muted}">${name}</span><div style="display:flex;flex-wrap:wrap;align-items:center;gap:14px">${inner}</div></div>`;
  const mini = (text) => `<span style="font-size:12px;color:${C.muted}">${text}</span>`;
  const pair = (inner, text) => `<span style="display:inline-flex;flex-direction:column;align-items:flex-start;gap:5px">${inner}${mini(text)}</span>`;
  const para = (text) => `<p style="${st({ margin: '0', fontSize: '13px', lineHeight: '18px', color: C.secondary, maxWidth: '1000px' })}">${text}</p>`;

  const colours = section('Colour: surfaces and borders', grid(3, ['color-surface-app', 'color-surface-chart', 'color-surface-panel', 'color-surface-raised', 'color-surface-hover', 'color-border-subtle', 'color-border-default', 'color-border-control'].map((tk) => chip(tk, tk === 'color-border-control' ? `${ratioOf(C.borderControl, C.panel)} on panel` : '')).join(''))
    + para('Plum-navy surfaces with no pure black. A card is one step lighter than the page; a tooltip or popover is one step lighter again.'));
  const text = section('Colour: text (contrast on each surface)', ['color-text-primary', 'color-text-secondary', 'color-text-muted', 'color-accent'].map((tk) => textRow(tk, tk === 'color-accent' ? 'Link, toggle on' : 'BTC/USD 61,240.00')).join('')
    + `<div style="display:flex;align-items:center;gap:12px"><span style="flex:0 0 172px;font-size:12.5px;color:${C.muted}">--color-text-on-fill</span><span style="${st({ padding: '0 8px', borderRadius: C.radiusSm, background: C.up, color: C.onFill, fontSize: '12px', lineHeight: '18px', fontWeight: 800 })}">61,240.00</span><span style="${st({ padding: '0 8px', borderRadius: C.radiusSm, background: C.down, color: C.onFill, fontSize: '12px', lineHeight: '18px', fontWeight: 800 })}">61,240.00</span><span style="${st({ padding: '0 10px', borderRadius: C.radiusPill, background: C.accent, color: C.onFill, fontSize: '12px', lineHeight: '18px', fontWeight: 800 })}">1W</span><span style="font-size:12px;color:${C.muted}">on up ${ratioOf(C.onFill, C.up)} · on down ${ratioOf(C.onFill, C.down)} · on accent ${ratioOf(C.onFill, C.accent)}</span></div>`
    + para('Off-white text, never pure white. Accent as a selected fill is ' + ratioOf(C.accent, C.panel) + ' against a card.'));
  const states = section('Colour: direction, states and status', [
    stateRow('color-up', `<span style="color:${C.up};font-weight:700">+1,105.00 (+1.77%)</span>`, ['app', 'chart']),
    stateRow('color-down', `<span style="color:${C.down};font-weight:700">−1,105.00 (−1.77%)</span>`, ['app', 'chart']),
    stateRow('color-state-bullish', stateChip('bullish')), stateRow('color-state-neutral', stateChip('neutral')), stateRow('color-state-bearish', stateChip('bearish')), stateRow('color-state-unavailable', stateChip('unavailable')),
    stateRow('color-status-live', `<span style="color:${C.status.live};font-weight:700">Live</span>`, ['app', 'raised']), stateRow('color-status-warning', `<span style="color:${C.status.warning};font-weight:700">Polling, Reconnecting</span>`, ['app', 'raised']), stateRow('color-status-stale', `<span style="color:${C.status.stale};font-weight:700">Stale</span>`, ['app', 'raised']),
  ].join(''));
  const lines = section('Colour: indicator lines (contrast on the chart surface)', grid(3, [
    lineRow('bmsb', 'Bull Market Support Band', 'filled band'), lineRow('sma200w', '200-week SMA'), lineRow('sma-cross', '50/200-day SMA cross', '200-day soft'),
    lineRow('pi-cycle', 'Pi Cycle Top', '2 × 350-day soft'), lineRow('two-year-ma', '2-Year MA Multiplier', '× 5 soft'), lineRow('bollinger', 'Bollinger Bands', 'filled band'),
    lineRow('golden-ratio', 'Golden Ratio Multiplier'), lineRow('power-law', 'Power-law trend'), lineRow('halving', 'Halving markers', 'vertical, dotted'),
    lineRow('rsi', 'RSI'), lineRow('macd', 'MACD line'), lineRow('macd-signal', 'MACD signal', 'soft'),
    lineRow('mayer', 'Mayer Multiple'), lineRow('volume-avg', 'Volume average'), lineRow('stoch-rsi', 'Stochastic RSI', '%D soft'),
    lineRow('mvrv', 'MVRV Z-score'), lineRow('fear-greed', 'Fear &amp; Greed Index'), lineRow('atr', 'ATR'), lineRow('obv', 'OBV'),
  ].join(''), '14px 20px') + para(`Pastel lines, one colour per overlay. The first line of an indicator is ${TOKENS['stroke-line']} wide; the second line of a pair is ${TOKENS['stroke-line-second']} at 70 % opacity instead of dashed, which keeps the chart calm. Each timeframe’s default set was measured against the others and against both candle colours for colour-vision separation; the figures are in the README. Lower panes reuse these colours, because a pane only ever holds its own indicator.`));
  const type = section('Typography: Nunito, tabular figures', para(`--font-sans: ${TOKENS['font-sans'].replace(/"/g, '')}. Nunito is under the SIL Open Font License 1.1 and is bundled with the app. Its figures are tabular by default, at every weight, so prices do not shift as they update.`)
    + typeRow('font-size-xl', '4 Bearish', 800) + typeRow('font-size-lg', '61,240.00', 800) + typeRow('font-size-md', 'BTC/USD · Indicators', 800) + typeRow('font-size-sm', 'Reset to defaults · 1D 1W 1M', 600) + typeRow('font-size-xs', 'Bull Market Support Band · bearish', 600) + typeRow('font-size-2xs', 'Week of 7 Dec 2026  O 59,800.00  H 62,810.00'));
  const space = section('Spacing, radii, elevation and sizes', `<div style="display:flex;align-items:flex-end;gap:16px">${['space-half', 'space-1', 'space-2', 'space-3', 'space-4', 'space-5', 'space-6'].map((tk) => `<div style="display:flex;flex-direction:column;align-items:flex-start;gap:6px"><span style="${st({ width: TOKENS[tk], height: TOKENS[tk], borderRadius: '2px', background: C.accent })}"></span>${mini(`--${tk}<br>${TOKENS[tk]}`)}</div>`).join('')}</div>`
    + `<div style="display:flex;align-items:flex-end;gap:20px">${['radius-sm', 'radius-md', 'radius-lg', 'radius-pill'].map((tk) => `<div style="display:flex;flex-direction:column;align-items:flex-start;gap:6px"><span style="${st({ width: '64px', height: '34px', boxSizing: 'border-box', border: `1px solid ${C.borderControl}`, background: C.raised, borderRadius: TOKENS[tk] })}"></span>${mini(`--${tk}<br>${TOKENS[tk]}`)}</div>`).join('')}`
    + `<div style="display:flex;flex-direction:column;align-items:flex-start;gap:6px;margin-left:16px"><span style="${st({ width: '96px', height: '34px', background: C.hover, borderRadius: C.radiusLg, boxShadow: C.shadowCard })}"></span>${mini('--shadow-card<br>cards')}</div><div style="display:flex;flex-direction:column;align-items:flex-start;gap:6px"><span style="${st({ width: '96px', height: '34px', background: C.raised, border: `1px solid ${C.borderDefault}`, borderRadius: C.radiusLg, boxShadow: C.shadow })}"></span>${mini('--shadow-popover<br>tooltips, popovers')}</div></div>`
    + para(`Cards sit ${TOKENS['space-card-gap']} apart with ${TOKENS['space-card-pad']} of padding. Header ${TOKENS['size-header']} · indicator list ${TOKENS['size-sidebar']} · price axis ${TOKENS['size-price-axis']} · time axis ${TOKENS['size-time-axis']} · list row ${TOKENS['size-row']} · smallest pointer target ${TOKENS['size-control']} · hairline ${TOKENS['stroke-hair']}`));

  const markerChip = (text, color) => `<span style="${st({ fontSize: '12px', lineHeight: '18px', fontWeight: 600, color: C.primary, background: C.raised, border: `1px solid ${color}`, borderRadius: C.radiusPill, padding: '0 8px' })}">${text}</span>`;
  const hintDemo = (focus) => `<div style="display:flex;align-items:flex-start;gap:8px">${hintBubble('rsi')}${infoButton('RSI', focus ? { focus: true } : { hover: true })}</div>`;
  const components = section('Components', grid(2, [
    comp('Segmented control: timeframe and price scale', pair(segmented({ label: 'Timeframe', component: 'shared/components/SegmentedControl', options: [{ text: '1D' }, { text: '1W', selected: true }, { text: '1M' }] }), '1W selected') + pair(segmented({ label: 'Price scale', component: 'shared/components/SegmentedControl', options: [{ text: 'Linear' }, { text: 'Log', selected: true }] }), 'Log selected') + pair(segmented({ label: 'Timeframe', component: 'shared/components/SegmentedControl', options: [{ text: '1D' }, { text: '1W', selected: true }, { text: '1M', focus: true }] }), 'focus on 1M')),
    comp('Toggle and info control', pair(toggle({ on: false, label: 'Example, off' }), 'off') + pair(toggle({ on: true, label: 'Example, on' }), 'on') + pair(toggle({ on: false, label: 'Example, disabled', disabled: true }), 'disabled') + pair(toggle({ on: true, label: 'Example, focus', focus: true }), 'focus') + pair(infoButton('example'), 'info') + pair(infoButton('example', { hover: true }), 'info, hover') + pair(infoButton('example', { open: true }), 'info, note open')),
    comp('State chip: glyph, word and colour together', stateChip('bullish', { width: 'auto' }) + stateChip('neutral', { width: 'auto' }) + stateChip('bearish', { width: 'auto' }) + stateChip('unavailable', { width: 'auto' }) + stateChip('bullish', { width: 'auto', flag: 'overbought' }) + stateChip('bearish', { width: 'auto', flag: 'oversold' })),
    comp('Button', button('Retry', { kind: 'primary' }) + button('Retry') + button('Reset to defaults', { kind: 'ghost', icon: resetIcon() }) + button('Reset view', { icon: resetIcon() }) + button('Retry', { disabled: true }) + button('Retry', { focus: true })),
    comp('Badge: Fear &amp; Greed, with its credit', fearGreedBadge(FNG) + fearGreedBadge({ unavailable: true })),
    comp('Status pill', statusPill('live', 'Live') + statusPill('polling', 'Polling') + statusPill('reconnecting', 'Reconnecting') + statusPill('stale', STALE_LABEL)),
    comp('Tally bar: proportional, round ends', `<div style="display:grid;grid-template-columns:repeat(3, minmax(0, 1fr));gap:16px;width:100%">${[[{ bullish: 2, neutral: 1, bearish: 2 }, '2 bullish · 1 neutral · 2 bearish'], [{ bullish: 3, neutral: 1, bearish: 0 }, '3 · 1 · 0, 4 of 5 available'], [{ bullish: 0, neutral: 0, bearish: 0 }, 'nothing available']].map(([c, tx]) => `<div style="display:flex;flex-direction:column;gap:6px">${tallyBar(c)}${mini(tx)}</div>`).join('')}</div>`),
    comp('Chart annotations', markerChip('Golden cross', C.ind.smaCross) + markerChip('Death cross', C.ind.smaCross) + markerChip('Pi Cycle cross', C.ind.piCycle) + `<span style="${st({ fontSize: '12px', lineHeight: '18px', fontWeight: 600, color: C.secondary, background: C.raised, padding: '0 8px', borderRadius: C.radiusPill })}">Halving 2024</span>` + `<span style="${st({ fontSize: '12px', lineHeight: '18px', fontWeight: 800, color: C.onFill, background: C.up, padding: '0 6px', borderRadius: C.radiusSm })}">61,240.00</span>` + mini('last price') + `<span style="${st({ fontSize: '12px', lineHeight: '18px', fontWeight: 800, color: C.primary, background: C.hover, padding: '0 6px', borderRadius: C.radiusSm })}">97,500.00</span>` + mini('crosshair')),
  ].join(''), '26px 40px'));
  const hints = section('Hint tooltip and full note: hover or focus, then click', `<div style="display:grid;grid-template-columns:repeat(3, minmax(0, 1fr));gap:36px;align-items:start">`
    + comp('Hint on pointer hover', hintDemo(false) + para('Two labelled lines and “Click for details”. It opens beside the list, level with its row, so the state label, the toggle and the other info icons stay visible.'))
    + comp('Hint on keyboard focus', hintDemo(true) + para('The same hint, with the focus ring on the info control. It closes when focus moves away or Escape is pressed. Enter or Space opens the full note.'))
    + comp('Full note on click', infoPopover(PI_CYCLE_NOTE))
    + '</div>');
  const more = section('Source list and indicator rows', `<div style="display:flex;gap:40px;align-items:flex-start">${comp('Source list', sourceList(SOURCES_OK.map((s) => (s.name === 'Block height' ? { ...s, ok: false, failure: 'Failed: no response', time: '01:02:44' } : s))))}${comp('Indicator rows: on, off, blocked by the pane limit, optional', listCard(indicatorRow(['bmsb', 'Bull Market Support Band'], { on: ['bmsb'], states: { bmsb: 'bearish' }, hints: false }) + indicatorRow(['mayer', 'Mayer Multiple', 'pane'], { on: [], states: { mayer: 'bullish' }, hints: false }) + indicatorRow(['mvrv', 'MVRV Z-score', 'pane'], { on: [], states: { mvrv: 'neutral' }, paneLimit: true, hints: false }) + indicatorRow(['atr', 'ATR', 'pane'], { on: [], states: null, hints: false }), { background: C.chart }))}</div>`);

  return `<div style="${st({ ...ROOT_TEXT, width: '1440px', boxSizing: 'border-box', padding: '36px 40px 40px', display: 'flex', flexDirection: 'column', gap: '16px', background: C.app })}">`
    + `<div style="margin-bottom:6px"><h1 style="${st({ margin: '0', fontSize: '22px', fontWeight: 800 })}">BTC Pro design system</h1><p style="${st({ margin: '4px 0 0', fontSize: '14px', color: C.secondary })}">Soft dark, rounded and calm. Tokens live in project/tokens.css as CSS custom properties. Dark theme only. Ratios are WCAG 2.x contrast ratios measured from the token values.</p></div>`
    + `<div style="display:grid;grid-template-columns:minmax(0, 1fr) minmax(0, 1fr);gap:16px">${colours}${text}${states}${type}</div>`
    + lines + space + components + hints + more + '</div>';
}

// ---- frames -----------------------------------------------------------------------------------
const W = TF['1W'];
const weekOf = (iso) => W.bars.findIndex((b) => b.t === Date.parse(iso + 'T00:00:00Z'));
const mainOpts = { tf: '1W', scale: 'log', hover: weekOf('2025-10-06'), hoverPrice: 97500 };
const notePos = { position: 'absolute', right: `calc(${C.sidebarW} + ${PAD_X + COL_GAP}px)`, top: '214px', zIndex: 20 };
const FRAMES = [
  { file: 'Main.dc.html', title: '1W default view', w: 1440, h: 900, page: true, live: true, body: screen(mainOpts), ids: 'CHART-1..7, CHART-9, IND-1, IND-3, IND-4, IND-6, IND-7, IND-10, IND-12..14, CONF-1..5, DATA-8' },
  { file: 'Daily.dc.html', title: '1D default view', w: 1440, h: 900, page: true, body: screen({ tf: '1D', scale: 'linear' }), ids: 'CHART-1..7, CHART-9, IND-1, IND-4..9, IND-13, CONF-1..5' },
  { file: 'Monthly.dc.html', title: '1M default view', w: 1440, h: 900, page: true, body: screen({ tf: '1M', scale: 'log' }), ids: 'CHART-1..7, CHART-9, IND-1, IND-4, IND-6, IND-7, IND-11..13, CONF-1..5' },
  { file: 'Weekly-1280.dc.html', title: '1W at 1280 x 800, the smallest supported viewport', w: 1280, h: 800, page: true, live: true, body: screen(mainOpts), ids: 'CHART-1 (edge), CHART-9, §7.7' },
  { file: 'FourPanes.dc.html', title: 'Four lower panes, other pane toggles disabled', w: 1440, h: 900, page: true, body: screen({ tf: '1W', scale: 'log', on: [...DEFAULT_ON['1W'], 'volume'] }), ids: 'CHART-6, IND-1 (edge), IND-9' },
  { file: 'Hint.dc.html', title: 'Hover or keyboard focus on the info control: hint (RSI)', w: 1440, h: 900, page: true, live: true, body: screen({ tf: '1W', scale: 'log', hintOpen: 'rsi' }), ids: 'CONF-6 as changed by CR 2026-12-08' },
  { file: 'InfoNote.dc.html', title: 'Click on the info control: full note (Pi Cycle Top; chart panned to 2019-2022)', w: 1440, h: 900, page: true, body: screen({ tf: '1W', scale: 'log', to: weekOf('2022-12-26') + 1, infoOpen: 'piCycle', float: infoPopover({ ...PI_CYCLE_NOTE, style: notePos }) }), ids: 'CONF-6, IND-10, IND-13, CHART-4' },
  { file: 'Loading.dc.html', title: 'First visit: loading price history', w: 1280, h: 800, page: true, body: emptyScreen('loading'), ids: 'CHART-8, CHART-7 (edge), CHART-9 (edge)' },
  { file: 'Error.dc.html', title: 'Error with no cache', w: 1280, h: 800, page: true, body: emptyScreen('error'), ids: 'CHART-8, CHART-9 (edge), DATA-8 (edge)' },
  { file: 'Status.dc.html', title: 'Data status and source list', w: 980, h: 540, body: statusBoard(), ids: 'DATA-8, CONF-5' },
  { file: 'FeedDown.dc.html', title: 'Optional feed down: Fear & Greed', w: 1240, h: 540, body: feedDownBoard(), ids: 'IND-14 (edge), IND-1 (edge), CONF-1, CONF-3 (edge), CHART-8, DATA-5, DATA-8' },
  { file: 'Focus.dc.html', title: 'Keyboard focus', w: 760, h: 330, body: focusBoard(), ids: 'CHART-2, IND-1, §7.5' },
  { file: 'DesignSystem.dc.html', title: 'Design system: tokens and components', w: 1440, h: 2960, body: designSystemBoard(), ids: '§7.5, §8.3, §9, CR 2026-12-08' },
];

// ---- write ------------------------------------------------------------------------------------
const VOID = new Set(['meta', 'br', 'img', 'input', 'link', 'hr']);
function assertBalanced(name, html) {
  const stack = [];
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?(\/?)>/g)) {
    const tag = m[2].toLowerCase();
    if (VOID.has(tag)) continue;
    if (m[3]) throw new Error(`${name}: self-closed <${tag}>`);
    if (!m[1]) stack.push(tag);
    else if (stack.pop() !== tag) throw new Error(`${name}: unbalanced </${tag}>`);
  }
  if (stack.length) throw new Error(`${name}: unclosed <${stack.pop()}>`);
  if (html.includes('{{')) throw new Error(`${name}: stray template hole`);
}
const render = (f) => {
  const html = artboard({ title: f.title.replace(/&/g, '&amp;'), w: f.w, h: f.h, body: f.body });
  assertBalanced(f.file, html.replace(/<script[^>]*>[\s\S]*?<\/script>/g, '').replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<!doctype html>/i, ''));
  return html;
};
for (const f of FRAMES) fs.writeFileSync(path.join(OUT, f.file), render(f));

const POS = {
  'Main.dc.html': [0, 0], 'Daily.dc.html': [1520, 0], 'Monthly.dc.html': [3040, 0],
  'Weekly-1280.dc.html': [0, 1240], 'FourPanes.dc.html': [1360, 1240], 'Hint.dc.html': [2880, 1240], 'InfoNote.dc.html': [4400, 1240],
  'Loading.dc.html': [0, 2480], 'Error.dc.html': [1360, 2480], 'Status.dc.html': [2720, 2480], 'FeedDown.dc.html': [3780, 2480], 'Focus.dc.html': [5100, 2480],
  'DesignSystem.dc.html': [0, 3620],
};
const canvas = {
  v: 3, createdOnFiles: { v: 1, at: '2026-12-08T06:00:00Z' }, title: 'BTC Pro — chart screen mockup', launch: { view: 'canvas' }, pages: [],
  boards: Object.fromEntries(FRAMES.map((f) => [f.file, { x: POS[f.file][0], y: POS[f.file][1], w: f.w, h: f.h, title: `${f.title}${f.page ? ' (sample data)' : ''}`, ...(f.page ? { expand: 'fill' } : {}), ...(f.live ? { is_interactive: true } : {}) }])),
  order: FRAMES.map((f) => f.file),
  notes: {
    'row-default': { x: 0, y: -300, text: 'Default views: 1W, 1D, 1M', kind: 'title1', maxW: 4480 },
    'row-layout': { x: 0, y: 940, text: 'Smallest viewport, four panes, hover hint, full note', kind: 'title1', maxW: 5840 },
    'row-states': { x: 0, y: 2180, text: 'Loading, error, data status, feed down, focus', kind: 'title1', maxW: 5860 },
    'row-system': { x: 0, y: 3320, text: 'Design system', kind: 'title1', maxW: 1440 },
    'sample-data': { x: -420, y: 0, w: 340, text: 'Every price, volume and reading in these frames is generated sample data, not market data. The indicator values, states and tallies are calculated from that sample with the rules in the functionality docs, so each frame agrees with itself.' },
    'hint-how': { x: -420, y: 1240, w: 340, text: 'Hover hints work in Play on the frames marked interactive: point at an info icon in the indicator list, or Tab to it. The other controls are drawn, not wired.' },
  },
  designSystems: [],
};
fs.writeFileSync(path.join(OUT, 'canvas.json'), JSON.stringify(canvas, null, 2) + '\n');

// Local viewer (not part of the published canvas).
const viewer = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>BTC Pro mockup: local viewer</title>
<style>
body{margin:0;padding:32px 40px 80px;background:#14131e;color:${C.primary};font:14px/1.4 ${C.font}}
h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:36px 0 4px}p{margin:0 0 10px;color:${C.secondary};max-width:1000px}
a{color:${C.accent}}iframe{display:block;border:0;border-radius:12px;background:${C.app}}
</style>
</head>
<body>
<h1>BTC Pro: chart screen mockup</h1>
<p>Local copy of the Claude Design canvas (soft dark, revision 2). Every price and reading is generated sample data. Each frame is a file in project/ and opens on its own; the full screens are fluid, so resize the window to check 1280 x 800. The frames ask Google Fonts for Nunito; without a network connection they fall back to the system font and still open. Hover an info icon in an indicator list, or Tab to it, to see its hint.</p>
${FRAMES.map((f) => `<h2>${f.title.replace(/&/g, '&amp;')}</h2><p><a href="project/${f.file}">project/${f.file}</a> · ${f.w} x ${f.h} · covers ${f.ids}</p><iframe src="project/${f.file}" title="${f.title.replace(/&/g, '&amp;')}" width="${f.w}" height="${f.h}" loading="lazy"></iframe>`).join('\n')}
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'index.html'), viewer);

// Check-only variants: the hint forced open on other rows, to see where it lands.
const verifyDir = (process.argv.find((a) => a.startsWith('--verify-dir=')) || '').split('=')[1];
if (verifyDir) {
  for (const [name, o] of [['hint-powerLaw', { hintOpen: 'powerLaw' }], ['hint-bollinger', { hintOpen: 'bollinger' }], ['hint-mvrv', { hintOpen: 'mvrv' }], ['hint-fearGreed-focus', { hintOpen: 'fearGreed', hintFocus: true }], ['hint-fourpanes-obv', { hintOpen: 'obv', on: [...DEFAULT_ON['1W'], 'volume'] }]]) {
    fs.writeFileSync(path.join(verifyDir, `${name}.dc.html`), render({ file: name, title: name, w: 1280, h: 800, body: screen({ tf: '1W', scale: 'log', ...o }) }));
  }
}

if (process.argv.includes('--report')) {
  console.log('| Group | Foreground | Background | Ratio | Target |\n| ----- | ---------- | ---------- | ----- | ------ |');
  for (const c of CONTRAST) console.log(`| ${c.group} | \`${c.fgName}\` ${c.fg} | ${c.bgName} ${c.bg} | ${c.ratio.toFixed(2)}:1 | ${c.min}:1 |`);
  console.log('\n| Frame | File | Size | Covers |\n| ----- | ---- | ---- | ------ |');
  for (const f of FRAMES) console.log(`| ${f.title} | \`project/${f.file}\` | ${f.w} x ${f.h} | ${f.ids} |`);
}
console.log('wrote', FRAMES.length, 'artboards:', FRAMES.map((f) => `${f.file} ${(fs.statSync(path.join(OUT, f.file)).size / 1024).toFixed(0)}KB`).join(', '));
