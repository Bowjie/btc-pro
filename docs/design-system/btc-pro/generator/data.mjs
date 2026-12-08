// Sample data for the BTC Pro mockup.
//
// Everything here is SYNTHETIC: a seeded random walk pinned to rough month-end levels so the
// charts look like BTC/USD history. It is not market data and must not be used by the app.
// The indicator maths follows docs/functionality/indicators.md (IND-2..IND-13) and the state
// rules follow docs/functionality/confluence.md (CONF-1), so that the legend values, the
// state labels and the tallies shown in the mockup agree with each other.

const DAY = 86400000;
export const START = Date.UTC(2011, 7, 18);
export const TODAY = Date.UTC(2026, 11, 8); // the forming daily candle
export const NOW = Date.UTC(2026, 11, 8, 14, 21, 7); // "now" used for countdowns

// date, close. Levels up to 2025 are approximate memories of BTC/USD; 2026 is invented.
const ANCHORS = `
2011-08-18 10.90
2011-08-19 11.69
2011-09-30 5.05
2011-10-31 3.25
2011-11-18 2.25
2011-12-31 4.70
2012-03-31 4.90
2012-06-30 6.70
2012-08-16 13.20
2012-08-31 10.20
2012-11-30 12.50
2012-12-31 13.50
2013-01-31 20.4
2013-02-28 33.4
2013-03-31 93
2013-04-09 230
2013-04-16 68
2013-04-30 139
2013-06-30 97
2013-07-05 68
2013-08-31 130
2013-09-30 127
2013-10-31 198
2013-11-29 1120
2013-12-04 1150
2013-12-18 540
2013-12-31 740
2014-01-31 805
2014-02-28 550
2014-03-31 450
2014-04-30 445
2014-05-31 625
2014-06-30 640
2014-07-31 585
2014-08-31 480
2014-09-30 387
2014-10-31 338
2014-11-30 375
2014-12-31 320
2015-01-14 175
2015-01-31 217
2015-03-31 244
2015-06-30 263
2015-08-31 230
2015-09-30 236
2015-10-31 314
2015-11-30 377
2015-12-31 430
2016-03-31 416
2016-05-31 531
2016-06-30 673
2016-07-31 624
2016-08-31 575
2016-10-31 700
2016-12-31 965
2017-01-31 970
2017-03-31 1080
2017-05-31 2300
2017-06-30 2480
2017-07-31 2875
2017-08-31 4700
2017-09-30 4340
2017-10-31 6450
2017-11-30 9950
2017-12-17 19400
2017-12-31 13850
2018-01-31 10200
2018-02-05 6900
2018-02-28 10300
2018-03-31 6930
2018-04-30 9240
2018-06-30 6390
2018-07-31 7730
2018-09-30 6600
2018-10-31 6300
2018-11-30 4000
2018-12-15 3200
2018-12-31 3700
2019-03-31 4100
2019-04-30 5300
2019-05-31 8550
2019-06-26 12900
2019-06-30 10800
2019-09-30 8300
2019-12-31 7200
2020-02-14 10300
2020-02-29 8550
2020-03-12 4900
2020-03-31 6400
2020-04-30 8600
2020-05-31 9450
2020-07-31 11350
2020-08-31 11650
2020-09-30 10780
2020-10-31 13800
2020-11-30 19700
2020-12-31 30500
2021-01-31 39500
2021-02-21 57000
2021-02-28 51000
2021-03-13 61000
2021-03-31 61800
2021-04-14 64800
2021-04-30 57700
2021-05-31 37300
2021-06-30 35000
2021-07-20 29800
2021-07-31 41500
2021-08-31 47100
2021-09-30 43800
2021-10-31 61300
2021-11-09 67500
2021-11-30 57000
2021-12-31 46200
2022-01-31 38500
2022-03-31 45500
2022-04-30 37650
2022-05-31 31800
2022-06-30 19900
2022-07-31 23300
2022-08-31 20050
2022-09-30 19420
2022-10-31 20490
2022-11-21 15800
2022-11-30 17160
2022-12-31 16530
2023-01-31 23130
2023-03-31 28470
2023-06-30 30470
2023-08-31 25930
2023-09-30 26960
2023-10-31 34640
2023-12-31 42270
2024-01-31 42580
2024-02-29 61170
2024-03-13 73100
2024-03-31 71300
2024-04-30 60650
2024-05-31 67500
2024-06-30 62700
2024-07-31 64600
2024-08-05 54000
2024-08-31 58970
2024-09-30 63330
2024-10-31 70200
2024-11-30 96400
2024-12-17 106100
2024-12-31 93400
2025-01-21 106000
2025-01-31 102400
2025-02-28 84300
2025-03-31 82500
2025-04-08 76300
2025-04-30 94200
2025-05-31 104600
2025-06-30 107100
2025-07-31 115800
2025-08-31 108200
2025-09-30 114000
2025-10-06 124700
2025-10-31 109600
2025-11-21 84000
2025-11-30 90400
2025-12-31 87500
2026-01-20 95000
2026-02-05 70500
2026-02-28 74000
2026-03-31 82000
2026-04-30 90500
2026-05-25 99500
2026-06-15 101200
2026-06-30 95000
2026-07-31 88000
2026-08-31 78500
2026-09-30 66000
2026-10-12 54200
2026-10-31 57800
2026-11-15 55900
2026-11-30 59800
2026-12-07 62345
2026-12-08 61240
`.trim().split('\n').map((l) => {
  const [d, p] = l.trim().split(/\s+/);
  return { t: Date.parse(d + 'T00:00:00Z'), p: Number(p) };
});

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r) {
  let u = 0;
  while (u === 0) u = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}
