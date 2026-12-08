import { utcDayStart, type Candle } from '../models/candle';
import type { DatedValue } from '../models/indicator';
import type { Timeframe } from '../models/timeframe';
import { periodStart, weekStart } from './candle-periods';

export function barTimes(candles: readonly Candle[]): number[] {
  return candles.map((candle) => candle.time);
}

export function barIndexByTime(times: readonly number[]): Map<number, number> {
  const index = new Map<number, number>();
  for (let position = 0; position < times.length; position += 1) index.set(times[position], position);
  return index;
}

export function barIndexOfDate(date: number, timeframe: Timeframe, index: ReadonlyMap<number, number>): number {
  return index.get(periodStart(date, timeframe)) ?? -1;
}

export function lastDailyIndexByBar(
  daily: readonly Candle[],
  bars: readonly Candle[],
  timeframe: Timeframe,
): Int32Array {
  const map = new Int32Array(bars.length).fill(-1);
  let bar = 0;
  for (let day = 0; day < daily.length; day += 1) {
    const start = periodStart(daily[day].time, timeframe);
    while (bar < bars.length && bars[bar].time < start) bar += 1;
    if (bar < bars.length && bars[bar].time === start) map[bar] = day;
  }
  return map;
}

export function weekIndexByDay(dayTimes: readonly number[], weekly: readonly Candle[]): Int32Array {
  const weeks = barIndexByTime(barTimes(weekly));
  const map = new Int32Array(dayTimes.length).fill(-1);
  for (let position = 0; position < dayTimes.length; position += 1) {
    if (Number.isNaN(dayTimes[position])) continue;
    map[position] = weeks.get(weekStart(dayTimes[position])) ?? -1;
  }
  return map;
}

export function sampleInto(target: Float64Array, source: Float64Array, map: Int32Array, from = 0): void {
  for (let bar = from; bar < target.length; bar += 1) target[bar] = map[bar] >= 0 ? source[map[bar]] : NaN;
}

export function sampleLines(
  source: Readonly<Record<string, Float64Array>>,
  map: Int32Array,
): Record<string, Float64Array> {
  const target: Record<string, Float64Array> = {};
  for (const key of Object.keys(source)) {
    target[key] = new Float64Array(map.length);
    sampleInto(target[key], source[key], map);
  }
  return target;
}

export function firstBarFrom(map: Int32Array, sourceFrom: number): number {
  let bar = map.length;
  while (bar > 0 && map[bar - 1] >= sourceFrom) bar -= 1;
  return bar;
}

export function alignDatedValues(points: readonly DatedValue[], dayTimes: readonly number[]): Float64Array {
  const byDay = new Map<number, number>();
  for (const point of points) {
    if (Number.isFinite(point.value)) byDay.set(utcDayStart(point.time), point.value);
  }
  const values = new Float64Array(dayTimes.length);
  for (let position = 0; position < dayTimes.length; position += 1) {
    values[position] = byDay.get(dayTimes[position]) ?? NaN;
  }
  return values;
}

export function latestDatedValue(points: readonly DatedValue[] | null | undefined): DatedValue | null {
  let latest: DatedValue | null = null;
  for (const point of points ?? []) {
    if (!Number.isFinite(point.value)) continue;
    if (!latest || point.time > latest.time) latest = { time: utcDayStart(point.time), value: point.value };
  }
  return latest;
}
