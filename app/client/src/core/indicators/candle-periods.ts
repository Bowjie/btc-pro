import { DAY_SECONDS, utcDayStart, type Candle } from '../models/candle';
import type { Timeframe } from '../models/timeframe';

const THURSDAY_TO_MONDAY_OFFSET = 3;

export function weekStart(timeSeconds: number): number {
  const day = Math.floor(timeSeconds / DAY_SECONDS);
  const weekday = (((day + THURSDAY_TO_MONDAY_OFFSET) % 7) + 7) % 7;
  return (day - weekday) * DAY_SECONDS;
}

export function monthStart(timeSeconds: number): number {
  const date = new Date(timeSeconds * 1000);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) / 1000;
}

export function periodStart(timeSeconds: number, timeframe: Timeframe): number {
  if (timeframe === '1W') return weekStart(timeSeconds);
  if (timeframe === '1M') return monthStart(timeSeconds);
  return utcDayStart(timeSeconds);
}

function combine(time: number, daily: readonly Candle[], from: number, to: number): Candle {
  const first = daily[from];
  let high = first.high;
  let low = first.low;
  let volume = 0;
  for (let index = from; index < to; index += 1) {
    const candle = daily[index];
    if (candle.high > high) high = candle.high;
    if (candle.low < low) low = candle.low;
    volume += candle.volume;
  }
  return { time, open: first.open, high, low, close: daily[to - 1].close, volume };
}

export function aggregateCandles(daily: readonly Candle[], timeframe: Timeframe): Candle[] {
  if (timeframe === '1D') return [...daily];
  const result: Candle[] = [];
  let groupStart = 0;
  while (groupStart < daily.length) {
    const time = periodStart(daily[groupStart].time, timeframe);
    let groupEnd = groupStart + 1;
    while (groupEnd < daily.length && periodStart(daily[groupEnd].time, timeframe) === time) groupEnd += 1;
    result.push(combine(time, daily, groupStart, groupEnd));
    groupStart = groupEnd;
  }
  return result;
}

export function updateLastPeriod(aggregated: readonly Candle[], daily: readonly Candle[], timeframe: Timeframe): Candle[] {
  const latest = daily[daily.length - 1];
  if (!latest) return [];
  if (timeframe === '1D') return [...daily];
  const time = periodStart(latest.time, timeframe);
  let from = daily.length - 1;
  while (from > 0 && periodStart(daily[from - 1].time, timeframe) === time) from -= 1;
  const candle = combine(time, daily, from, daily.length);
  const last = aggregated[aggregated.length - 1];
  if (last && last.time === time) return [...aggregated.slice(0, -1), candle];
  if (!last || last.time < time) return [...aggregated, candle];
  return aggregateCandles(daily, timeframe);
}
