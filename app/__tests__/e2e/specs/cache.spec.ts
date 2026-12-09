import { writeFileSync } from 'node:fs';
import { PREFERENCE_KEYS, type AppPage, type IndicatorId, type LegendReading, type ScaleLabel, type Timeframe } from '../support/app.ts';
import { breakIndexedDb, cacheDigest, corruptCache, pixelDiff, priceAxisStart, stableShot, type CacheCorruption, type IndexedDbBreak, type PixelDiff } from '../support/cache-tools.ts';
import { fixtureCandles, lastFixtureCandle, toUtcDay, type Candle } from '../support/fixture-data.ts';
import type { Sources } from '../support/sources.ts';
import { EXPECTED_FAILURE_NOISE, expect, test } from '../support/test.ts';

const FIRST_PAGE_START = 1_313_625_600;
const CLOSED_COUNT = fixtureCandles().length - 1;
const DAILY_DATES = ['2011-08-19', '2014-02-25', '2017-12-17', '2021-11-10', '2026-11-02'];
const WEEKLY_DATE = '2020-03-12';
const MONTHLY_DATE = '2017-12-05';
const WARM_LOADS = 10;

const DEFAULT_SCALE: Record<Timeframe, ScaleLabel> = { '1D': 'Linear', '1W': 'Log', '1M': 'Log' };

const DEFAULT_ON: Record<Timeframe, IndicatorId[]> = {
  '1D': ['sma-cross', 'bollinger', 'sma-200w', 'halving', 'volume', 'rsi', 'macd'],
  '1W': ['bmsb', 'sma-200w', 'pi-cycle', 'halving', 'rsi', 'macd', 'mayer'],
  '1M': ['sma-200w', 'two-year-ma', 'halving', 'rsi', 'macd', 'mayer'],
};

const ALL_PREFERENCE_KEYS = [
  PREFERENCE_KEYS.timeframe,
  ...(['1D', '1W', '1M'] as const).flatMap((tf) => [PREFERENCE_KEYS.priceScale(tf), PREFERENCE_KEYS.indicators(tf)]),
];

interface Reading {
  date: string;
  ohlc: LegendReading['ohlc'];
  lines: string[];
}

function fixtureDay(day: string): Candle {
  const candle = fixtureCandles().find((entry) => entry.time === toUtcDay(day));
  if (!candle) throw new Error(`No fixture candle on ${day}`);
  return candle;
}

function toReading(legend: LegendReading): Reading {
  return { date: legend.date, ohlc: legend.ohlc, lines: legend.lines.map((line) => line.text) };
}

async function readChart(app: AppPage): Promise<Record<string, Reading>> {
  const readings: Record<string, Reading> = {};
  if ((await app.timeframe()) !== '1D') await app.setTimeframe('1D');
  for (const day of DAILY_DATES) {
    const legend = await app.legendAt(day);
    const candle = fixtureDay(day);
    expect(legend.time, `1D legend date for ${day}`).toBe(candle.time);
    expect(legend.ohlc.open).toBeCloseTo(candle.open, 2);
    expect(legend.ohlc.high).toBeCloseTo(candle.high, 2);
    expect(legend.ohlc.low).toBeCloseTo(candle.low, 2);
    expect(legend.ohlc.close).toBeCloseTo(candle.close, 2);
    readings[`1D ${day}`] = toReading(legend);
  }
  await app.setTimeframe('1W');
  readings[`1W ${WEEKLY_DATE}`] = toReading(await app.legendAt(WEEKLY_DATE));
  await app.setTimeframe('1M');
  readings[`1M ${MONTHLY_DATE}`] = toReading(await app.legendAt(MONTHLY_DATE));
  await app.setTimeframe('1D');
  await app.moveMouseAway();
  return readings;
}

async function waitForFullCache(app: AppPage): Promise<void> {
  await expect.poll(async () => (await app.cacheInfo()).count, { timeout: 20_000 }).toBe(CLOSED_COUNT);
}

