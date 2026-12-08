import { DAY_SECONDS, utcDayStart } from '../models/candle';
import type { Timeframe } from '../models/timeframe';
import { monthStart, weekStart } from '../indicators/candle-periods';

const WEEK_SECONDS = 7 * DAY_SECONDS;

export function candleCloseTime(nowMs: number, timeframe: Timeframe): number {
  const now = Math.floor(nowMs / 1000);
  if (timeframe === '1W') return (weekStart(now) + WEEK_SECONDS) * 1000;
  if (timeframe === '1M') {
    const start = new Date(monthStart(now) * 1000);
    return Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1);
  }
  return (utcDayStart(now) + DAY_SECONDS) * 1000;
}

export function timeToCandleClose(nowMs: number, timeframe: Timeframe): number {
  return Math.max(0, candleCloseTime(nowMs, timeframe) - nowMs);
}
