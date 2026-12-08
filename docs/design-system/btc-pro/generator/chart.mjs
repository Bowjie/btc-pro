// Static chart markup for the mockup: panes drawn as stretched SVG (shapes only) with HTML
// labels placed by percentage, so the same markup holds at 1440 x 900 and 1280 x 800.
// Soft look (revision 2): the price pane and the lower panes are two rounded cards, the grid is
// horizontal only, second lines are thin and soft instead of dashed, bars have round corners.
import { C, st, esc, num, signed, dateLabel, BTN, resetIcon } from './ui.mjs';

const f = (n) => String(Math.round(n * 10) / 10);
const clampY = (y) => Math.max(-400, Math.min(1400, y));
const ROUND = 'stroke-linejoin:round;stroke-linecap:round';

function path(d, o = {}) {
  if (!d) return '';
  const style = ['vector-effect:non-scaling-stroke', `stroke-width:${o.w ?? C.lineW}px`, ROUND];
  if (o.dash) style.push(`stroke-dasharray:${o.dash}`);
  if (o.opacity != null) style.push(`opacity:${o.opacity}`);
  return `<path d="${d}" fill="none" stroke="${o.stroke}" style="${style.join(';')}"></path>`;
}
const area = (d, fill, opacity) => (d ? `<path d="${d}" fill="${fill}" stroke="none" style="opacity:${opacity}"></path>` : '');
const DOTS = '0.1 5'; // round dots, with round line caps

function linePath(vals, X, Y, step = false) {
  let d = '', open = false, lastY = null, lastX = null;
  vals.forEach((v, i) => {
    if (v == null || !Number.isFinite(v)) { open = false; return; }
    const x = f(X(i)), y = f(clampY(Y(v)));
    if (!open) { d += `M${x} ${y}`; open = true; }
    else if (step) { if (y !== lastY) d += `H${x}V${y}`; }
    else d += `L${x} ${y}`;
    lastY = y; lastX = x;
  });
  if (step && lastX != null) d += `H${lastX}`;
  return d;
}
function bandPath(a, b, X, Y) {
  const pts = [];
  a.forEach((v, i) => { if (v != null && b[i] != null) pts.push(i); });
  if (pts.length < 2) return '';
  const fwd = pts.map((i, k) => `${k ? 'L' : 'M'}${f(X(i))} ${f(clampY(Y(a[i])))}`).join('');
  const back = pts.slice().reverse().map((i) => `L${f(X(i))} ${f(clampY(Y(b[i])))}`).join('');
  return fwd + back + 'Z';
}
// A bar with round corners. rx and ry are in the stretched SVG's own units, so ry is larger.
function bar(x1, y1, x2, y2, rx, ry) {
  const r = Math.min(rx, (x2 - x1) / 2), q = Math.min(ry, (y2 - y1) / 2);
  if (rx <= 0 || r < 0.4) return `M${f(x1)} ${f(y1)}H${f(x2)}V${f(y2)}H${f(x1)}Z`;
  const a = `A${f(r)} ${f(q)} 0 0 1 `;
  return `M${f(x1 + r)} ${f(y1)}H${f(x2 - r)}${a}${f(x2)} ${f(y1 + q)}V${f(y2 - q)}${a}${f(x2 - r)} ${f(y2)}H${f(x1 + r)}${a}${f(x1)} ${f(y2 - q)}V${f(y1 + q)}${a}${f(x1 + r)} ${f(y1)}Z`;
}
function barsPath(vals, X, Y, base, half, test, rx, ry) {
  let d = '';
  vals.forEach((v, i) => {
    if (v == null || !test(v, i)) return;
    const y = Y(v);
    d += bar(X(i) - half, Math.min(y, base), X(i) + half, Math.max(y, base), rx, ry);
  });
  return d;
}
const svg = (inner) => `<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" style="position:absolute;left:0;top:0;width:100%;height:100%;display:block">${inner}</svg>`;

function niceStep(raw) {
  const p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  return (m < 1.5 ? 1 : m < 3 ? 2 : m < 4 ? 2.5 : m < 7.5 ? 5 : 10) * p;
}
function linTicks(a, b, target) {
  const step = niceStep((b - a) / target), out = [];
  for (let v = Math.ceil(a / step) * step; v < b; v += step) out.push(v);
  return out;
}
function logTicks(a, b) {
  const decades = Math.log10(b / a);
  const mult = decades > 3 ? [1] : decades > 1.5 ? [1, 2, 5] : [1, 2, 3, 5, 7];
  const out = [];
  for (let k = Math.floor(Math.log10(a)); k <= Math.ceil(Math.log10(b)); k++) for (const m of mult) { const v = m * 10 ** k; if (v > a && v < b) out.push(v); }
  return out;
}