function bitstampLog(sources: Sources) {
  return sources.requests({ source: 'bitstamp' }).map((entry) => ({ kind: entry.kind, start: entry.start, limit: entry.limit }));
}

async function expectIndicatorDefaults(app: AppPage, timeframe: Timeframe, overrides: Partial<Record<IndicatorId, boolean>> = {}): Promise<void> {
  const ids = await app.indicatorIds();
  const actual: Record<string, boolean> = {};
  const expected: Record<string, boolean> = {};
  for (const id of ids as IndicatorId[]) {
    actual[id] = await app.isIndicatorOn(id);
    expected[id] = overrides[id] ?? DEFAULT_ON[timeframe].includes(id);
  }
  expect(actual, `indicator toggles on ${timeframe}`).toEqual(expected);
}

async function expectAllDefaults(app: AppPage, indicatorOverrides: Partial<Record<Timeframe, Partial<Record<IndicatorId, boolean>>>> = {}): Promise<void> {
  expect(await app.timeframe()).toBe('1D');
  for (const timeframe of ['1D', '1W', '1M'] as const) {
    if ((await app.timeframe()) !== timeframe) await app.setTimeframe(timeframe);
    expect(await app.scale(), `price scale on ${timeframe}`).toBe(DEFAULT_SCALE[timeframe]);
    await expectIndicatorDefaults(app, timeframe, indicatorOverrides[timeframe]);
  }
}

