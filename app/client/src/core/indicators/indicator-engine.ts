import type { Candle } from '../models/candle';
import type {
  DatedValue,
  IndicatorFeedId,
  IndicatorId,
  IndicatorInput,
  IndicatorLatest,
  IndicatorLatestValues,
  IndicatorLines,
  IndicatorMarker,
  IndicatorResult,
  IndicatorSeries,
} from '../models/indicator';
import { INDICATOR_DEFINITIONS } from '../models/indicator-definitions';
import type { Timeframe } from '../models/timeframe';
import { createAtrCalculator } from './atr';
import { createBollingerCalculator } from './bollinger-bands';
import { createBullMarketSupportBandCalculator } from './bull-market-support-band';
import {
  createMarker,
  runCalculator,
  stepRange,
  type CalculatorEvent,
  type CandleCalculator,
} from './calculator';
import { periodStart } from './candle-periods';
import { fearGreedLines } from './fear-greed';
import { createGoldenRatioCalculator } from './golden-ratio-multiplier';
import { halvingMarkers } from './halving-markers';
import { createMacdCalculator } from './macd';
import { createMayerCalculator } from './mayer-multiple';
import { mvrvZScoreLines } from './mvrv-z-score';
import { createObvCalculator } from './obv';
import { createPiCycleCalculator } from './pi-cycle-top';
import { createPowerLawCalculator } from './power-law-trend';
import { createRsiCalculator } from './rsi';
import {
  barIndexByTime,
  barIndexOfDate,
  barTimes,
  firstBarFrom,
  lastDailyIndexByBar,
  latestDatedValue,
  sampleInto,
  sampleLines,
  weekIndexByDay,
} from './sampling';
import { createSma200WeekCalculator } from './sma-200-week';
import { createSmaCrossCalculator } from './sma-cross';
import { createStochasticRsiCalculator } from './stochastic-rsi';
import { createTwoYearMaCalculator } from './two-year-ma-multiplier';
import { createVolumeCalculator } from './volume';

type CalculatorEntry = readonly [IndicatorId, () => CandleCalculator];

const NATIVE: readonly CalculatorEntry[] = [
  ['rsi', createRsiCalculator],
  ['macd', createMacdCalculator],
  ['bollinger', createBollingerCalculator],
  ['volume', createVolumeCalculator],
  ['atr', createAtrCalculator],
  ['obv', createObvCalculator],
  ['stoch-rsi', createStochasticRsiCalculator],
];

const DAILY: readonly CalculatorEntry[] = [
  ['sma-cross', createSmaCrossCalculator],
  ['pi-cycle', createPiCycleCalculator],
  ['two-year-ma', createTwoYearMaCalculator],
  ['mayer', createMayerCalculator],
  ['golden-ratio', createGoldenRatioCalculator],
  ['power-law', createPowerLawCalculator],
];

const WEEKLY: readonly CalculatorEntry[] = [
  ['bmsb', createBullMarketSupportBandCalculator],
  ['sma-200w', createSma200WeekCalculator],
];

const MARKER_INDICATORS: readonly IndicatorId[] = ['sma-cross', 'pi-cycle'];

interface BaseEntry {
  readonly id: IndicatorId;
  readonly calculator: CandleCalculator;
  readonly lines: IndicatorLines;
  readonly closedEvents: readonly CalculatorEvent[];
  formingEvents: readonly CalculatorEvent[];
}

function closedCountOf(candles: readonly Candle[], formingTime: number | null): number {
  const last = candles[candles.length - 1];
  return last && formingTime !== null && last.time === formingTime ? candles.length - 1 : candles.length;
}

class BaseRun {
  readonly timeframe: Timeframe;
  readonly times: readonly number[];
  readonly length: number;
  readonly closedCount: number;
  readonly entries: ReadonlyMap<IndicatorId, BaseEntry>;
  private readonly first: Candle | undefined;
  private readonly lastClosed: Candle | undefined;

  constructor(
    timeframe: Timeframe,
    candles: readonly Candle[],
    formingTime: number | null,
    calculators: readonly CalculatorEntry[],
  ) {
    this.timeframe = timeframe;
    this.times = barTimes(candles);
    this.length = candles.length;
    this.closedCount = closedCountOf(candles, formingTime);
    this.first = candles[0];
    this.lastClosed = candles[this.closedCount - 1];
    const entries = new Map<IndicatorId, BaseEntry>();
    for (const [id, create] of calculators) {
      const calculator = create();
      const run = runCalculator(calculator, candles, this.closedCount);
      entries.set(id, { id, calculator, ...run });
    }
    this.entries = entries;
  }