const AXIS_FONT = { fontSize: '12px', lineHeight: '12px', color: C.muted, whiteSpace: 'nowrap' };
const axisLabel = (y, text, shift = '-50%') => `<span style="${st({ position: 'absolute', right: '9px', top: `${f(y / 10)}%`, transform: `translateY(${shift})`, ...AXIS_FONT })}">${text}</span>`;
const axisChip = (y, text, bg, fg) => `<span style="${st({ position: 'absolute', left: '3px', right: '3px', top: `${f(y / 10)}%`, transform: 'translateY(-50%)', fontSize: '12px', lineHeight: '18px', fontWeight: 800, color: fg, background: bg, textAlign: 'right', padding: '0 6px', borderRadius: C.radiusSm, whiteSpace: 'nowrap' })}">${text}</span>`;

const LEGEND_BG = `${C.chart}d9`;
const LEGEND_ROW = { display: 'flex', gap: '10px', whiteSpace: 'nowrap', background: LEGEND_BG, padding: '0 6px', borderRadius: C.radiusSm };
const legendRow = (color, name, parts) => `<div style="${st({ ...LEGEND_ROW, color })}"><span style="font-weight:800">${esc(name)}</span>${parts.map((p) => `<span>${p}</span>`).join('')}</div>`;
const val = (v, d = 2) => (v == null || !Number.isFinite(v) ? '—' : num(v, d));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function timeTicks(tf, bars) {
  const out = [];
  bars.forEach((b, i) => {
    if (i === 0) return;
    const d = new Date(b.t), p = new Date(bars[i - 1].t);
    const mon = d.getUTCMonth(), yr = d.getUTCFullYear();
    if (mon === p.getUTCMonth() && yr === p.getUTCFullYear()) return;
    if (tf === '1D') out.push({ i, label: mon === 0 ? String(yr) : MON[mon], major: mon === 0 });
    else if (tf === '1W' && mon % 3 === 0) out.push({ i, label: mon === 0 ? String(yr) : MON[mon], major: mon === 0 });
    else if (tf === '1M' && mon === 0) out.push({ i, label: String(yr), major: true });
  });
  return out;
}

export const OVERLAY_NAMES = { bmsb: 'Bull Market Support Band', sma200w: '200-week SMA', smaCross: '50/200-day SMA cross', piCycle: 'Pi Cycle Top', twoYearMa: '2-Year MA Multiplier', bollinger: 'Bollinger Bands' };
const CARD = { background: C.chart, borderRadius: C.radiusLg, boxShadow: C.shadowCard, overflow: 'hidden' };

/**
 * cfg: { data (timeframe data), from, to, rightPad, scale: 'log'|'linear', overlays: [ids], panes: [ids],
 *        hover: absolute bar index or null, hoverPrice }
 */
