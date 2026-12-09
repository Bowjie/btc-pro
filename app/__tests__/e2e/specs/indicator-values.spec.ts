import type { LegendReading, Timeframe } from '../support/app.ts';
import { FIXTURE_CAPTURED_AT, DAY_SECONDS, fixtureCandles, isoDay, toUtcDay, toUtcSeconds } from '../support/fixture-data.ts';
import { ind2Reference, type ReferenceKey, type ReferenceSet } from '../support/reference-ind2.ts';
import { libraryReference } from '../support/reference-library.ts';
import { buildReferenceWeeks, type ReferenceWeek } from '../support/reference-weekly.ts';
import { expect, test } from '../support/test.ts';

interface LegendSlot {
  key: ReferenceKey;
  indicator: string;
  line: string;
  name: string;
  label: string | null;
}

interface Comparison {
  timeframe: Timeframe;
  bar: string;
  indicator: string;
  line: string;
  source: string;
  appText: string | null;
  app: number | null;
  ind2: number | null;
  library: number | null;
  diffInd2: number | null;
  diffLibrary: number | null;
  boundary: boolean;
  pass: boolean;
}

const SLOTS: readonly LegendSlot[] = [
  { key: 'rsi', indicator: 'RSI 14', line: 'RSI', name: 'RSI 14', label: null },
  { key: 'macd', indicator: 'MACD 12/26/9', line: 'MACD', name: 'MACD 12 26 9', label: null },
  { key: 'signal', indicator: 'MACD 12/26/9', line: 'signal', name: 'MACD 12 26 9', label: 'signal' },
  { key: 'histogram', indicator: 'MACD 12/26/9', line: 'histogram', name: 'MACD 12 26 9', label: 'histogram' },
  { key: 'sma50', indicator: 'SMA cross', line: '50d', name: '50/200-day SMA cross', label: '50d' },
  { key: 'sma200', indicator: 'SMA cross', line: '200d', name: '50/200-day SMA cross', label: '200d' },
  { key: 'bbUpper', indicator: 'Bollinger 20/2', line: 'upper', name: 'Bollinger Bands', label: 'upper' },
  { key: 'bbMiddle', indicator: 'Bollinger 20/2', line: 'middle', name: 'Bollinger Bands', label: 'middle' },
  { key: 'bbLower', indicator: 'Bollinger 20/2', line: 'lower', name: 'Bollinger Bands', label: 'lower' },
];

const DAILY_DEFINED: ReadonlySet<ReferenceKey> = new Set<ReferenceKey>(['sma50', 'sma200']);

const DAILY_BARS = ['2013-11-18', '2016-01-15', '2019-10-25', '2022-06-13', '2025-08-20'] as const;
const WEEKLY_BARS = ['2018-02-05', '2024-08-05'] as const;
const WARM_UP_FLOOR = { '1D': 300, '1W': 300 } as const;

const NOW = toUtcSeconds(FIXTURE_CAPTURED_AT);
const daily = fixtureCandles();
const dailyCloses = daily.map((candle) => candle.close);
const dailyIndex = new Map(daily.map((candle, index) => [candle.time, index]));
const dailyInd2 = ind2Reference(dailyCloses);
const dailyLibrary = libraryReference(dailyCloses);
const weeks = buildReferenceWeeks(daily, NOW);
const weeklyCloses = weeks.map((week) => week.close);
const weekIndex = new Map(weeks.map((week, index) => [week.start, index]));
const weeklyInd2 = ind2Reference(weeklyCloses);
const weeklyLibrary = libraryReference(weeklyCloses);

function at(set: ReferenceSet, key: ReferenceKey, index: number): number | null {
  return set[key][index] ?? null;
}

function onHalfCent(value: number): boolean {
  const cents = value * 100;
  return Math.abs(cents - Math.floor(cents) - 0.5) * 0.01 <= 1e-9;
}

function agrees(app: number | null, reference: number | null, boundary: boolean): boolean {
  if (app === null || reference === null) return false;
  return Math.abs(app - reference) <= (boundary ? 0.01 : 0.005) + 1e-9;
}

function readSlot(reading: LegendReading, slot: LegendSlot): { text: string | null; value: number | null } {
  const line = reading.line(slot.name);
  const item = line?.values.find((candidate) => candidate.label === slot.label);
  return { text: item?.text ?? null, value: item?.value ?? null };
}

function compare(
  timeframe: Timeframe,
  bar: string,
  reading: LegendReading,
  slot: LegendSlot,
  source: string,
  ind2: number | null,
  library: number | null,
): Comparison {
  const { text, value } = readSlot(reading, slot);
  const boundary = ind2 !== null && onHalfCent(ind2);
  return {
    timeframe,
    bar,
    indicator: slot.indicator,
    line: slot.line,
    source,
    appText: text,
    app: value,
    ind2,
    library,
    diffInd2: value === null || ind2 === null ? null : value - ind2,
    diffLibrary: value === null || library === null ? null : value - library,
    boundary,
    pass: agrees(value, ind2, boundary) && agrees(value, library, library !== null && onHalfCent(library)),
  };
}