  matches(candles: readonly Candle[], formingTime: number | null): boolean {
    return (
      candles.length === this.length &&
      closedCountOf(candles, formingTime) === this.closedCount &&
      candles[0] === this.first &&
      candles[this.closedCount - 1] === this.lastClosed &&
      (this.closedCount === this.length || candles[this.length - 1].time === this.times[this.length - 1])
    );
  }

  updateForming(candles: readonly Candle[]): number {
    if (this.closedCount === this.length) return this.length;
    for (const entry of this.entries.values()) {
      entry.formingEvents = stepRange(entry.calculator, candles, entry.lines, this.closedCount, this.length, false);
    }
    return this.closedCount;
  }

  lines(id: IndicatorId): IndicatorLines {
    const entry = this.entries.get(id);
    if (!entry) throw new Error(`Indicator ${id} is not calculated on ${this.timeframe}`);
    return entry.lines;
  }
}

interface Sampling {
  readonly base: BaseRun;
  readonly map: Int32Array;
  readonly source: IndicatorLines;
  readonly target: IndicatorLines;
}

interface Context {
  readonly timeframe: Timeframe;
  readonly times: readonly number[];
  readonly barIndex: ReadonlyMap<number, number>;
  readonly bases: readonly BaseRun[];
  readonly daily: BaseRun;
  readonly samplings: readonly Sampling[];
  readonly lines: ReadonlyMap<IndicatorId, IndicatorLines>;
  readonly halvings: readonly IndicatorMarker[];
  readonly fearGreed: readonly DatedValue[] | null | undefined;
  readonly mvrvZ: readonly DatedValue[] | null | undefined;
  readonly feedLatest: Readonly<Record<IndicatorFeedId, DatedValue | null>>;
}

function eventMarkers(context: Context, id: IndicatorId): IndicatorMarker[] {
  const entry = context.daily.entries.get(id);
  if (!entry) return [];
  const markers: IndicatorMarker[] = [];
  for (const event of [...entry.closedEvents, ...entry.formingEvents]) {
    const date = context.daily.times[event.index];
    const bar = barIndexOfDate(date, context.timeframe, context.barIndex);
    if (bar >= 0) markers.push(createMarker(event.kind, context.times[bar], date));
  }
  return markers;
}

function buildResult(context: Context, changedFrom: number): IndicatorResult {
  const series = {} as Record<IndicatorId, IndicatorSeries>;
  for (const definition of INDICATOR_DEFINITIONS) {
    const id = definition.id;
    let markers: readonly IndicatorMarker[] = [];
    if (id === 'halving') markers = context.halvings;
    else if (MARKER_INDICATORS.includes(id)) markers = eventMarkers(context, id);
    series[id] = { id, lines: context.lines.get(id) ?? {}, markers };
  }
  return { timeframe: context.timeframe, times: context.times, series, changedFrom, feedLatest: context.feedLatest };
}

function createContext(input: IndicatorInput, timeframe: Timeframe): Context {
  const { candles, formingTimes } = input;
  const daily = candles['1D'];
  const weekly = candles['1W'];
  const bars = candles[timeframe];
  const times = barTimes(bars);
  const barIndex = barIndexByTime(times);

  const dailyCalculators = timeframe === '1D' ? [...NATIVE, ...DAILY] : DAILY;
  const weeklyCalculators = timeframe === '1W' ? [...NATIVE, ...WEEKLY] : WEEKLY;
  const dailyBase = new BaseRun('1D', daily, formingTimes['1D'], dailyCalculators);
  const weeklyBase = new BaseRun('1W', weekly, formingTimes['1W'], weeklyCalculators);
  const bases = [dailyBase, weeklyBase];
  let nativeBase = timeframe === '1D' ? dailyBase : weeklyBase;
  if (timeframe === '1M') {
    nativeBase = new BaseRun('1M', bars, formingTimes['1M'], NATIVE);
    bases.push(nativeBase);
  }

  const dailyMap = timeframe === '1D' ? null : lastDailyIndexByBar(daily, bars, timeframe);
  let weeklyMap: Int32Array | null = null;
  if (timeframe === '1D') weeklyMap = weekIndexByDay(times, weekly);
  if (timeframe === '1M' && dailyMap) {
    weeklyMap = weekIndexByDay(Array.from(dailyMap, (day) => (day >= 0 ? daily[day].time : NaN)), weekly);
  }

  const lines = new Map<IndicatorId, IndicatorLines>();
  const samplings: Sampling[] = [];
  const place = (base: BaseRun, map: Int32Array | null, entries: readonly CalculatorEntry[]) => {
    for (const [id] of entries) {
      const source = base.lines(id);
      if (!map) {
        lines.set(id, source);
        continue;
      }
      const target = sampleLines(source, map);
      samplings.push({ base, map, source, target });
      lines.set(id, target);
    }
  };
  place(nativeBase, null, NATIVE);
  place(dailyBase, dailyMap, DAILY);
  place(weeklyBase, weeklyMap, WEEKLY);

  const fearGreed = input.feeds?.fearGreed;
  const mvrvZ = input.feeds?.mvrvZ;
  const onBars = (aligned: IndicatorLines): IndicatorLines => (dailyMap ? sampleLines(aligned, dailyMap) : aligned);
  lines.set('fear-greed', onBars(fearGreedLines(fearGreed, dailyBase.times)));
  lines.set('mvrv-z', onBars(mvrvZScoreLines(mvrvZ, dailyBase.times)));

  return {
    timeframe,
    times,
    barIndex,
    bases,
    daily: dailyBase,
    samplings,
    lines,
    halvings: halvingMarkers(times, timeframe),
    fearGreed,
    mvrvZ,
    feedLatest: { 'fear-greed': latestDatedValue(fearGreed), 'mvrv-z': latestDatedValue(mvrvZ) },
  };
}