const r2 = (n) => Math.round(n * 100) / 100;

const VOL = { 2011: 0.045, 2012: 0.035, 2013: 0.05, 2014: 0.03, 2015: 0.028, 2016: 0.022, 2017: 0.035, 2018: 0.032, 2019: 0.028, 2020: 0.026, 2021: 0.03, 2022: 0.026, 2023: 0.019, 2024: 0.021, 2025: 0.017, 2026: 0.019 };
const BASE_VOLUME = { 2011: 2600, 2012: 7800, 2013: 14500, 2014: 11500, 2015: 13000, 2016: 6200, 2017: 12500, 2018: 9800, 2019: 6900, 2020: 7400, 2021: 4600, 2022: 2900, 2023: 1750, 2024: 2150, 2025: 1650, 2026: 1900 };

function genDaily() {
  const rand = rng(20261208);
  const closes = [];
  for (let k = 0; k < ANCHORS.length - 1; k++) {
    const a = ANCHORS[k], b = ANCHORS[k + 1];
    const n = Math.round((b.t - a.t) / DAY);
    const sigma = VOL[new Date(a.t).getUTCFullYear()];
    const w = [0];
    for (let i = 1; i <= n; i++) w.push(w[i - 1] + sigma * gauss(rand));
    for (let i = 0; i < n; i++) {
      const bridge = w[i] - (i / n) * w[n];
      closes.push(Math.exp(Math.log(a.p) + (Math.log(b.p) - Math.log(a.p)) * (i / n) + 0.55 * bridge));
    }
  }
  closes.push(ANCHORS[ANCHORS.length - 1].p);
  const days = [];
  for (let i = 0; i < closes.length; i++) {
    const t = START + i * DAY;
    const year = new Date(t).getUTCFullYear();
    const sigma = VOL[year];
    const c = r2(closes[i]);
    const o = i === 0 ? c : days[i - 1].c;
    const h = r2(Math.max(o, c) * (1 + Math.abs(gauss(rand)) * sigma * 0.45));
    const l = r2(Math.min(o, c) * (1 - Math.abs(gauss(rand)) * sigma * 0.45));
    const ret = Math.abs(Math.log(c / o));
    const v = r2(BASE_VOLUME[year] * Math.exp(0.42 * gauss(rand)) * (1 + 16 * ret));
    days.push({ t, o, h, l, c, v });
  }
  // The two candles quoted in the spec (DATA-1, CHART-5).
  Object.assign(days[0], { o: 10.9, h: 10.9, l: 10.9, c: 10.9 });
  Object.assign(days[1], { o: 11.85, h: 11.85, l: 11.15, c: 11.69 });
  // The forming day: a partial candle with partial volume.
  const last = days[days.length - 1];
  last.h = 62810.0; last.l = 60905.5; last.v = 1012.44;
  return days;
}

