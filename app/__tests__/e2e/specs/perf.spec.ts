import type { Browser, TestInfo } from '@playwright/test';
import { AppPage, INDICATOR_IDS, type Timeframe } from '../support/app.ts';
import type { ClockTime } from '../support/clock.ts';
import { fixtureCandles, lastFixtureCandle } from '../support/fixture-data.ts';
import {
  DEFAULT_1D_LEGEND_LINES,
  DEFAULT_1D_TOGGLES,
  formatUsd,
  installPerfProbe,
  legendDateFor,
  measureVisit,
  openPerfSession,
  pageClockOffset,
  reportPerf,
  round,
  sessionErrors,
  sleep,
  stats,
  waitForShownSettled,
  type RecalcEvent,
  type Stats,
  type SwitchResult,
  type TradeResult,
  type VisitSample,
} from '../support/perf-probe.ts';
import { expect, test } from '../support/test.ts';

const RUNS = 5;
const FIRST_VISIT_MS = 5_000;
const SECOND_VISIT_MS = 1_500;
const SWITCH_MS = 300;
const TRADE_MS = 1_000;
const RECALC_MIN_GAP_MS = 500;
const LAST_CACHED_DAY = fixtureCandles().at(-2)?.time ?? Number.NaN;
const CLOSED_CANDLES = fixtureCandles().length - 1;

if (process.env.E2E_PERF_BASE_URL) test.use({ baseURL: process.env.E2E_PERF_BASE_URL });

const SHOWN_CONDITION =
  'price pane canvas has >= 400 saturated (candle/indicator) pixels AND the first legend row shows the forming day ("8 Dec 2026" with the pinned clock) AND each default 1D legend line (' +
  DEFAULT_1D_LEGEND_LINES.join(', ') +
  ') shows a numeric value';

function summary(name: string, unit: string, values: Stats, limit: number, extra = ''): string {
  const pass = values.max <= limit ? 'PASS' : 'FAIL';
  return `${name}: median ${values.median} ${unit}, max ${values.max} ${unit}, min ${values.min} ${unit}, n=${values.n}, target <= ${limit} ${unit} -> ${pass}${extra ? ` (${extra})` : ''}`;
}

interface ColdVisitOptions {
  browser: Browser;
  testInfo: TestInfo;
  baseURL: string;
  clockTime: ClockTime | null;
  liveNetwork: boolean;
  runs: number;
  warmUp: boolean;
}

interface ColdVisitResult {
  warmUp: VisitSample | null;
  samples: VisitSample[];
  errors: string[][];
}

async function measureColdVisits(options: ColdVisitOptions): Promise<ColdVisitResult> {
  let warmUp: VisitSample | null = null;
  if (options.warmUp) {
    const session = await openPerfSession(options.browser, options.testInfo, { baseURL: options.baseURL, clockTime: options.clockTime, liveNetwork: false });
    try {
      warmUp = await measureVisit(session, 'goto');
      await waitForShownSettled(session.page);
    } finally {
      await session.close();
    }
  }
  const samples: VisitSample[] = [];
  const errors: string[][] = [];
  for (let run = 0; run < options.runs; run += 1) {
    const session = await openPerfSession(options.browser, options.testInfo, {
      baseURL: options.baseURL,
      clockTime: options.clockTime,
      liveNetwork: options.liveNetwork,
    });
    try {
      const storage = await session.context.storageState();
      expect(storage.cookies).toEqual([]);
      expect(storage.origins).toEqual([]);
      samples.push(await measureVisit(session, 'goto'));
      await waitForShownSettled(session.page);
      errors.push(sessionErrors(session).map((entry) => `${entry.kind}: ${entry.text}`));
    } finally {
      await session.close();
    }
  }
  return { warmUp, samples, errors };
}

function describeVisit(sample: VisitSample): string {
  const marks = Object.entries(sample.marks)
    .sort((a, b) => a[1] - b[1])
    .map(([name, at]) => `${name}@${at}`)
    .join(' ');
  return `in-page ${sample.inPageMs} ms, wall ${sample.wallMs} ms, ${sample.resourceCount} resources, last script @${sample.lastScriptMs ?? '-'} ms, last Bitstamp response @${sample.lastBitstampResponseMs ?? '-'} ms, long tasks ${sample.longTaskCount}/${sample.longTaskMs} ms, bitstamp requests ${sample.bitstampRequests.length}; ${marks}`;
}

