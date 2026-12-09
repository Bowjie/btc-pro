import type { Page } from '@playwright/test';
import type { AppPage, LegendReading, Timeframe } from '../support/app.ts';
import type { BitstampSocket } from '../support/bitstamp-ws.ts';
import { fastForward, pageNow } from '../support/clock.ts';
import { DAY_SECONDS, fixtureCandles, isoDay, monthStart, toUtcDay, weekStart, type Candle } from '../support/fixture-data.ts';
import type { Sources } from '../support/sources.ts';
import { expect, test } from '../support/test.ts';

interface Rig {
  app: AppPage;
  ws: BitstampSocket;
  sources: Sources;
  page: Page;
}

interface Crossing {
  closedDay: number;
  newDay: number;
  lastTrade: number;
  firstTrade: number;
  refetched: Candle;
  tradeBuilt: Candle;
  cacheBefore: number;
  steps: number;
}

const TRADE_EVERY_MS = 10_000;

function fixtureDay(time: number): Candle {
  const candle = fixtureCandles().find((entry) => entry.time === time);
  if (!candle) throw new Error(`No fixture candle on ${isoDay(time)}`);
  return candle;
}

function aggregate(candles: Candle[]): Omit<Candle, 'time'> {
  const first = candles[0];
  const last = candles[candles.length - 1];
  if (!first || !last) throw new Error('aggregate: no candles');
  return {
    open: first.open,
    high: Math.max(...candles.map((candle) => candle.high)),
    low: Math.min(...candles.map((candle) => candle.low)),
    close: last.close,
    volume: candles.reduce((sum, candle) => sum + candle.volume, 0),
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function money(value: number): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function parseCountdown(line: string): number | null {
  const match = /\((?:(\d+)d )?(\d{2}):(\d{2}):(\d{2}) left\)/.exec(line);
  if (!match) return null;
  const [, d, h, m, s] = match;
  return ((Number(d ?? 0) * 24 + Number(h)) * 3600 + Number(m) * 60 + Number(s)) * 1000;
}

function closeTime(nowMs: number, timeframe: Timeframe): number {
  const now = Math.floor(nowMs / 1000);
  if (timeframe === '1W') return (weekStart(now) + 7 * DAY_SECONDS) * 1000;
  if (timeframe === '1M') {
    const start = new Date(monthStart(now) * 1000);
    return Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1);
  }
  return (Math.floor(now / DAY_SECONDS) * DAY_SECONDS + DAY_SECONDS) * 1000;
}

async function expectCountdown(rig: Rig, timeframe: Timeframe, pattern: RegExp): Promise<string> {
  let line = '';
  await expect
    .poll(
      async () => {
        line = (await rig.app.notes()).provisional;
        const shown = parseCountdown(line);
        const now = await pageNow(rig.page);
        const expected = closeTime(now, timeframe) - now;
        return shown !== null && pattern.test(line) && Math.abs(shown - expected) <= 2000;
      },
      { message: `CONF-5 countdown on ${timeframe} should match ${pattern} and the clock` },
    )
    .toBe(true);
  return line;
}

async function legendOhlc(app: AppPage) {
  await app.moveMouseAway();
  return app.legend();
}

function expectOhlc(actual: { open: number; high: number; low: number; close: number }, expected: Omit<Candle, 'time'>, what: string): void {
  expect(round2(actual.open), `${what} open`).toBe(round2(expected.open));
  expect(round2(actual.high), `${what} high`).toBe(round2(expected.high));
  expect(round2(actual.low), `${what} low`).toBe(round2(expected.low));
  expect(round2(actual.close), `${what} close`).toBe(round2(expected.close));
}

async function openLive(rig: Rig, timeframe: Timeframe, price: number): Promise<void> {
  await rig.app.goto();
  if ((await rig.app.timeframe()) !== timeframe) await rig.app.setTimeframe(timeframe);
  await rig.ws.waitForSubscription();
  await rig.ws.pushTrade(price);
  await rig.app.waitForStatus('Live');
  await expect(rig.app.headerPrice).toHaveText(money(price));
}

async function crossMidnight(rig: Rig, newDayIso: string, lastTrade: number, firstTrade: number): Promise<Crossing> {
  const { app, ws, sources, page } = rig;
  const newDay = toUtcDay(newDayIso);
  const closedDay = newDay - DAY_SECONDS;
  const fixture = fixtureDay(closedDay);
  const formingBefore = sources.formingCandle();
  expect(formingBefore.time, 'the forming candle before midnight').toBe(closedDay);
  await expect.poll(async () => (await app.cacheInfo()).count).toBe(fixtureCandles().filter((candle) => candle.time < closedDay).length);
  const cacheBefore = (await app.cacheInfo()).count;

  await ws.pushTrade(lastTrade, 0.5);
  await expect(app.headerPrice).toHaveText(money(lastTrade));
  const tradeBuilt: Candle = {
    time: closedDay,
    open: fixture.open,
    high: Math.max(fixture.high, lastTrade),
    low: Math.min(fixture.low, lastTrade),
    close: lastTrade,
    volume: fixture.volume,
  };
  const refetched: Candle = {
    time: closedDay,
    open: fixture.open,
    high: Math.max(fixture.high, lastTrade) + 432.1,
    low: Math.min(fixture.low, lastTrade) - 210.98,
    close: lastTrade - 87.65,
    volume: fixture.volume + 1234.5,
  };
  sources.overrideCandle(refetched);
  sources.overrideCandle({ time: newDay, open: firstTrade, high: firstTrade, low: firstTrade, close: firstTrade, volume: 0.01 });

  await page.clock.pauseAt((await pageNow(page)) + 500);
  sources.setMode('bitstamp', 'hang');
  let steps = 0;
  for (;;) {
    const left = newDay * 1000 - (await pageNow(page));
    expect(left, 'the page clock must still be before midnight; the load used up the budget').toBeGreaterThan(0);
    if (left <= TRADE_EVERY_MS) break;
    await fastForward(page, TRADE_EVERY_MS);
    await ws.pushTrade(lastTrade, 0.01);
    steps += 1;
  }
  sources.setAsOf(newDay);
  const since = Date.now();
  await fastForward(page, newDay * 1000 - (await pageNow(page)) + 4000);
  await page.clock.resume();
  expect(new Date(await pageNow(page)).toISOString().slice(0, 10)).toBe(newDayIso);
  await ws.pushTrade(firstTrade, 0.01);
  await sources.waitForRequest({ source: 'bitstamp', kind: 'closed-refetch' }, { since });
  test.info().annotations.push({ type: 'paused-clock steps before midnight', description: `${steps} x ${TRADE_EVERY_MS} ms, each followed by a trade` });
  return { closedDay, newDay, lastTrade, firstTrade, refetched, tradeBuilt, cacheBefore, steps };
}

async function releaseRefetch(rig: Rig, crossing: Crossing): Promise<void> {
  rig.sources.setMode('bitstamp', 'fixture');
  expect(await rig.sources.release('bitstamp')).toBe(1);
  await expect.poll(async () => (await rig.app.cacheInfo()).count).toBe(crossing.cacheBefore + 1);
  const info = await rig.app.cacheInfo();
  expect(info.lastTime).toBe(crossing.closedDay);
}

function expectSingleRefetch(sources: Sources, closedDay: number): void {
  const refetches = sources.requests({ source: 'bitstamp', kind: 'closed-refetch' });
  expect(refetches.map((entry) => ({ start: entry.start, limit: entry.limit }))).toEqual([{ start: closedDay, limit: 2 }]);
}

async function rsiNow(app: AppPage): Promise<number | null> {
  return (await legendOhlc(app)).value('RSI 14');
}

async function expectRsiMoves(rig: Rig, price: number): Promise<{ before: number; after: number }> {
  await expect.poll(() => rsiNow(rig.app), { message: 'RSI 14 on the latest bar should be a number' }).toEqual(expect.any(Number));
  const before = (await rsiNow(rig.app)) ?? Number.NaN;
  await rig.ws.pushTrade(price);
  let after: number | null = null;
  await expect
    .poll(
      async () => {
        after = await rsiNow(rig.app);
        return typeof after === 'number' && Number.isFinite(after) && after !== before;
      },
      { message: 'RSI 14 should change to another number after the trade' },
    )
    .toBe(true);
  return { before, after: after ?? Number.NaN };
}

test.describe('DATA-4 and CHART-7 daily rollover', () => {
  test.use({ clockTime: '2026-12-01T23:58:00Z' });

  test('Tue 1 Dec to Wed 2 Dec: a new daily candle, one re-fetch that replaces the trade-built candle, the cache grows', async ({ app, ws, sources, page, problems, shot }, testInfo) => {
    const rig = { app, ws, sources, page };
    const closedFixture = fixtureDay(toUtcDay('2026-12-01'));
    const lastTrade = round2(closedFixture.high + 250.25);
    const firstTrade = round2(lastTrade - 40.4);
    await openLive(rig, '1D', round2(closedFixture.close + 10));
    expect((await legendOhlc(app)).date).toBe('1 Dec 2026');
    await expectCountdown(rig, '1D', /\(00:0[0-2]:\d\d left\)/);
    for (const id of ['rsi', 'macd', 'sma-cross', 'bollinger', 'volume'] as const) expect(await app.isIndicatorOn(id)).toBe(true);
    await expect.poll(() => rsiNow(app)).toEqual(expect.any(Number));
    const rsiBefore = await rsiNow(app);

    const crossing = await crossMidnight(rig, '2026-12-02', lastTrade, firstTrade);
    await expect.poll(async () => (await legendOhlc(app)).date).toBe('2 Dec 2026');
    const fresh = await legendOhlc(app);
    expectOhlc(fresh.ohlc, { open: firstTrade, high: firstTrade, low: firstTrade, close: firstTrade, volume: 0 }, 'new 1D candle');
    await expect(app.headerPrice).toHaveText(money(firstTrade));
    await expect(app.headerChange).toHaveText('+0.00 (+0.00%)');
    const newDayLine = await expectCountdown(rig, '1D', /\(23:59:[0-5]\d left\)/);
    testInfo.annotations.push({ type: 'countdown after midnight', description: newDayLine });

    const tradeBuilt = await app.legendAt('2026-12-01');
    expectOhlc(tradeBuilt.ohlc, crossing.tradeBuilt, 'trade-built 1 Dec before the re-fetch answers');
    expect((await app.cacheInfo()).count).toBe(crossing.cacheBefore);

    await releaseRefetch(rig, crossing);
    await expect.poll(async () => round2((await app.legendAt('2026-12-01')).ohlc.close)).toBe(round2(crossing.refetched.close));
    const replaced = await app.legendAt('2026-12-01');
    expectOhlc(replaced.ohlc, crossing.refetched, 're-fetched 1 Dec');
    expect(replaced.ohlc.volume).toBeCloseTo(crossing.refetched.volume, 2);

    const up = round2(firstTrade + 200);
    await ws.pushTrade(up);
    await expect(app.headerPrice).toHaveText(money(up));
    await expect(app.headerChange).toHaveText(`+200.00 (+${((200 / firstTrade) * 100).toFixed(2)}%)`);
    const latest = await legendOhlc(app);
    expect(latest.date).toBe('2 Dec 2026');
    expectOhlc(latest.ohlc, { open: firstTrade, high: up, low: firstTrade, close: up, volume: 0 }, 'new 1D candle after a second trade');

    const rsiAfter = await expectRsiMoves(rig, round2(firstTrade * 0.7));
    const rsiState = await app.indicatorState('rsi');
    expect(rsiState.state).not.toBeNull();
    await expect(app.statusPill).toHaveAttribute('aria-label', 'Data status: Live');
    await shot('rollover-1d-after');

    await ws.pushTrade(up);
    await expect(app.headerPrice).toHaveText(money(up));
    expectSingleRefetch(sources, crossing.closedDay);
    testInfo.annotations.push({
      type: 'bitstamp requests',
      description: JSON.stringify(sources.requests({ source: 'bitstamp' }).map((entry) => [entry.kind, entry.start === null ? null : isoDay(entry.start), entry.limit, entry.mode])),
    });
    testInfo.annotations.push({ type: 'rsi', description: JSON.stringify({ rsiBefore, rsiAfter, rsiState }) });
    problems.expectNone();
  });
});

async function closedPeriodCheck(rig: Rig, timeframe: '1W' | '1M', periodDay: string, label: string): Promise<LegendReading> {
  const start = toUtcDay(periodDay);
  const end = timeframe === '1W' ? start + 7 * DAY_SECONDS : Date.UTC(new Date(start * 1000).getUTCFullYear(), new Date(start * 1000).getUTCMonth() + 1, 1) / 1000;
  const members = rig.sources.candles().filter((candle) => candle.time >= start && candle.time < end);
  const expected = aggregate(members);
  const reading = await rig.app.legendAt(periodDay);
  expect(reading.date).toBe(label);
  expectOhlc(reading.ohlc, expected, `closed ${label}`);
  expect(reading.ohlc.volume).toBeCloseTo(expected.volume, 1);
  return reading;
}

test.describe('DATA-2 and DATA-4 weekly rollover', () => {
  test.use({ clockTime: '2026-11-29T23:58:00Z' });

  test('Sun 29 Nov to Mon 30 Nov: a new weekly candle starts and the previous week closes with the re-fetched close', async ({ app, ws, sources, page, problems, shot }, testInfo) => {
    const rig = { app, ws, sources, page };
    const closedFixture = fixtureDay(toUtcDay('2026-11-29'));
    const lastTrade = round2(closedFixture.close + 155.5);
    const firstTrade = round2(lastTrade + 12.34);
    await openLive(rig, '1W', round2(closedFixture.close + 5));
    expect((await legendOhlc(app)).date).toBe('Week of 23 Nov 2026');
    await expectCountdown(rig, '1W', /\(00:0[0-2]:\d\d left\)/);
    for (const id of ['bmsb', 'sma-200w', 'pi-cycle', 'rsi', 'macd', 'mayer'] as const) expect(await app.isIndicatorOn(id)).toBe(true);

    const crossing = await crossMidnight(rig, '2026-11-30', lastTrade, firstTrade);
    await expect.poll(async () => (await legendOhlc(app)).date).toBe('Week of 30 Nov 2026');
    expectOhlc((await legendOhlc(app)).ohlc, { open: firstTrade, high: firstTrade, low: firstTrade, close: firstTrade, volume: 0 }, 'new weekly candle');
    const line = await expectCountdown(rig, '1W', /\(6d 23:59:[0-5]\d left\)/);
    testInfo.annotations.push({ type: 'countdown after midnight', description: line });

    await releaseRefetch(rig, crossing);
    const week = await closedPeriodCheck(rig, '1W', '2026-11-23', 'Week of 23 Nov 2026');
    expect(round2(week.ohlc.close)).toBe(round2(crossing.refetched.close));

    await expectRsiMoves(rig, round2(firstTrade * 1.5));
    expect((await legendOhlc(app)).date).toBe('Week of 30 Nov 2026');
    await app.setTimeframe('1D');
    expect((await legendOhlc(app)).date).toBe('30 Nov 2026');
    await shot('rollover-1w-after');
    expectSingleRefetch(sources, crossing.closedDay);
    problems.expectNone();
  });
});

test.describe('DATA-2 and DATA-4 monthly rollover', () => {
  test.use({ clockTime: '2026-11-30T23:58:00Z' });

  test('Mon 30 Nov to Tue 1 Dec: a new monthly candle starts and November closes with the re-fetched close', async ({ app, ws, sources, page, problems, shot }, testInfo) => {
    const rig = { app, ws, sources, page };
    const closedFixture = fixtureDay(toUtcDay('2026-11-30'));
    const lastTrade = round2(closedFixture.low - 99.99);
    const firstTrade = round2(lastTrade + 1.01);
    await openLive(rig, '1M', round2(closedFixture.close));
    expect((await legendOhlc(app)).date).toBe('Nov 2026');
    await expectCountdown(rig, '1M', /\(00:0[0-2]:\d\d left\)/);
    for (const id of ['sma-200w', 'two-year-ma', 'rsi', 'macd', 'mayer'] as const) expect(await app.isIndicatorOn(id)).toBe(true);

    const crossing = await crossMidnight(rig, '2026-12-01', lastTrade, firstTrade);
    await expect.poll(async () => (await legendOhlc(app)).date).toBe('Dec 2026');
    expectOhlc((await legendOhlc(app)).ohlc, { open: firstTrade, high: firstTrade, low: firstTrade, close: firstTrade, volume: 0 }, 'new monthly candle');
    const line = await expectCountdown(rig, '1M', /\(30d 23:59:[0-5]\d left\)/);
    testInfo.annotations.push({ type: 'countdown after midnight', description: line });

    await releaseRefetch(rig, crossing);
    const november = await closedPeriodCheck(rig, '1M', '2026-11-01', 'Nov 2026');
    expect(round2(november.ohlc.close)).toBe(round2(crossing.refetched.close));

    await expectRsiMoves(rig, round2(firstTrade * 2));
    await shot('rollover-1m-after');
    expectSingleRefetch(sources, crossing.closedDay);
    problems.expectNone();
  });
});

test.describe('DATA-2 and DATA-4 week and month at once', () => {
  test.use({ clockTime: '2026-05-31T23:58:00Z' });

  test('Sun 31 May to Mon 1 Jun: day, week and month all roll over', async ({ app, ws, sources, page, problems, shot }, testInfo) => {
    const rig = { app, ws, sources, page };
    const closedFixture = fixtureDay(toUtcDay('2026-05-31'));
    const lastTrade = round2(closedFixture.close - 66.6);
    const firstTrade = round2(lastTrade + 3.3);
    await openLive(rig, '1W', round2(closedFixture.close));
    expect((await legendOhlc(app)).date).toBe('Week of 25 May 2026');
    await app.setTimeframe('1M');
    expect((await legendOhlc(app)).date).toBe('May 2026');
    await app.setTimeframe('1W');

    const crossing = await crossMidnight(rig, '2026-06-01', lastTrade, firstTrade);
    await expect.poll(async () => (await legendOhlc(app)).date).toBe('Week of 1 Jun 2026');
    expectOhlc((await legendOhlc(app)).ohlc, { open: firstTrade, high: firstTrade, low: firstTrade, close: firstTrade, volume: 0 }, 'new weekly candle');
    const weekLine = await expectCountdown(rig, '1W', /\(6d 23:59:[0-5]\d left\)/);
    await app.setTimeframe('1M');
    expect((await legendOhlc(app)).date).toBe('Jun 2026');
    expectOhlc((await legendOhlc(app)).ohlc, { open: firstTrade, high: firstTrade, low: firstTrade, close: firstTrade, volume: 0 }, 'new monthly candle');
    const monthLine = await expectCountdown(rig, '1M', /\(29d 23:59:[0-5]\d left\)/);
    await app.setTimeframe('1D');
    expect((await legendOhlc(app)).date).toBe('1 Jun 2026');
    const dayLine = await expectCountdown(rig, '1D', /\(23:59:[0-5]\d left\)/);
    testInfo.annotations.push({ type: 'countdowns after midnight', description: JSON.stringify({ weekLine, monthLine, dayLine }) });

    await releaseRefetch(rig, crossing);
    expectOhlc((await app.legendAt('2026-05-31')).ohlc, crossing.refetched, 're-fetched 31 May');
    await app.setTimeframe('1W');
    const may25 = await closedPeriodCheck(rig, '1W', '2026-05-25', 'Week of 25 May 2026');
    expect(round2(may25.ohlc.close)).toBe(round2(crossing.refetched.close));
    await app.setTimeframe('1M');
    const may = await closedPeriodCheck(rig, '1M', '2026-05-01', 'May 2026');
    expect(round2(may.ohlc.close)).toBe(round2(crossing.refetched.close));

    await expectRsiMoves(rig, round2(firstTrade * 0.6));
    await shot('rollover-both-after');
    expectSingleRefetch(sources, crossing.closedDay);
    problems.expectNone();
  });
});

test.describe('DATA-4 rollover past the end of the fixture', () => {
  test.use({ clockTime: '2026-12-08T23:58:00Z' });

  test('Tue 8 Dec to Wed 9 Dec with the default indicators: the states keep updating with no reload', async ({ app, ws, sources, page, problems }) => {
    const rig = { app, ws, sources, page };
    const closedFixture = fixtureDay(toUtcDay('2026-12-08'));
    await openLive(rig, '1D', round2(closedFixture.close));
    const statesBefore = await Promise.all((['rsi', 'macd', 'sma-cross', 'sma-200w'] as const).map((id) => app.indicatorState(id)));
    expect(statesBefore.every((state) => state.state !== null)).toBe(true);
    const crossing = await crossMidnight(rig, '2026-12-09', round2(closedFixture.close + 20), round2(closedFixture.close + 25));
    await releaseRefetch(rig, crossing);
    await expect.poll(async () => (await legendOhlc(app)).date).toBe('9 Dec 2026');
    const before = (await app.tallies()).map((tally) => tally.counts);
    await ws.pushTrade(round2(closedFixture.close * 3));
    await expect.poll(async () => (await app.indicatorState('rsi')).state).toBe('bullish');
    await expect.poll(async () => JSON.stringify((await app.tallies()).map((tally) => tally.counts))).not.toBe(JSON.stringify(before));
    await ws.pushTrade(round2(closedFixture.close * 0.3));
    await expect.poll(async () => (await app.indicatorState('rsi')).state).toBe('bearish');
    expectSingleRefetch(sources, crossing.closedDay);
    problems.expectNone();
  });
});