const mondayOf = (t) => { const d = new Date(t); const dow = (d.getUTCDay() + 6) % 7; return t - dow * DAY; };
const monthOf = (t) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); };

function aggregate(days, keyOf, field) {
  const out = [];
  days.forEach((d, i) => {
    const key = keyOf(d.t);
    let b = out[out.length - 1];
    if (!b || b.t !== key) { b = { t: key, o: d.o, h: d.h, l: d.l, c: d.c, v: 0, first: i, last: i }; out.push(b); }
    b.h = Math.max(b.h, d.h); b.l = Math.min(b.l, d.l); b.c = d.c; b.v = r2(b.v + d.v); b.last = i;
    d[field] = out.length - 1;
  });
  return out;
}

// ---- IND-2 building blocks -------------------------------------------------------------------
export function sma(a, n) {
  const out = new Array(a.length).fill(null); let s = 0;
  for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) out[i] = s / n; }
  return out;
}
function smoothed(a, n, k) { // seeded with the SMA of the first n values
  const out = new Array(a.length).fill(null); let s = 0, prev = null;
  for (let i = 0; i < a.length; i++) {
    if (i < n) { s += a[i]; if (i === n - 1) { prev = s / n; out[i] = prev; } }
    else { prev = prev + k * (a[i] - prev); out[i] = prev; }
  }
  return out;
}
export const ema = (a, n) => smoothed(a, n, 2 / (n + 1));
export const rma = (a, n) => smoothed(a, n, 1 / n);
function stdev(a, n) {
  const out = new Array(a.length).fill(null);
  for (let i = n - 1; i < a.length; i++) {
    let m = 0; for (let j = i - n + 1; j <= i; j++) m += a[j]; m /= n;
    let q = 0; for (let j = i - n + 1; j <= i; j++) q += (a[j] - m) ** 2;
    out[i] = Math.sqrt(q / n);
  }
  return out;
}
function rsi(closes) {
  const g = [], l = [];
  for (let i = 1; i < closes.length; i++) { const ch = closes[i] - closes[i - 1]; g.push(Math.max(ch, 0)); l.push(Math.max(-ch, 0)); }
  const ag = rma(g, 14), al = rma(l, 14);
  const out = [null];
  for (let i = 0; i < g.length; i++) {
    if (ag[i] == null) out.push(null);
    else if (al[i] === 0) out.push(100);
    else out.push(100 - 100 / (1 + ag[i] / al[i]));
  }
  return out;
}
function macd(closes) {
  const e12 = ema(closes, 12), e26 = ema(closes, 26);
  const line = closes.map((_, i) => (e26[i] == null ? null : e12[i] - e26[i]));
  const start = line.findIndex((v) => v != null);
  const sig = ema(line.slice(start), 9);
  const signal = line.map((_, i) => (i < start ? null : sig[i - start]));
  const hist = line.map((v, i) => (signal[i] == null ? null : v - signal[i]));
  return { line, signal, hist };
}