async function runColdVisitTarget(testInfo: TestInfo, result: ColdVisitResult, name: string): Promise<{ inPage: Stats; wall: Stats }> {
  const inPage = stats(result.samples.map((sample) => sample.inPageMs));
  const wall = stats(result.samples.map((sample) => sample.wallMs));
  const lines = [
    `condition: ${SHOWN_CONDITION}`,
    result.warmUp
      ? `warm-up: one load in a separate context (fixtures, not measured) so Vite's module transforms are cached: ${describeVisit(result.warmUp)}`
      : 'warm-up: none',
    ...result.samples.map((sample, index) => `${name} run ${index + 1}: ${describeVisit(sample)}`),
    summary(`${name} in-page (navigation start -> chart shown)`, 'ms', inPage, FIRST_VISIT_MS),
    summary(`${name} test-side wall (goto start -> probe seen, upper bound)`, 'ms', wall, FIRST_VISIT_MS),
  ];
  await reportPerf(testInfo, name, { target: name, limitMs: FIRST_VISIT_MS, condition: SHOWN_CONDITION, inPage, wall, warmUp: result.warmUp, samples: result.samples }, lines);
  return { inPage, wall };
}

test.describe('performance (§1.2, §7.3)', () => {
  test('first visit with an empty cache shows the chart within 5 s', async ({ browser, baseURL, clockTime }, testInfo) => {
    test.setTimeout(240_000);
    const result = await measureColdVisits({ browser, testInfo, baseURL: baseURL ?? 'http://localhost:5173', clockTime, liveNetwork: false, runs: RUNS, warmUp: true });
    const { inPage } = await runColdVisitTarget(testInfo, result, 'first-visit');
    for (const sample of result.samples) {
      expect(sample.expectedDate).toBe('8 Dec 2026');
      expect(sample.bitstampRequests).toHaveLength(6);
      expect(sample.marks.loadingShown, 'the loading state appears on a first visit (CHART-8)').toBeDefined();
    }
    for (const errors of result.errors) expect(errors).toEqual([]);
    expect(inPage.max).toBeLessThanOrEqual(FIRST_VISIT_MS);
  });

  test('second visit from the IndexedDB cache shows the chart within 1.5 s', async ({ browser, baseURL, clockTime }, testInfo) => {
    test.setTimeout(240_000);
    const session = await openPerfSession(browser, testInfo, { baseURL: baseURL ?? 'http://localhost:5173', clockTime, liveNetwork: false });
    const app = new AppPage(session.page, baseURL ?? 'http://localhost:5173');
    try {
      const first = await measureVisit(session, 'goto');
      await waitForShownSettled(session.page);
      await expect.poll(async () => (await app.cacheInfo()).count, { timeout: 15_000 }).toBe(CLOSED_CANDLES);
      const on: string[] = [];
      for (const id of INDICATOR_IDS) if (await app.isIndicatorOn(id)) on.push(id);
      expect(on, 'the default 1D toggles').toEqual([...DEFAULT_1D_TOGGLES]);
      const legend = await app.legend();
      expect(legend.lines.map((line) => line.name)).toEqual(expect.arrayContaining([...DEFAULT_1D_LEGEND_LINES]));
      const samples: VisitSample[] = [];
      const sourceLogs: string[][] = [];
      for (let run = 0; run < RUNS; run += 1) {
        session.sources?.clearLog();
        const sample = await measureVisit(session, 'reload');
        samples.push(sample);
        await waitForShownSettled(session.page);
        await expect.poll(() => session.sources?.requests({ source: 'bitstamp' }).length ?? 0).toBeGreaterThanOrEqual(1);
        const log = session.sources?.requests() ?? [];
        sourceLogs.push(log.map((entry) => `${entry.source} ${entry.kind ?? ''} start=${entry.start ?? '-'} limit=${entry.limit ?? '-'}`));
        const bitstamp = log.filter((entry) => entry.source === 'bitstamp');
        expect(bitstamp.map((entry) => [entry.kind, entry.start, entry.limit]), 'one short history request from the last cached day (DATA-3)').toEqual([
          ['history-page', LAST_CACHED_DAY, 1000],
        ]);
        expect(sample.bitstampRequests).toHaveLength(1);
        expect(sample.marks.loadingShown, 'no loading state with a cache (CHART-8)').toBeUndefined();
      }
      expect(sessionErrors(session).map((entry) => entry.text)).toEqual([]);
      const inPage = stats(samples.map((sample) => sample.inPageMs));
      const wall = stats(samples.map((sample) => sample.wallMs));
      const fromCache = stats(samples.map((sample) => sample.marks.chartDrawn ?? Number.NaN));
      await reportPerf(
        testInfo,
        'second-visit',
        { target: 'second-visit', limitMs: SECOND_VISIT_MS, condition: SHOWN_CONDITION, inPage, wall, fromCache, primingVisit: first, samples, sourceLogs },
        [
          `condition: ${SHOWN_CONDITION}`,
          `priming first visit in the same context (not counted): ${describeVisit(first)}`,
          ...samples.map((sample, index) => `second-visit reload ${index + 1}: ${describeVisit(sample)}; source requests: ${sourceLogs[index]?.join(', ')}`),
          summary('second-visit in-page (navigation start -> chart shown)', 'ms', inPage, SECOND_VISIT_MS),
          summary('second-visit test-side wall (reload start -> probe seen, upper bound)', 'ms', wall, SECOND_VISIT_MS),
          summary('second-visit info: chart drawn from the cache with the default lines, any legend date (chartDrawn mark)', 'ms', fromCache, SECOND_VISIT_MS),
        ],
      );
      expect(inPage.max).toBeLessThanOrEqual(SECOND_VISIT_MS);
    } finally {
      await session.close();
    }
  });

  test('timeframe switch within 300 ms with no network request', async ({ app, page, ws, sources, problems }, testInfo) => {
    test.setTimeout(180_000);
    await installPerfProbe(page);
    await app.goto();
    await ws.waitForSubscription();
    await ws.pushTrade(lastFixtureCandle().close);
    await app.waitForStatus('Live');
    await app.moveMouseAway();
    const pageNow = await page.evaluate(() => Date.now());
    const requests: { at: number; url: string }[] = [];
    page.on('request', (request) => requests.push({ at: Date.now(), url: request.url() }));
    const sockets: string[] = [];
    page.on('websocket', (socket) => sockets.push(socket.url()));
    const order: Timeframe[] = ['1W', '1M', '1D', '1M', '1W', '1D'];
    const samples: { from: Timeframe; to: Timeframe; inPageMs: number; legendMs: number; canvasMs: number; wallMs: number; requests: string[] }[] = [];
    for (let cycle = 0; cycle < RUNS; cycle += 1) {
      for (const to of order) {
        const from = await app.timeframe();
        const expectedDate = legendDateFor(pageNow, to);
        await page.evaluate((date) => window.__e2ePerf?.armSwitch(date), expectedDate);
        const before = Date.now();
        const sourceCount = sources.requests().length;
        const socketCount = ws.connections();
        await app.timeframeButton(to).click();
        const result = (await page.evaluate(() => window.__e2ePerf?.switchResult)) as SwitchResult;
        const wallMs = Date.now() - before;
        await sleep(250);
        const during = requests.filter((entry) => entry.at >= before).map((entry) => entry.url);
        requests.length = 0;
        expect(result.timedOut, `${from}->${to} did not finish: ${JSON.stringify(result)}`).toBe(false);
        expect(await app.timeframe()).toBe(to);
        expect(during, `requests during ${from}->${to}`).toEqual([]);
        expect(sources.requests().length).toBe(sourceCount);
        expect(ws.connections()).toBe(socketCount);
        samples.push({
          from,
          to,
          inPageMs: round(Math.max(result.legendAt, result.canvasAt) - result.clickAt),
          legendMs: round(result.legendAt - result.clickAt),
          canvasMs: round(result.canvasAt - result.clickAt),
          wallMs,
          requests: during,
        });
      }
    }
    expect(sockets).toEqual([]);
    problems.expectNone();
    const all = stats(samples.map((sample) => sample.inPageMs));
    const wall = stats(samples.map((sample) => sample.wallMs));
    const directions = [...new Set(samples.map((sample) => `${sample.from}->${sample.to}`))];
    const perDirection = Object.fromEntries(
      directions.map((direction) => [direction, stats(samples.filter((sample) => `${sample.from}->${sample.to}` === direction).map((sample) => sample.inPageMs))]),
    );
    await reportPerf(testInfo, 'timeframe-switch', { target: 'timeframe-switch', limitMs: SWITCH_MS, all, wall, perDirection, samples }, [
      'condition: click event -> the legend date shows the new timeframe\'s forming period AND the price pane canvas differs from before the click (checked each animation frame); requests counted from just before the click to 250 ms after the switch finished',
      ...directions.map((direction) => {
        const value = perDirection[direction] as Stats;
        return `timeframe-switch ${direction}: median ${value.median} ms, max ${value.max} ms, values ${value.values.join(', ')}`;
      }),
      summary('timeframe-switch in-page (click -> legend and candles drawn), all directions', 'ms', all, SWITCH_MS, `HTTP requests during switches: ${samples.reduce((sum, sample) => sum + sample.requests.length, 0)}, new sockets: ${sockets.length}`),
      summary('timeframe-switch test-side wall (click() call -> probe resolved, upper bound)', 'ms', wall, SWITCH_MS),
    ]);
    expect(all.max).toBeLessThanOrEqual(SWITCH_MS);
  });

  test('a live trade is on screen within 1 s', async ({ app, page, ws, problems }, testInfo) => {
    test.setTimeout(120_000);
    await installPerfProbe(page);
    await app.goto();
    await ws.waitForSubscription();
    const base = lastFixtureCandle().close;
    await ws.pushTrade(base);
    await app.waitForStatus('Live');
    await expect(app.headerPrice).toHaveText(formatUsd(base));
    await app.moveMouseAway();
    expect((await app.legend()).date).toBe('8 Dec 2026');
    const samples: { price: string; headerMs: number; legendMs: number; wallHeaderMs: number; wallLegendMs: number; rtt: number }[] = [];
    for (let run = 0; run < RUNS; run += 1) {
      const price = round(base + 111.11 * (run + 1) + 0.07 * run);
      const priceText = formatUsd(price);
      await sleep(400);
      const clock = await pageClockOffset(page);
      await page.evaluate((text) => window.__e2ePerf?.armTrade(text), priceText);
      const trade = await ws.pushTrade(price);
      const headerWait = expect(app.headerPrice).toHaveText(priceText, { timeout: 5_000 }).then(() => Date.now());
      const result = (await page.evaluate(() => window.__e2ePerf?.tradeResult)) as TradeResult;
      const wallHeader = await headerWait;
      const wallLegend = Date.now();
      expect(result.timedOut, `trade ${priceText} not shown: ${JSON.stringify(result)}`).toBe(false);
      const sentInPage = trade.sentAt - clock.offset;
      samples.push({
        price: priceText,
        headerMs: round((result.headerAt ?? Number.NaN) - sentInPage),
        legendMs: round((result.legendAt ?? Number.NaN) - sentInPage),
        wallHeaderMs: wallHeader - trade.sentAt,
        wallLegendMs: wallLegend - trade.sentAt,
        rtt: clock.rtt,
      });
    }
    problems.expectNone();
    const header = stats(samples.map((sample) => sample.headerMs));
    const legend = stats(samples.map((sample) => sample.legendMs));
    const wallHeader = stats(samples.map((sample) => sample.wallHeaderMs));
    const wallLegend = stats(samples.map((sample) => sample.wallLegendMs));
    await reportPerf(testInfo, 'live-trade', { target: 'live-trade', limitMs: TRADE_MS, header, legend, wallHeader, wallLegend, samples }, [
      'condition: socket stub send (sentAt, test clock mapped into the page clock with a min-RTT offset) -> MutationObserver sees the header price text / the 1D legend close (forming candle, crosshair away) equal the pushed price',
      ...samples.map((sample, index) => `live-trade run ${index + 1}: ${sample.price} header ${sample.headerMs} ms, legend ${sample.legendMs} ms (offset rtt ${sample.rtt} ms; wall ${sample.wallHeaderMs}/${sample.wallLegendMs} ms)`),
      summary('live-trade header price (sent -> shown)', 'ms', header, TRADE_MS),
      summary('live-trade 1D legend close (sent -> shown)', 'ms', legend, TRADE_MS),
      summary('live-trade header test-side wall (sentAt -> toHaveText resolved, upper bound)', 'ms', wallHeader, TRADE_MS),
      summary('live-trade legend test-side wall (sentAt -> probe resolved, upper bound)', 'ms', wallLegend, TRADE_MS),
    ]);
    expect(header.max).toBeLessThanOrEqual(TRADE_MS);
    expect(legend.max).toBeLessThanOrEqual(TRADE_MS);
  });

  test('indicators and tallies recalculate at most once per second under a trade burst', async ({ app, page, ws, problems }, testInfo) => {
    test.setTimeout(120_000);
    await installPerfProbe(page);
    await app.goto();
    await ws.waitForSubscription();
    const base = lastFixtureCandle().close;
    await ws.pushTrade(base);
    await app.waitForStatus('Live');
    await app.moveMouseAway();
    await sleep(1_200);
    await page.evaluate(() => window.__e2ePerf?.startRecalc());
    const pageStart = await page.evaluate(() => Date.now());
    const clock = await pageClockOffset(page);
    const nodeStart = Date.now();
    const durationMs = 10_000;
    const intervalMs = 125;
    const trades: { sentAt: number; price: number }[] = [];
    let index = 0;
    while (Date.now() - nodeStart < durationMs) {
      const progress = (Date.now() - nodeStart) / durationMs;
      const price = round(base * (0.6 + progress) + (index % 2 === 0 ? 37 : -37));
      const time = Math.floor((pageStart + (Date.now() - nodeStart)) / 1000);
      const trade = ws.pushTradeAt(price, time, 0.01);
      trades.push({ sentAt: trade.sentAt, price });
      index += 1;
      await sleep(intervalMs - ((Date.now() - nodeStart) % intervalMs));
    }
    const lastSent = Date.now();
    await sleep(1_500);
    const events = (await page.evaluate(() => window.__e2ePerf?.stopRecalc() ?? [])) as RecalcEvent[];
    problems.expectNone();
    const firstSentInPage = (trades[0]?.sentAt ?? nodeStart) - clock.offset;
    const lastSentInPage = lastSent - clock.offset;
    const streams = ['indicator-legend', 'confluence', 'header', 'ohlc'] as const;
    const analysis = Object.fromEntries(
      streams.map((stream) => {
        const selected = events.filter((event) => event.stream === stream && event.at >= firstSentInPage);
        const times = selected.map((event) => event.at);
        const perSecond = new Map<number, number>();
        for (const event of selected) perSecond.set(Math.floor(event.clock / 1000), (perSecond.get(Math.floor(event.clock / 1000)) ?? 0) + 1);
        const maxPerClockSecond = Math.max(0, ...perSecond.values());
        const gaps = times.slice(1).map((at, position) => round(at - (times[position] ?? at)));
        let maxInWindow = 0;
        for (const start of times) maxInWindow = Math.max(maxInWindow, times.filter((at) => at >= start && at < start + 1000).length);
        const duringBurst = times.filter((at) => at <= lastSentInPage + 1000).length;
        return [
          stream,
          { count: times.length, duringBurst, minGapMs: gaps.length > 0 ? Math.min(...gaps) : null, maxInSliding1s: maxInWindow, maxPerClockSecond, gaps, offsetsMs: times.map((at) => round(at - firstSentInPage)) },
        ];
      }),
    ) as Record<
      (typeof streams)[number],
      { count: number; duringBurst: number; minGapMs: number | null; maxInSliding1s: number; maxPerClockSecond: number; gaps: number[]; offsetsMs: number[] }
    >;
    const rate = round(trades.length / (durationMs / 1000));
    const describeStream = (stream: (typeof streams)[number]) => {
      const value = analysis[stream];
      return `${stream}: ${value.count} changes (${value.duringBurst} within burst + 1 s), max ${value.maxPerClockSecond} per clock second, max ${value.maxInSliding1s} in any sliding 1 s window, min gap ${value.minGapMs ?? '-'} ms; offsets ${value.offsetsMs.join(', ')}`;
    };
    const legendSample = events.filter((event) => event.stream === 'indicator-legend').slice(0, 3).map((event) => event.parts.join(' | '));
    const confluenceSample = events.filter((event) => event.stream === 'confluence').slice(0, 3).map((event) => event.parts.join(' | '));
    const recalcPass =
      analysis['indicator-legend'].maxPerClockSecond <= 1 &&
      analysis.confluence.maxPerClockSecond <= 1 &&
      (analysis['indicator-legend'].minGapMs ?? 0) >= RECALC_MIN_GAP_MS &&
      (analysis.confluence.minGapMs ?? Number.POSITIVE_INFINITY) >= RECALC_MIN_GAP_MS;
    await reportPerf(testInfo, 'recalc-rate', { target: 'recalc-rate', minGapMs: RECALC_MIN_GAP_MS, trades: trades.length, ratePerSecond: rate, analysis, legendSample, confluenceSample }, [
      `recalc: ${trades.length} trades in ${durationMs / 1000} s (${rate}/s), prices ramp ${round(base * 0.6)} -> ${round(base * 1.6)} with +/-37 zig-zag; DOM changes recorded with a MutationObserver (native timestamps)`,
      ...streams.map(describeStream),
      `recalc sample indicator-legend changes: ${legendSample.join(' || ')}`,
      `recalc sample confluence changes: ${confluenceSample.join(' || ')}`,
      `recalc-rate (indicator legend values; state chips, tallies and notes): at most one change per page-clock second (a sliding window may hold two across a boundary) and no two changes closer than ${RECALC_MIN_GAP_MS} ms -> ${recalcPass ? 'PASS' : 'FAIL'}`,
    ]);
    expect(analysis['indicator-legend'].count, 'the indicator legend values must actually move during the burst').toBeGreaterThanOrEqual(5);
    expect(analysis.confluence.count, 'the state chips, tallies or notes must actually move during the burst').toBeGreaterThanOrEqual(2);
    expect(analysis.header.count, 'the header price must follow the burst').toBeGreaterThanOrEqual(10);
    expect(analysis['indicator-legend'].maxPerClockSecond, 'indicator legend changes in one clock second').toBeLessThanOrEqual(1);
    expect(analysis.confluence.maxPerClockSecond, 'state chip, tally and note changes in one clock second').toBeLessThanOrEqual(1);
    expect(analysis['indicator-legend'].minGapMs ?? 0).toBeGreaterThanOrEqual(RECALC_MIN_GAP_MS);
    expect(analysis.confluence.minGapMs ?? Number.POSITIVE_INFINITY).toBeGreaterThanOrEqual(RECALC_MIN_GAP_MS);
    expect(analysis['indicator-legend'].duringBurst).toBeLessThanOrEqual(durationMs / 1000 + 2);
  });
});