test.describe('DATA-3 cache rebuild', () => {
  test('clearing the site data rebuilds the full history and the same chart', async ({ app, sources, problems, page }, testInfo) => {
    await app.goto();
    await waitForFullCache(app);
    const firstLoad = bitstampLog(sources).filter((entry) => entry.kind === 'history-page');
    expect(firstLoad).toHaveLength(6);
    expect(firstLoad.map((entry) => entry.start).sort((a, b) => (a ?? 0) - (b ?? 0))[0]).toBe(FIRST_PAGE_START);
    const before = await cacheDigest(app);
    expect(before).toMatchObject({ present: true, version: 1, count: CLOSED_COUNT });
    expect(before.first?.time).toBe(FIRST_PAGE_START);
    expect(before.last?.time).toBe(lastFixtureCandle().time - 86_400);

    await app.moveMouseAway();
    const shotBefore = await stableShot(app.chart);
    writeFileSync(testInfo.outputPath('chart-before-clear.png'), shotBefore);
    const readingsBefore = await readChart(app);

    await app.clearSiteData();
    expect((await app.cacheInfo()).present).toBe(false);
    expect(await app.preferencesRaw()).toEqual({});
    sources.clearLog();
    await app.reload();
    await waitForFullCache(app);

    const rebuild = bitstampLog(sources).filter((entry) => entry.kind === 'history-page');
    expect(rebuild, JSON.stringify(bitstampLog(sources))).toHaveLength(6);
    expect(rebuild.map((entry) => entry.start).sort((a, b) => (a ?? 0) - (b ?? 0))[0]).toBe(FIRST_PAGE_START);
    const after = await cacheDigest(app);
    expect(after).toMatchObject({ present: true, version: 1, count: CLOSED_COUNT, length: CLOSED_COUNT * 6, sha256: before.sha256 });
    expect(after.first).toEqual(before.first);
    expect(after.last).toEqual(before.last);
    expect(Number(after.writtenAt)).toBeGreaterThan(Number(before.writtenAt));

    await app.moveMouseAway();
    const shotAfter = await stableShot(app.chart);
    writeFileSync(testInfo.outputPath('chart-after-rebuild.png'), shotAfter);
    const diff = await pixelDiff(page, shotBefore, shotAfter);
    testInfo.annotations.push({ type: 'screenshot-diff', description: `${shotBefore.equals(shotAfter) ? 'byte-identical' : 'bytes differ'}; ${JSON.stringify(diff)}` });
    expect(diff.sameSize).toBe(true);
    expect(diff.differing).toBe(0);

    const readingsAfter = await readChart(app);
    expect(readingsAfter).toEqual(readingsBefore);
    testInfo.annotations.push({ type: 'cache', description: JSON.stringify({ before, after }) });
    problems.expectNone();
  });

  test('a warm load fetches only from the last cached day and shows the same chart', async ({ app, sources, problems, page }, testInfo) => {
    test.setTimeout(300_000);
    await app.goto();
    await waitForFullCache(app);
    const cold = await cacheDigest(app);
    await app.moveMouseAway();
    const shotCold = await stableShot(app.chart);
    writeFileSync(testInfo.outputPath('chart-cold.png'), shotCold);
    const readingsCold = await readChart(app);

    const lastCached = lastFixtureCandle().time - 86_400;
    const axisX = await priceAxisStart(page);
    const warmDiffs: { load: number; axisX: number; plot: PixelDiff; axis: PixelDiff }[] = [];
    let previousWrite = Number(cold.writtenAt);
    for (let load = 1; load <= WARM_LOADS; load += 1) {
      sources.clearLog();
      await app.reload();
      await expect.poll(() => sources.requests({ source: 'bitstamp', kind: 'history-page' }).length).toBe(1);
      const warmLog = bitstampLog(sources);
      expect(warmLog, `warm load ${load} requests`).toEqual([{ kind: 'history-page', start: lastCached, limit: 1000 }]);
      await expect.poll(async () => Number((await cacheDigest(app)).writtenAt)).toBeGreaterThan(previousWrite);
      const digest = await cacheDigest(app);
      expect(digest.sha256).toBe(cold.sha256);
      previousWrite = Number(digest.writtenAt);

      await app.moveMouseAway();
      const shotWarm = await stableShot(app.chart);
      writeFileSync(testInfo.outputPath(`chart-warm-${load}.png`), shotWarm);
      const warmAxisX = await priceAxisStart(page);
      const plot = await pixelDiff(page, shotCold, shotWarm, { toX: axisX });
      const axis = await pixelDiff(page, shotCold, shotWarm, { fromX: axisX });
      warmDiffs.push({ load, axisX: warmAxisX, plot, axis });
    }
    testInfo.annotations.push({ type: 'screenshot-diff', description: JSON.stringify({ coldAxisX: axisX, warmDiffs }) });
    console.log(`[A1] cold axisX ${axisX}; warm loads: ${warmDiffs.map((entry) => `#${entry.load} axisX ${entry.axisX} plot ${entry.plot.differing} axis ${entry.axis.differing}`).join('; ')}`);
    expect(warmDiffs.map((entry) => ({ load: entry.load, axisX: entry.axisX, sameSize: entry.plot.sameSize }))).toEqual(
      warmDiffs.map((entry) => ({ load: entry.load, axisX, sameSize: true })),
    );
    expect(
      warmDiffs.filter((entry) => entry.plot.differing !== 0).map((entry) => `warm load ${entry.load}: ${entry.plot.differing} px in ${JSON.stringify(entry.plot.box)}`),
      'plot area and lower panes, left of the price axis',
    ).toEqual([]);
    expect(
      warmDiffs.filter((entry) => entry.axis.differing !== 0).map((entry) => `warm load ${entry.load}: ${entry.axis.differing} px in ${JSON.stringify(entry.axis.box)}`),
      'price-axis column, cold load against each warm load',
    ).toEqual([]);
    expect(await readChart(app)).toEqual(readingsCold);
    expect(sources.requests({ source: 'bitstamp' })).toHaveLength(1);

    const original = fixtureDay('2026-12-07');
    const cents = (value: number) => Math.round(value * 100) / 100;
    const revised = { ...original, high: cents(original.high + 321.09), low: cents(original.low - 123.45), close: cents(original.close + 77.77), volume: original.volume + 4.5 };
    sources.overrideCandle(revised);
    sources.clearLog();
    await app.reload();
    await expect.poll(async () => (await cacheDigest(app)).last?.close).toBeCloseTo(revised.close, 6);
    expect(bitstampLog(sources)).toEqual([{ kind: 'history-page', start: lastCached, limit: 1000 }]);
    const replaced = await cacheDigest(app);
    expect(replaced.count).toBe(CLOSED_COUNT);
    expect(replaced.last).toMatchObject({ time: revised.time, high: revised.high, low: revised.low, close: revised.close });
    const legend = await app.legendAt('2026-12-07');
    expect(legend.ohlc.high).toBeCloseTo(revised.high, 2);
    expect(legend.ohlc.low).toBeCloseTo(revised.low, 2);
    expect(legend.ohlc.close).toBeCloseTo(revised.close, 2);
    problems.expectNone();
  });
});

test.describe('DATA-3 corrupt or missing cache', () => {
  const cases: { name: string; corruption: CacheCorruption }[] = [
    { name: 'a string instead of a record', corruption: { kind: 'value', value: 'garbage' } },
    { name: 'an object of the wrong shape', corruption: { kind: 'value', value: { candles: [1, 2, 3], when: 'yesterday' } } },
    { name: 'version 2', corruption: { kind: 'version', version: 2 } },
    { name: 'version "1" as a string', corruption: { kind: 'version', version: '1' } },
    { name: 'data truncated mid-candle', corruption: { kind: 'drop-values', drop: 3 } },
    { name: 'data as a plain array', corruption: { kind: 'not-a-float-array' } },
    { name: 'a NaN close', corruption: { kind: 'nan-at', index: 100 } },
    { name: 'two candles out of order', corruption: { kind: 'swap-candles', index: 200 } },
  ];

  for (const { name, corruption } of cases) {
    test(`a cache record with ${name} is ignored and rebuilt from the source`, async ({ app, sources, problems }, testInfo) => {
      await app.goto();
      await waitForFullCache(app);
      const clean = await cacheDigest(app);
      await corruptCache(app, corruption);
      const corrupt = await cacheDigest(app);
      expect(JSON.stringify(corrupt)).not.toBe(JSON.stringify(clean));
      sources.clearLog();
      await app.reload();
      await expect
        .poll(async () => {
          const digest = await cacheDigest(app);
          return digest.version === 1 && digest.sha256 === clean.sha256 && Number(digest.writtenAt) > Number(clean.writtenAt);
        }, { timeout: 20_000 })
        .toBe(true);
      const pages = bitstampLog(sources).filter((entry) => entry.kind === 'history-page');
      testInfo.annotations.push({ type: 'requests after corruption', description: JSON.stringify(bitstampLog(sources)) });
      expect(pages).toHaveLength(6);
      expect(Math.min(...pages.map((entry) => entry.start ?? Infinity))).toBe(FIRST_PAGE_START);
      expect(await cacheDigest(app)).toMatchObject({ version: 1, count: CLOSED_COUNT });
      const legend = await app.legendAt('2014-02-25');
      expect(legend.ohlc.close).toBeCloseTo(fixtureDay('2014-02-25').close, 2);
      problems.expectNone();
    });
  }

  test('a cache more than 1000 days behind is completed in as many pages as it needs', async ({ app, sources, problems }, testInfo) => {
    await app.goto();
    await waitForFullCache(app);
    const clean = await cacheDigest(app);
    await corruptCache(app, { kind: 'keep-candles', count: 1000 });
    expect((await cacheDigest(app)).count).toBe(1000);
    sources.clearLog();
    await app.reload();
    await expect
      .poll(async () => {
        const digest = await cacheDigest(app);
        return digest.sha256 === clean.sha256 && Number(digest.writtenAt) > Number(clean.writtenAt);
      }, { timeout: 20_000 })
      .toBe(true);
    const pages = bitstampLog(sources).filter((entry) => entry.kind === 'history-page');
    testInfo.annotations.push({ type: 'requests', description: JSON.stringify(bitstampLog(sources)) });
    const resumeFrom = fixtureCandles()[999]?.time ?? Number.NaN;
    expect(Math.min(...pages.map((entry) => entry.start ?? Infinity))).toBe(resumeFrom);
    expect(pages).toHaveLength(Math.ceil((fixtureCandles().length - 999) / 1000));
    const legend = await app.legendAt('2017-12-17');
    expect(legend.ohlc.close).toBeCloseTo(fixtureDay('2017-12-17').close, 2);
    problems.expectNone();
  });

  const breaks: IndexedDbBreak[] = ['missing', 'open-throws', 'open-error', 'read-throws'];
  for (const mode of breaks) {
    test(`with IndexedDB ${mode} the app loads from the network and keeps working`, async ({ app, sources, ws, page, problems }, testInfo) => {
      await breakIndexedDb(page, mode);
      await app.goto();
      expect(sources.requests({ source: 'bitstamp', kind: 'history-page' })).toHaveLength(6);
      const latest = await app.legend();
      expect(latest.date).toBe('8 Dec 2026');
      expect(latest.ohlc.close).toBeCloseTo(lastFixtureCandle().close, 2);
      expect((await app.legendAt('2017-12-17')).ohlc.close).toBeCloseTo(fixtureDay('2017-12-17').close, 2);
      await ws.waitForSubscription();
      await ws.pushTrade(48_321.5);
      await app.waitForStatus('Live');
      await expect(app.headerPrice).toHaveText('48,321.50');

      sources.clearLog();
      await app.reload();
      expect(sources.requests({ source: 'bitstamp', kind: 'history-page' })).toHaveLength(6);
      expect((await app.legend()).date).toBe('8 Dec 2026');
      await expect(app.chartError).toHaveCount(0);
      testInfo.annotations.push({ type: 'warnings', description: JSON.stringify(problems.warnings().map((entry) => entry.text)) });
      expect(problems.warnings().some((entry) => entry.text.includes('[Candles] browser cache could not be read'))).toBe(true);
      problems.expectNone({ ignore: EXPECTED_FAILURE_NOISE });
    });
  }
});

test.describe('CHART-2, CHART-3, IND-1 corrupt preferences', () => {
  const rounds: { name: string; values: Record<string, string> }[] = [
    {
      name: 'unparseable JSON',
      values: Object.fromEntries(ALL_PREFERENCE_KEYS.map((key) => [key, '{'])),
    },
    {
      name: 'unknown values',
      values: {
        [PREFERENCE_KEYS.timeframe]: '"2D"',
        [PREFERENCE_KEYS.priceScale('1D')]: '"log10"',
        [PREFERENCE_KEYS.priceScale('1W')]: '"Linear"',
        [PREFERENCE_KEYS.priceScale('1M')]: '"cubic"',
        [PREFERENCE_KEYS.indicators('1D')]: '"rsi"',
        [PREFERENCE_KEYS.indicators('1W')]: '[true,false,true]',
        [PREFERENCE_KEYS.indicators('1M')]: '"{}"',
      },
    },
    {
      name: 'wrong types',
      values: {
        [PREFERENCE_KEYS.timeframe]: '42',
        [PREFERENCE_KEYS.priceScale('1D')]: 'null',
        [PREFERENCE_KEYS.priceScale('1W')]: 'true',
        [PREFERENCE_KEYS.priceScale('1M')]: '{"scale":"linear"}',
        [PREFERENCE_KEYS.indicators('1D')]: '42',
        [PREFERENCE_KEYS.indicators('1W')]: 'null',
        [PREFERENCE_KEYS.indicators('1M')]: 'true',
      },
    },
    {
      name: 'a timeframe in the wrong case and empty strings',
      values: {
        [PREFERENCE_KEYS.timeframe]: '"1w"',
        [PREFERENCE_KEYS.priceScale('1D')]: '',
        [PREFERENCE_KEYS.priceScale('1W')]: '""',
        [PREFERENCE_KEYS.priceScale('1M')]: '"LOG"',
        [PREFERENCE_KEYS.indicators('1D')]: '',
        [PREFERENCE_KEYS.indicators('1W')]: '{}',
        [PREFERENCE_KEYS.indicators('1M')]: '{"unknown-indicator":true,"rsi":"no","macd":0}',
      },
    },
  ];

  for (const round of rounds) {
    test(`${round.name} fall back to the defaults with no error`, async ({ app, problems }) => {
      await app.goto();
      await app.setPreferencesRaw(round.values);
      await app.reload();
      await expectAllDefaults(app);
      await expect(app.chartError).toHaveCount(0);
      problems.expectNone();
    });
  }

  test('valid entries in a partly valid indicator object are kept', async ({ app, problems }) => {
    await app.goto();
    await app.setPreferencesRaw({
      [PREFERENCE_KEYS.indicators('1D')]: JSON.stringify({ rsi: 'yes', macd: false, bogus: true, volume: 1, atr: true, bollinger: null, halving: false }),
      [PREFERENCE_KEYS.indicators('1W')]: JSON.stringify({ 'pi-cycle': false, mayer: 'false', 'stoch-rsi': true, '__proto__': true }),
    });
    await app.reload();
    await expectAllDefaults(app, {
      '1D': { macd: false, atr: true, halving: false },
      '1W': { 'pi-cycle': false, 'stoch-rsi': true },
    });
    problems.expectNone();
  });

  test('saved toggles asking for more than four panes keep the first four in the fixed order', async ({ app, problems }) => {
    await app.goto();
    await app.setPreferencesRaw({
      [PREFERENCE_KEYS.indicators('1D')]: JSON.stringify({ volume: true, rsi: true, macd: true, 'stoch-rsi': true, mayer: true, atr: true, obv: true }),
    });
    await app.reload();
    await expectIndicatorDefaults(app, '1D', { 'stoch-rsi': true, mayer: false, atr: false, obv: false });
    problems.expectNone();
  });

  test('a change is saved correctly over a corrupt value and survives a reload', async ({ app, problems }) => {
    await app.goto();
    await app.setPreferencesRaw({
      [PREFERENCE_KEYS.timeframe]: '{',
      [PREFERENCE_KEYS.priceScale('1W')]: '"cubic"',
      [PREFERENCE_KEYS.indicators('1W')]: '[1,2]',
      [PREFERENCE_KEYS.indicators('1M')]: '{',
    });
    await app.reload();
    expect(await app.timeframe()).toBe('1D');
    await app.setTimeframe('1W');
    expect(await app.scale()).toBe('Log');
    await app.setScale('Linear');
    await app.setIndicator('atr', true);
    await app.setIndicator('pi-cycle', false);

    const saved = await app.preferencesRaw();
    expect(saved[PREFERENCE_KEYS.timeframe]).toBe('"1W"');
    expect(saved[PREFERENCE_KEYS.priceScale('1W')]).toBe('"linear"');
    const toggles = JSON.parse(saved[PREFERENCE_KEYS.indicators('1W')] ?? 'null') as Record<string, unknown>;
    expect(toggles).toMatchObject({ atr: true, 'pi-cycle': false, bmsb: true, rsi: true });
    expect(Object.values(toggles).every((value) => typeof value === 'boolean')).toBe(true);
    expect(saved[PREFERENCE_KEYS.indicators('1M')]).toBe('{');

    await app.reload();
    expect(await app.timeframe()).toBe('1W');
    expect(await app.scale()).toBe('Linear');
    await expectIndicatorDefaults(app, '1W', { atr: true, 'pi-cycle': false });
    await app.setTimeframe('1M');
    expect(await app.scale()).toBe('Log');
    await expectIndicatorDefaults(app, '1M');
    await app.setTimeframe('1D');
    expect(await app.scale()).toBe('Linear');
    await expectIndicatorDefaults(app, '1D');
    problems.expectNone();
  });
});