export function build() {
  const days = genDaily();
  const weeks = aggregate(days, mondayOf, 'w');
  const months = aggregate(days, monthOf, 'm');
  const dc = days.map((d) => d.c), wc = weeks.map((w) => w.c);

  const D = {
    sma50: sma(dc, 50), sma200: sma(dc, 200), sma111: sma(dc, 111),
    sma350x2: sma(dc, 350).map((v) => (v == null ? null : v * 2)),
    sma730: sma(dc, 730),
  };
  D.sma730x5 = D.sma730.map((v) => (v == null ? null : v * 5));
  D.mayer = dc.map((c, i) => (D.sma200[i] == null ? null : c / D.sma200[i]));
  D.piRatio = dc.map((_, i) => (D.sma350x2[i] == null ? null : D.sma111[i] / D.sma350x2[i]));
  const W = { sma20: sma(wc, 20), ema21: ema(wc, 21), sma200: sma(wc, 200) };

  // Cross events on daily bars (IND-5, IND-10).
  const golden = [], death = [], pi = [];
  let sign = 0;
  for (let i = 0; i < days.length; i++) {
    if (D.sma200[i] == null) continue;
    const s = Math.sign(D.sma50[i] - D.sma200[i]);
    if (s !== 0 && sign !== 0 && s !== sign) (s > 0 ? golden : death).push(i);
    if (s !== 0) sign = s;
  }
  for (let i = 1; i < days.length; i++) {
    if (D.sma350x2[i - 1] == null) continue;
    if (D.sma111[i - 1] < D.sma350x2[i - 1] && D.sma111[i] >= D.sma350x2[i]) pi.push(i);
  }
  const halvingDates = ['2012-11-28', '2016-07-09', '2020-05-11', '2024-04-20'];
  const halvings = halvingDates.map((d) => Math.round((Date.parse(d + 'T00:00:00Z') - START) / DAY));

  function timeframe(tf) {
    const bars = tf === '1D' ? days : tf === '1W' ? weeks : months;
    const barOfDay = (i) => (tf === '1D' ? i : tf === '1W' ? days[i].w : days[i].m);
    const dailyDef = (a) => (tf === '1D' ? a : bars.map((b) => a[b.last]));
    const weeklyDef = (a) => (tf === '1W' ? a : tf === '1D' ? days.map((d) => a[d.w]) : bars.map((b) => a[days[b.last].w]));
    const closes = bars.map((b) => b.c), vols = bars.map((b) => b.v);
    const m = macd(closes), mid = sma(closes, 20), sd = stdev(closes, 20);
    return {
      tf, bars,
      s: {
        bmsbSma: weeklyDef(W.sma20), bmsbEma: weeklyDef(W.ema21), sma200w: weeklyDef(W.sma200),
        sma50: dailyDef(D.sma50), sma200: dailyDef(D.sma200),
        pi111: dailyDef(D.sma111), pi350x2: dailyDef(D.sma350x2), piRatio: dailyDef(D.piRatio),
        ma730: dailyDef(D.sma730), ma730x5: dailyDef(D.sma730x5), mayer: dailyDef(D.mayer),
        bbMid: mid, bbUp: mid.map((v, i) => (v == null ? null : v + 2 * sd[i])), bbLo: mid.map((v, i) => (v == null ? null : v - 2 * sd[i])),
        rsi: rsi(closes), macd: m.line, signal: m.signal, hist: m.hist, volSma: sma(vols, 20),
      },
      events: {
        golden: golden.map((i) => ({ bar: barOfDay(i), price: D.sma200[i], day: i })),
        death: death.map((i) => ({ bar: barOfDay(i), price: D.sma200[i], day: i })),
        pi: pi.map((i) => ({ bar: barOfDay(i), price: D.sma350x2[i], day: i })),
        halvings: halvings.map((i, k) => ({ bar: barOfDay(i), year: halvingDates[k].slice(0, 4) })),
      },
    };
  }

  // ---- CONF-1 states at the latest values ----------------------------------------------------
  const li = days.length - 1, lw = weeks.length - 1;
  const price = dc[li];
  const tri = (bull, bear) => (bull ? 'bullish' : bear ? 'bearish' : 'neutral');
  const fixedStates = {
    bmsb: tri(price > W.sma20[lw] && price > W.ema21[lw], price < W.sma20[lw] && price < W.ema21[lw]),
    sma200w: tri(price > W.sma200[lw] && W.sma200[lw] > W.sma200[lw - 1], price < W.sma200[lw]),
    smaCross: tri(D.sma50[li] > D.sma200[li] && price > D.sma200[li], D.sma50[li] < D.sma200[li] && price < D.sma200[li]),
    piCycle: tri(false, D.sma111[li] >= D.sma350x2[li]),
    twoYearMa: tri(price < D.sma730[li], price > D.sma730x5[li]),
    mayer: tri(D.mayer[li] < 0.8, D.mayer[li] > 2.4),
  };
  const nativeStates = (T) => {
    const n = T.bars.length - 1;
    return {
      rsi: tri(T.s.rsi[n] > 50, T.s.rsi[n] < 50),
      macd: tri(T.s.macd[n] > T.s.signal[n], T.s.macd[n] < T.s.signal[n]),
    };
  };
  const notes = (T) => {
    const n = T.bars.length - 1, c = T.bars[n].c;
    const width = T.s.bbUp.map((u, i) => (u == null ? null : (u - T.s.bbLo[i]) / T.s.bbMid[i]));
    const recent = width.slice(Math.max(0, n - 124), n + 1).filter((v) => v != null);
    return {
      bollinger: c > T.s.bbUp[n] ? 'stretched up' : c < T.s.bbLo[n] ? 'stretched down' : 'inside the bands',
      squeeze: width[n] <= Math.min(...recent),
      volumeAbove: T.bars[n - 1].v > T.s.volSma[n - 1],
      lastClosedVolume: T.bars[n - 1].v, lastClosedVolumeAvg: T.s.volSma[n - 1],
    };
  };

  const blockHeight = 979412; // sample tip height
  const nextHalving = NOW + (1050000 - blockHeight) * 10 * 60000;
  return {
    days, weeks, months, D, W, timeframe, fixedStates, nativeStates, notes, price,
    dayOpen: days[li].o,
    crossDates: { golden: golden.map((i) => days[i].t), death: death.map((i) => days[i].t), pi: pi.map((i) => days[i].t) },
    halving: {
      daysSince: Math.floor((TODAY - Date.parse('2024-04-20T00:00:00Z')) / DAY),
      nextDate: nextHalving, daysUntil: Math.round((nextHalving - NOW) / DAY), blockHeight,
    },
    fearGreed: { value: 7, label: 'Extreme Fear', state: 'bullish' },
    mvrv: { value: 0.38, date: Date.UTC(2026, 11, 7), state: 'neutral' },
  };
}