export function chart(cfg) {
  const d = cfg.data, s = d.s, tf = d.tf;
  const { from, to } = cfg, n = to - from;
  const bars = d.bars.slice(from, to);
  const unit = 1000 / (n + cfg.rightPad);
  const X = (i) => (i + 0.5) * unit;
  const win = (a) => a.slice(from, to);
  const latest = d.bars.length - 1;
  const at = cfg.hover ?? latest;
  const hov = cfg.hover != null ? cfg.hover - from : null;
  const half = (unit * 0.68) / 2;
  const rx = half * 2 >= 3 ? 1.3 : 0; // round corners only where a bar is wide enough to show them
  const cross = hov != null ? path(`M${f(X(hov))} 0V1000`, { stroke: C.muted, w: 1, opacity: 0.55 }) : '';
  const ticksT = timeTicks(tf, bars);
  const has = (id) => cfg.overlays.includes(id);
  const stepped = tf === '1D';
  const paneCount = cfg.panes.length;

  // ---- price pane ---------------------------------------------------------------------------
  const lo = Math.min(...bars.map((b) => b.l)), hi = Math.max(...bars.map((b) => b.h));
  let Y, ticks;
  if (cfg.scale === 'log') {
    const pad = (Math.log(hi) - Math.log(lo)) * 0.08, A = Math.log(lo) - pad, B = Math.log(hi) + pad;
    Y = (v) => (v > 0 ? (1000 * (B - Math.log(v))) / (B - A) : 1400);
    ticks = logTicks(Math.exp(A), Math.exp(B));
  } else {
    const pad = (hi - lo) * 0.08, A = lo - pad, B = hi + pad;
    Y = (v) => (1000 * (B - v)) / (B - A);
    ticks = linTicks(A, B, 5);
  }
  ticks = ticks.filter((v) => Y(v) > 30 && Y(v) < 970);
  const grid = ticks.map((v) => path(`M0 ${f(Y(v))}H1000`, { stroke: C.borderSubtle, w: 1 })).join('');
  const legend = [];

  const line = (vals, color, o = {}) => path(linePath(win(vals), X, Y, o.step), { stroke: color, w: o.w, opacity: o.opacity });
  const second = { w: C.lineW2, opacity: 0.7 };
  let fills = '', lines = '';
  if (has('bollinger')) {
    fills += area(bandPath(win(s.bbUp), win(s.bbLo), X, Y), C.ind.bollinger, 0.1);
    lines += line(s.bbUp, C.ind.bollinger, { w: 1 }) + line(s.bbMid, C.ind.bollinger, { w: 1, opacity: 0.55 }) + line(s.bbLo, C.ind.bollinger, { w: 1 });
  }
  if (has('bmsb')) {
    fills += area(bandPath(win(s.bmsbSma), win(s.bmsbEma), X, Y), C.ind.bmsb, 0.3);
    lines += line(s.bmsbSma, C.ind.bmsb, { step: stepped, w: C.lineW2 }) + line(s.bmsbEma, C.ind.bmsb, { step: stepped, ...second });
  }
  if (has('sma200w')) lines += line(s.sma200w, C.ind.sma200w, { step: stepped, w: 1.75 });
  if (has('smaCross')) lines += line(s.sma50, C.ind.smaCross) + line(s.sma200, C.ind.smaCross, second);
  if (has('piCycle')) lines += line(s.pi111, C.ind.piCycle) + line(s.pi350x2, C.ind.piCycle, second);
  if (has('twoYearMa')) lines += line(s.ma730, C.ind.twoYearMa) + line(s.ma730x5, C.ind.twoYearMa, second);

  // Legend rows follow the indicator list order (IND-1).
  if (has('bmsb')) legend.push(legendRow(C.ind.bmsb, OVERLAY_NAMES.bmsb, [`20w SMA ${val(s.bmsbSma[at])}`, `21w EMA ${val(s.bmsbEma[at])}`]));
  if (has('sma200w')) legend.push(legendRow(C.ind.sma200w, OVERLAY_NAMES.sma200w, [val(s.sma200w[at])]));
  if (has('smaCross')) legend.push(legendRow(C.ind.smaCross, OVERLAY_NAMES.smaCross, [`50d ${val(s.sma50[at])}`, `200d ${val(s.sma200[at])}`]));
  if (has('piCycle')) legend.push(legendRow(C.ind.piCycle, OVERLAY_NAMES.piCycle, [`111d ${val(s.pi111[at])}`, `2 × 350d ${val(s.pi350x2[at])}`, s.piRatio[at] == null ? '—' : `${num(s.piRatio[at] * 100)}%`]));
  if (has('twoYearMa')) legend.push(legendRow(C.ind.twoYearMa, OVERLAY_NAMES.twoYearMa, [`730d ${val(s.ma730[at])}`, `× 5 ${val(s.ma730x5[at])}`]));
  if (has('bollinger')) legend.push(legendRow(C.ind.bollinger, OVERLAY_NAMES.bollinger, [`upper ${val(s.bbUp[at])}`, `middle ${val(s.bbMid[at])}`, `lower ${val(s.bbLo[at])}`]));

  let upB = '', dnB = '', upW = '', dnW = '';
  bars.forEach((b, i) => {
    const x = X(i), up = b.c >= b.o;
    let top = Math.min(Y(b.o), Y(b.c)), bot = Math.max(Y(b.o), Y(b.c));
    if (bot - top < 2.4) { const m = (top + bot) / 2; top = m - 1.2; bot = m + 1.2; }
    const body = bar(x - half, top, x + half, bot, rx, 4.2);
    const wick = `M${f(x)} ${f(Y(b.h))}V${f(Y(b.l))}`;
    if (up) { upB += body; upW += wick; } else { dnB += body; dnW += wick; }
  });
  const candles = path(upW, { stroke: C.up, w: 1 }) + path(dnW, { stroke: C.down, w: 1 }) + area(upB, C.up, 1) + area(dnB, C.down, 1);

  const inWin = (e) => e.bar >= from && e.bar < to;
  const halvings = has('halving') ? d.events.halvings.filter(inWin) : [];
  const halvingLines = halvings.map((h) => path(`M${f(X(h.bar - from))} 0V1000`, { stroke: C.ind.halving, w: 2, dash: DOTS })).join('');
  const halvingLabels = halvings.map((h) => `<span style="${st({ position: 'absolute', left: `calc(${f(X(h.bar - from) / 10)}% + 7px)`, bottom: '34px', fontSize: '12px', lineHeight: '18px', fontWeight: 600, color: C.secondary, background: C.raised, padding: '0 8px', borderRadius: C.radiusPill, whiteSpace: 'nowrap' })}">Halving ${h.year}</span>`).join('');

  const marks = [];
  if (has('smaCross')) {
    d.events.golden.filter(inWin).forEach((e) => marks.push({ ...e, label: 'Golden cross', color: C.ind.smaCross }));
    d.events.death.filter(inWin).forEach((e) => marks.push({ ...e, label: 'Death cross', color: C.ind.smaCross }));
  }
  if (has('piCycle')) d.events.pi.filter(inWin).forEach((e) => marks.push({ ...e, label: 'Pi Cycle cross', color: C.ind.piCycle }));
  const markers = marks.map((m) => {
    const x = f(X(m.bar - from) / 10), yv = Y(m.price), y = f(yv / 10);
    const below = yv < 300 || X(m.bar - from) < 600; // keep labels clear of the legend at the top left
    return `<span aria-hidden="true" style="${st({ position: 'absolute', left: `${x}%`, top: `${y}%`, width: '10px', height: '10px', boxSizing: 'border-box', margin: '-5px 0 0 -5px', borderRadius: '50%', background: C.chart, border: `2.5px solid ${m.color}` })}"></span>`
      + `<span style="${st({ position: 'absolute', left: `${x}%`, top: `calc(${y}% ${below ? '+ 11px' : '- 31px'})`, transform: 'translateX(-50%)', fontSize: '12px', lineHeight: '18px', fontWeight: 600, color: C.primary, background: C.raised, border: `1px solid ${m.color}`, borderRadius: C.radiusPill, padding: '0 8px', whiteSpace: 'nowrap' })}">${m.label}</span>`;
  }).join('');

  const lastBar = d.bars[latest], lastUp = lastBar.c >= lastBar.o, lastColor = lastUp ? C.up : C.down;
  const yLast = Y(lastBar.c);
  const lastLine = path(`M0 ${f(yLast)}H1000`, { stroke: lastColor, w: 1.5, dash: DOTS, opacity: 0.9 });
  const hLine = hov != null ? path(`M0 ${f(Y(cfg.hoverPrice))}H1000`, { stroke: C.muted, w: 1, opacity: 0.55 }) : '';

  const b = d.bars[at], chg = ((b.c - b.o) / b.o) * 100;
  const pair = (k, v) => `<span><span style="color:${C.muted}">${k}</span> ${v}</span>`;
  const ohlc = `<div style="${st({ ...LEGEND_ROW, color: C.primary })}"><span style="font-weight:800">${dateLabel(tf, b.t)}</span>${pair('O', num(b.o))}${pair('H', num(b.h))}${pair('L', num(b.l))}${pair('C', num(b.c))}<span style="color:${chg >= 0 ? C.up : C.down};font-weight:700">${signed(chg)}%</span>${pair('Vol', `${num(b.v)} BTC`)}</div>`;
  const legendBox = (rows, top = '8px') => `<div data-component="features/chart/ValueLegend" style="${st({ position: 'absolute', left: '8px', top, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '1px', fontSize: '12px', lineHeight: '17px', fontWeight: 500 })}">${rows.join('')}</div>`;
  const paneRow = (plot, axis, extra = {}) => `<div data-component="${extra.component ?? 'features/chart/LowerPane'}" style="${st({ flex: '1 1 0px', minHeight: '0', display: 'flex', borderTop: extra.first ? undefined : `1px solid ${C.borderSubtle}` })}"><div style="position:relative;flex:1 1 0px;min-width:0;overflow:hidden">${plot}</div><div style="${st({ position: 'relative', flex: `0 0 ${C.axisW}`, overflow: 'hidden' })}">${axis}</div></div>`;

  const resetView = `<button type="button" style="${st({ ...BTN, position: 'absolute', right: '8px', top: '8px', display: 'inline-flex', alignItems: 'center', gap: '6px', height: '26px', padding: '0 12px', fontSize: '12.5px', fontWeight: 600, color: C.secondary, border: `1px solid ${C.borderDefault}`, borderRadius: C.radiusPill, background: C.raised })}">${resetIcon()}Reset view</button>`;
  const tv = `<a href="https://www.tradingview.com/" target="_blank" rel="noopener" title="Placeholder for the TradingView attribution logo; links to tradingview.com" style="${st({ position: 'absolute', left: '10px', bottom: '8px', height: '20px', padding: '0 8px', display: 'flex', alignItems: 'center', fontSize: '11.5px', fontWeight: 600, color: C.secondary, textDecoration: 'none', border: `1px dashed ${C.borderControl}`, borderRadius: C.radiusSm, background: C.chart })}">TradingView logo</a>`;

  const chipYs = [yLast, ...(hov != null ? [Y(cfg.hoverPrice)] : [])];
  let priceAxis = ticks.filter((v) => chipYs.every((cy) => Math.abs(Y(v) - cy) > 60)).map((v) => axisLabel(Y(v), num(v))).join('');
  priceAxis += axisChip(yLast, num(lastBar.c), lastColor, C.onFill);
  if (hov != null) priceAxis += axisChip(Y(cfg.hoverPrice), num(cfg.hoverPrice), C.hover, C.primary);

  const priceCard = `<div style="${st({ ...CARD, flex: paneCount === 4 ? '0 0 50%' : `${paneCount ? 55 : 100} 1 0px`, minHeight: '0', display: 'flex' })}">`
    + paneRow(svg(grid + fills + candles + lines + halvingLines + lastLine + hLine + cross) + legendBox([ohlc, ...legend]) + halvingLabels + markers + resetView + tv, priceAxis, { first: true, component: 'features/chart/PricePane' })
    + '</div>';

  // ---- lower panes (fixed order: CHART-6), one card ------------------------------------------
  const refLine = (y) => path(`M0 ${f(y)}H1000`, { stroke: C.borderDefault, w: 1 });
  const ry = 15; // about one pixel in a lower pane
  let panes = '';
  cfg.panes.forEach((id, k) => {
    let inner = '', axis = '', rows = [];
    if (id === 'volume') {
      const vols = bars.map((x) => x.v), avg = win(s.volSma), max = Math.max(...vols, ...avg.filter((v) => v != null));
      const Yv = (v) => 985 - (v / max) * 720;
      const up = barsPath(vols, X, Yv, 985, half, (v, i) => v > 0 && bars[i].c >= bars[i].o, rx, ry), dn = barsPath(vols, X, Yv, 985, half, (v, i) => v > 0 && bars[i].c < bars[i].o, rx, ry);
      const step = niceStep(max / 1.6);
      for (let v = step; v < max; v += step) { inner += path(`M0 ${f(Yv(v))}H1000`, { stroke: C.borderSubtle, w: 1 }); axis += axisLabel(Yv(v), num(v, 0)); }
      inner += area(up, C.up, 0.55) + area(dn, C.down, 0.55) + path(linePath(avg, X, Yv), { stroke: C.ind.volumeAvg, w: 1.5 });
      rows = [legendRow(C.ind.volumeAvg, 'Volume (Bitstamp, BTC)', [num(d.bars[at].v), `SMA 20 ${val(s.volSma[at])}`])];
    } else if (id === 'rsi') {
      const Yr = (v) => 80 + (100 - v) * 8.6;
      inner += [30, 50, 70].map((v) => refLine(Yr(v))).join('') + path(linePath(win(s.rsi), X, Yr), { stroke: C.ind.rsi });
      axis = (paneCount === 4 ? [30, 70] : [30, 50, 70]).map((v) => axisLabel(Yr(v), String(v))).join('');
      const r = s.rsi[at], flag = r > 70 ? 'overbought' : r < 30 ? 'oversold' : '';
      rows = [legendRow(C.ind.rsi, 'RSI 14', [val(r), ...(flag ? [flag] : [])])];
    } else if (id === 'macd') {
      const all = [...win(s.macd), ...win(s.signal), ...win(s.hist)].filter((v) => v != null);
      const mm = Math.max(...all.map(Math.abs));
      const Ym = (v) => 540 - (v / mm) * 410;
      const hist = win(s.hist);
      inner += path(`M0 ${f(Ym(0))}H1000`, { stroke: C.borderDefault, w: 1 })
        + area(barsPath(hist, X, Ym, Ym(0), half, (v) => v >= 0, rx, ry), C.up, 0.55) + area(barsPath(hist, X, Ym, Ym(0), half, (v) => v < 0, rx, ry), C.down, 0.55)
        + path(linePath(win(s.signal), X, Ym), { stroke: C.ind.macdSignal, ...second }) + path(linePath(win(s.macd), X, Ym), { stroke: C.ind.macd });
      const tk = niceStep(mm * 0.75);
      axis = (paneCount === 4 || Ym(0) - Ym(tk) < 230 ? [tk, -tk] : [tk, 0, -tk]).filter((v) => Math.abs(v) < mm * 1.05).map((v) => axisLabel(Ym(v), num(v))).join('');
      rows = [`<div style="${st(LEGEND_ROW)}"><span style="color:${C.ind.macd};font-weight:800">MACD 12 26 9</span><span style="color:${C.ind.macd}">${val(s.macd[at])}</span><span style="color:${C.ind.macdSignal}">signal ${val(s.signal[at])}</span><span style="color:${s.hist[at] >= 0 ? C.up : C.down}">histogram ${val(s.hist[at])}</span></div>`];
    } else if (id === 'mayer') {
      const w = win(s.mayer).filter((v) => v != null);
      const a = Math.min(0.55, Math.min(...w) - 0.1), top = Math.max(2.65, Math.max(...w) + 0.1);
      const Ym = (v) => 80 + ((top - v) / (top - a)) * 880;
      inner += [0.8, 1.0, 2.4].map((v) => refLine(Ym(v))).join('') + path(linePath(win(s.mayer), X, Ym), { stroke: C.ind.mayer });
      // 0.8 and 1.0 sit a few pixels apart, so they share one label.
      axis = axisLabel(Ym(2.4), '2.4') + axisLabel(Math.min((Ym(0.8) + Ym(1.0)) / 2, 900), '0.8 / 1.0');
      rows = [legendRow(C.ind.mayer, 'Mayer Multiple', [val(s.mayer[at])])];
    }
    panes += paneRow(svg(inner + cross) + legendBox(rows, '5px'), axis, { first: k === 0 });
  });

  // ---- time axis ----------------------------------------------------------------------------
  let tl = ticksT.filter((t) => X(t.i) > 18 && (hov == null || Math.abs(X(t.i) - X(hov)) > 80)).map((t) => `<span style="${st({ position: 'absolute', left: `${f(X(t.i) / 10)}%`, top: '4px', transform: 'translateX(-50%)', fontSize: '12px', lineHeight: '16px', fontWeight: t.major ? 700 : 500, color: t.major ? C.secondary : C.muted })}">${t.label}</span>`).join('');
  if (hov != null) tl += `<span style="${st({ position: 'absolute', left: `${f(X(hov) / 10)}%`, top: '3px', transform: 'translateX(-50%)', fontSize: '12px', lineHeight: '18px', fontWeight: 700, color: C.primary, background: C.hover, padding: '0 8px', borderRadius: C.radiusSm, whiteSpace: 'nowrap' })}">${dateLabel(tf, d.bars[cfg.hover].t)}</span>`;
  const timeAxis = `<div style="${st({ flex: `0 0 ${C.timeAxisH}`, display: 'flex', borderTop: `1px solid ${C.borderSubtle}` })}"><div style="position:relative;flex:1 1 0px;min-width:0;overflow:hidden">${tl}</div><div style="${st({ flex: `0 0 ${C.axisW}`, fontSize: '12px', lineHeight: '24px', color: C.muted, textAlign: 'right', paddingRight: '9px', boxSizing: 'border-box' })}">UTC</div></div>`;
  const panesCard = `<div style="${st({ ...CARD, flex: paneCount === 4 ? '1 1 0px' : `45 1 ${C.timeAxisH}`, minHeight: '0', display: 'flex', flexDirection: 'column' })}">${panes}${timeAxis}</div>`;

  return `<section data-component="features/chart/ChartCanvas" aria-label="BTC/USD candlestick chart, ${tf}" style="${st({ flex: '1 1 0px', minHeight: '0', display: 'flex', flexDirection: 'column', gap: C.gap })}">${priceCard}${panesCard}</section>`;
}