function formatRows(rows: readonly Comparison[]): string {
  const cell = (value: number | null, digits: number) => (value === null ? '—' : value.toFixed(digits));
  return rows
    .map((row) =>
      [
        row.timeframe,
        row.bar,
        row.indicator,
        row.line,
        row.source,
        row.appText ?? '—',
        cell(row.ind2, 6),
        cell(row.library, 6),
        cell(row.diffInd2, 6),
        cell(row.diffLibrary, 6),
        row.boundary ? 'boundary' : '',
        row.pass ? 'PASS' : 'FAIL',
      ].join(' | '),
    )
    .join('\n');
}

async function report(rows: readonly Comparison[], name: string): Promise<void> {
  console.log(`${name}\ntimeframe | bar | indicator | line | reference candles | app | IND-2 ref | trading-signals | app-IND2 | app-lib | note | result\n${formatRows(rows)}`);
  await test.info().attach(`${name}.json`, { body: JSON.stringify(rows, null, 2), contentType: 'application/json' });
}

function sundayOf(week: ReferenceWeek): number {
  return week.start + 6 * DAY_SECONDS;
}

test.describe('indicator values against an independent calculation', () => {
  test('the reference reproduces the documented warm-ups and weekly candles', ({ problems }) => {
    const firstDay = (set: ReferenceSet, key: ReferenceKey) => isoDay(daily[set[key].findIndex((value) => value !== null)]?.time ?? Number.NaN);
    const firstWeek = (set: ReferenceSet, key: ReferenceKey) => isoDay(weeks[set[key].findIndex((value) => value !== null)]?.start ?? Number.NaN);
    expect(weeks).toHaveLength(800);
    expect(isoDay(weeks[0]?.start ?? 0)).toBe('2011-08-15');
    expect(weeks[0]?.days).toBe(4);
    expect(weeks.filter((week) => !week.closed).map((week) => isoDay(week.start))).toEqual(['2026-12-07']);
    expect(firstDay(dailyInd2, 'rsi')).toBe('2011-09-01');
    expect(firstDay(dailyInd2, 'signal')).toBe('2011-09-20');
    expect(firstDay(dailyInd2, 'bbMiddle')).toBe('2011-09-06');
    expect(firstDay(dailyInd2, 'sma50')).toBe('2011-10-06');
    expect(firstDay(dailyInd2, 'sma200')).toBe('2012-03-04');
    expect(firstWeek(weeklyInd2, 'rsi')).toBe('2011-11-21');
    expect(firstWeek(weeklyInd2, 'signal')).toBe('2012-04-02');
    expect(firstWeek(weeklyInd2, 'bbMiddle')).toBe('2011-12-26');

    const gap = (ind2: ReferenceSet, library: ReferenceSet, key: ReferenceKey, from: number, to: number) => {
      let max = 0;
      for (let index = from; index < to; index += 1) {
        const a = ind2[key][index];
        const b = library[key][index];
        if (a !== null && a !== undefined && b !== null && b !== undefined) max = Math.max(max, Math.abs(a - b));
      }
      return max;
    };
    const lines: string[] = [];
    for (const [timeframe, ind2, library, count] of [
      ['1D', dailyInd2, dailyLibrary, daily.length],
      ['1W', weeklyInd2, weeklyLibrary, weeks.length],
    ] as const) {
      for (const slot of SLOTS) {
        const early = gap(ind2, library, slot.key, 0, WARM_UP_FLOOR[timeframe]);
        const late = gap(ind2, library, slot.key, WARM_UP_FLOOR[timeframe], count);
        const libraryFirst = library[slot.key].findIndex((value) => value !== null) + 1;
        const ind2First = ind2[slot.key].findIndex((value) => value !== null) + 1;
        lines.push(`${timeframe} ${slot.indicator} ${slot.line}: first value IND-2 #${ind2First}, trading-signals #${libraryFirst}; max |lib - IND-2| before #${WARM_UP_FLOOR[timeframe]} ${early.toExponential(3)}, after ${late.toExponential(3)}`);
        expect(late, `${timeframe} ${slot.key} library and IND-2 agree after warm-up`).toBeLessThan(1e-6);
      }
    }
    console.log(`Library conventions against IND-2\n${lines.join('\n')}`);
    problems.expectNone();
  });

  test('1D: five closed daily bars match RSI, MACD, SMA 50/200 and Bollinger', async ({ app, shot, problems }) => {
    test.setTimeout(240_000);
    await app.goto();
    expect(await app.timeframe()).toBe('1D');
    for (const id of ['sma-cross', 'bollinger', 'rsi', 'macd'] as const) expect(await app.isIndicatorOn(id), `${id} is on by default on 1D`).toBe(true);

    const rows: Comparison[] = [];
    for (const day of DAILY_BARS) {
      const time = toUtcDay(day);
      const index = dailyIndex.get(time);
      expect(index, `${day} is in the fixture`).toBeDefined();
      if (index === undefined) continue;
      expect(index, `${day} is past every warm-up`).toBeGreaterThanOrEqual(WARM_UP_FLOOR['1D']);
      expect(time + DAY_SECONDS, `${day} is closed`).toBeLessThanOrEqual(NOW);
      const reading = await app.legendAt(day);
      expect(reading.time).toBe(time);
      expect(reading.ohlc.close).toBeCloseTo(daily[index]?.close ?? Number.NaN, 2);
      for (const slot of SLOTS) rows.push(compare('1D', day, reading, slot, 'daily', at(dailyInd2, slot.key, index), at(dailyLibrary, slot.key, index)));
      await shot(`1d-${day}`);
    }
    await report(rows, '1D comparisons');
    expect(rows).toHaveLength(DAILY_BARS.length * SLOTS.length);
    expect(rows.filter((row) => !row.pass), formatRows(rows.filter((row) => !row.pass))).toEqual([]);
    problems.expectNone();
  });

  test('1W: two closed weekly bars match native and daily-defined values, and the Sunday cross-check holds', async ({ app, shot, problems }) => {
    test.setTimeout(240_000);
    await app.goto();
    await app.setTimeframe('1W');
    await app.setIndicator('sma-cross', true);
    await app.setIndicator('bollinger', true);
    for (const id of ['rsi', 'macd'] as const) expect(await app.isIndicatorOn(id), `${id} is on by default on 1W`).toBe(true);

    const rows: Comparison[] = [];
    const weeklySma: Record<string, LegendReading> = {};
    for (const monday of WEEKLY_BARS) {
      const start = toUtcDay(monday);
      const index = weekIndex.get(start);
      expect(index, `week of ${monday} is built`).toBeDefined();
      if (index === undefined) continue;
      const week = weeks[index] as ReferenceWeek;
      expect(index, `week of ${monday} is past every warm-up`).toBeGreaterThanOrEqual(WARM_UP_FLOOR['1W']);
      expect(week.closed, `week of ${monday} is closed`).toBe(true);
      expect(week.days).toBe(7);
      expect(week.lastDay).toBe(sundayOf(week));
      const sundayIndex = dailyIndex.get(week.lastDay);
      expect(sundayIndex).toBeDefined();
      if (sundayIndex === undefined) continue;

      const reading = await app.legendAt(monday);
      expect(reading.time).toBe(start);
      expect(reading.date).toMatch(/^Week of /);
      expect(reading.ohlc.open).toBeCloseTo(week.open, 2);
      expect(reading.ohlc.high).toBeCloseTo(week.high, 2);
      expect(reading.ohlc.low).toBeCloseTo(week.low, 2);
      expect(reading.ohlc.close).toBeCloseTo(week.close, 2);
      for (const slot of SLOTS) {
        if (DAILY_DEFINED.has(slot.key)) {
          rows.push(compare('1W', `week of ${monday}`, reading, slot, `daily @ ${isoDay(week.lastDay)}`, at(dailyInd2, slot.key, sundayIndex), at(dailyLibrary, slot.key, sundayIndex)));
        } else {
          rows.push(compare('1W', `week of ${monday}`, reading, slot, 'weekly', at(weeklyInd2, slot.key, index), at(weeklyLibrary, slot.key, index)));
        }
      }
      weeklySma[monday] = reading;
      await shot(`1w-${monday}`);
    }

    await app.setTimeframe('1D');
    const crossCheck: string[] = [];
    const crossFailures: string[] = [];
    for (const monday of WEEKLY_BARS) {
      const weekly = weeklySma[monday];
      if (!weekly) continue;
      const sunday = isoDay(toUtcDay(monday) + 6 * DAY_SECONDS);
      const reading = await app.legendAt(sunday);
      expect(reading.time).toBe(toUtcDay(sunday));
      for (const slot of SLOTS.filter((candidate) => DAILY_DEFINED.has(candidate.key))) {
        const onWeek = readSlot(weekly, slot);
        const onSunday = readSlot(reading, slot);
        const same = onWeek.text !== null && onWeek.text === onSunday.text;
        crossCheck.push(`week of ${monday} ${slot.line}: 1W ${onWeek.text ?? '—'} | 1D ${sunday} ${onSunday.text ?? '—'} | ${same ? 'PASS' : 'FAIL'}`);
        if (!same) crossFailures.push(crossCheck[crossCheck.length - 1] ?? '');
      }
    }
    console.log(`IND-2 cross-check (1W daily-defined value equals the 1D value on the Sunday)\n${crossCheck.join('\n')}`);

    await app.resetIndicators.click();
    await app.setTimeframe('1W');
    expect(await app.isIndicatorOn('sma-cross')).toBe(false);
    expect(await app.isIndicatorOn('bollinger')).toBe(false);

    await report(rows, '1W comparisons');
    expect(rows).toHaveLength(WEEKLY_BARS.length * SLOTS.length);
    expect(rows.filter((row) => !row.pass), formatRows(rows.filter((row) => !row.pass))).toEqual([]);
    expect(crossFailures).toEqual([]);
    problems.expectNone();
  });
});