// Run directly to print a sanity report.
if (process.argv[1] && process.argv[1].endsWith('data.mjs')) {
  const m = build();
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  console.log('candles', m.days.length, m.weeks.length, m.months.length, '(spec: 5592 / 800 / 185)');
  console.log('first week', iso(m.weeks[0].t), 'first month', iso(m.months[0].t), 'last day', iso(m.days.at(-1).t), m.days.at(-1));
  console.log('golden', m.crossDates.golden.map(iso).join(' '));
  console.log('death ', m.crossDates.death.map(iso).join(' '));
  console.log('pi    ', m.crossDates.pi.map(iso).join(' '));
  for (const y of [2013, 2017, 2021, 2025]) {
    let best = 0, at = 0;
    m.days.forEach((d, i) => { if (new Date(d.t).getUTCFullYear() === y && m.D.piRatio[i] > best) { best = m.D.piRatio[i]; at = d.t; } });
    console.log('pi ratio max', y, best.toFixed(3), iso(at));
  }
  console.log('fixed states', m.fixedStates);
  for (const tf of ['1D', '1W', '1M']) {
    const T = m.timeframe(tf), n = T.bars.length - 1;
    console.log(tf, m.nativeStates(T), 'rsi', T.s.rsi[n].toFixed(2), 'macd', T.s.macd[n].toFixed(2), T.s.signal[n].toFixed(2), m.notes(T));
  }
  const li = m.days.length - 1, lw = m.weeks.length - 1;
  console.log('price', m.price, '20wSMA', m.W.sma20[lw].toFixed(2), '21wEMA', m.W.ema21[lw].toFixed(2), '200wSMA', m.W.sma200[lw].toFixed(2),
    'sma50', m.D.sma50[li].toFixed(2), 'sma200', m.D.sma200[li].toFixed(2), 'mayer', m.D.mayer[li].toFixed(2),
    '730', m.D.sma730[li].toFixed(2), 'pi', m.D.sma111[li].toFixed(2), m.D.sma350x2[li].toFixed(2));
  console.log('halving', m.halving, iso(m.halving.nextDate));
  const ath = Math.max(...m.days.map((d) => d.h)); console.log('ath', ath, 'min', Math.min(...m.days.map((d) => d.l)));
}