export interface IndicatorEngine {
  compute(input: IndicatorInput, timeframe: Timeframe): IndicatorResult;
  updateForming(input: IndicatorInput, timeframe: Timeframe): IndicatorResult;
}

export function createIndicatorEngine(): IndicatorEngine {
  let context: Context | null = null;

  const compute = (input: IndicatorInput, timeframe: Timeframe): IndicatorResult => {
    context = createContext(input, timeframe);
    return buildResult(context, 0);
  };

  const updateForming = (input: IndicatorInput, timeframe: Timeframe): IndicatorResult => {
    const current = context;
    if (
      !current ||
      current.timeframe !== timeframe ||
      current.fearGreed !== input.feeds?.fearGreed ||
      current.mvrvZ !== input.feeds?.mvrvZ ||
      !current.bases.every((base) => base.matches(input.candles[base.timeframe], input.formingTimes[base.timeframe]))
    ) {
      return compute(input, timeframe);
    }
    let changedFrom = current.times.length;
    for (const base of current.bases) {
      const from = base.updateForming(input.candles[base.timeframe]);
      if (base.timeframe === timeframe) changedFrom = Math.min(changedFrom, from);
    }
    for (const sampling of current.samplings) {
      if (sampling.base.closedCount === sampling.base.length) continue;
      const bar = firstBarFrom(sampling.map, sampling.base.closedCount);
      for (const key of Object.keys(sampling.source)) {
        sampleInto(sampling.target[key], sampling.source[key], sampling.map, bar);
      }
      changedFrom = Math.min(changedFrom, bar);
    }
    return buildResult(current, changedFrom);
  };

  return { compute, updateForming };
}

export function computeIndicators(input: IndicatorInput, timeframe: Timeframe): IndicatorResult {
  return createIndicatorEngine().compute(input, timeframe);
}

function barOfDate(times: readonly number[], date: number, timeframe: Timeframe): number | null {
  const start = periodStart(date, timeframe);
  let low = 0;
  let high = times.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (times[middle] === start) return times[middle];
    if (times[middle] < start) low = middle + 1;
    else high = middle - 1;
  }
  return null;
}

function latestFromLines(result: IndicatorResult, id: IndicatorId, keys: readonly string[]): IndicatorLatest | null {
  const lines = result.series[id].lines;
  const primary = lines[keys[0]];
  if (!primary) return null;
  let index = primary.length - 1;
  while (index >= 0 && Number.isNaN(primary[index])) index -= 1;
  if (index < 0) return null;
  const values: Record<string, number> = {};
  for (const key of keys) values[key] = lines[key] ? lines[key][index] : NaN;
  return { time: result.times[index], date: result.times[index], values };
}

export function latestValues(result: IndicatorResult): IndicatorLatestValues {
  const latest = {} as Record<IndicatorId, IndicatorLatest | null>;
  for (const definition of INDICATOR_DEFINITIONS) {
    const id = definition.id;
    if (id === 'fear-greed' || id === 'mvrv-z') {
      const point = result.feedLatest[id];
      const time = point ? barOfDate(result.times, point.time, result.timeframe) : null;
      latest[id] = point ? { time, date: point.time, values: { value: point.value } } : null;
      continue;
    }
    const keys = definition.lines.map((line) => line.key);
    latest[id] = keys.length > 0 ? latestFromLines(result, id, keys) : null;
  }
  return latest;
}