test.describe('performance against the real sources @live', () => {
  test.use({ liveNetwork: true, clockTime: null });

  test('cold first visit with live Bitstamp data shows the chart within 5 s @live', async ({ browser, baseURL }, testInfo) => {
    test.setTimeout(120_000);
    const result = await measureColdVisits({ browser, testInfo, baseURL: baseURL ?? 'http://localhost:5173', clockTime: null, liveNetwork: true, runs: 1, warmUp: true });
    const { inPage } = await runColdVisitTarget(testInfo, result, 'first-visit-live');
    console.log(`[perf] first-visit-live page errors: ${JSON.stringify(result.errors)}`);
    expect(result.samples[0]?.bitstampRequests.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(inPage.max).toBeLessThanOrEqual(FIRST_VISIT_MS);
  });
});

test.describe('performance against vite preview (info only)', () => {
  test.skip(!process.env.E2E_PREVIEW_URL, 'set E2E_PREVIEW_URL to a running `vite preview` to measure the production build');

  test('production build: first and second visit', async ({ browser, clockTime }, testInfo) => {
    test.setTimeout(120_000);
    const baseURL = process.env.E2E_PREVIEW_URL ?? '';
    const cold = await measureColdVisits({ browser, testInfo, baseURL, clockTime, liveNetwork: false, runs: 1, warmUp: false });
    await runColdVisitTarget(testInfo, cold, 'preview-first-visit');
    const session = await openPerfSession(browser, testInfo, { baseURL, clockTime, liveNetwork: false });
    const app = new AppPage(session.page, baseURL);
    try {
      await measureVisit(session, 'goto');
      await waitForShownSettled(session.page);
      await expect.poll(async () => (await app.cacheInfo()).count, { timeout: 15_000 }).toBe(CLOSED_CANDLES);
      const second = await measureVisit(session, 'reload');
      await waitForShownSettled(session.page);
      await reportPerf(testInfo, 'preview-second-visit', { target: 'preview-second-visit', sample: second }, [
        `preview-second-visit: ${describeVisit(second)}`,
        `preview-second-visit in-page ${second.inPageMs} ms (target <= ${SECOND_VISIT_MS} ms -> ${second.inPageMs <= SECOND_VISIT_MS ? 'PASS' : 'FAIL'}); chart drawn from the cache @${second.marks.chartDrawn ?? '-'} ms`,
      ]);
      expect(cold.samples[0]?.inPageMs ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(FIRST_VISIT_MS);
      expect(second.inPageMs).toBeLessThanOrEqual(SECOND_VISIT_MS);
    } finally {
      await session.close();
    }
  });
});
