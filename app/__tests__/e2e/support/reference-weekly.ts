import type { Candle } from './fixture-data.ts';

export interface ReferenceWeek {
  start: number;
  lastDay: number;
  days: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  closed: boolean;
}

const DAY = 86_400;
const WEEK = 7 * DAY;

export function mondayOf(timeSeconds: number): number {
  const dayIndex = Math.floor(timeSeconds / DAY);
  const sinceMonday = (((dayIndex + 3) % 7) + 7) % 7;
  return (dayIndex - sinceMonday) * DAY;
}

export function buildReferenceWeeks(daily: readonly Candle[], nowSeconds: number): ReferenceWeek[] {
  const weeks: ReferenceWeek[] = [];
  for (const candle of daily) {
    const start = mondayOf(candle.time);
    const current = weeks[weeks.length - 1];
    if (!current || current.start !== start) {
      weeks.push({
        start,
        lastDay: candle.time,
        days: 1,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
        volume: candle.volume,
        closed: start + WEEK <= nowSeconds,
      });
      continue;
    }
    current.lastDay = candle.time;
    current.days += 1;
    current.high = Math.max(current.high, candle.high);
    current.low = Math.min(current.low, candle.low);
    current.close = candle.close;
    current.volume += candle.volume;
  }
  return weeks;
}
