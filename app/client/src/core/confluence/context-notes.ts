import { DAY_SECONDS, utcDayStart } from '../models/candle';
import type { BarLines, BollingerNote, BollingerPosition, HalvingNote, VolumeNote } from '../models/confluence';
import type { HalvingEstimate } from '../models/feed';
import { HALVING_DATES } from '../indicators/halving-markers';

export const SQUEEZE_LOOKBACK_BARS = 125;

const NOT_ENOUGH_DATA = { kind: 'not-enough-data' } as const;

function bandWidth(upper: number, middle: number, lower: number): number {
  return middle === 0 ? NaN : (upper - lower) / middle;
}

export function bollingerNote(bars: BarLines | null, price: number | null): BollingerNote {
  const upper = bars?.lines.upper;
  const middle = bars?.lines.middle;
  const lower = bars?.lines.lower;
  if (!upper || !middle || !lower || price === null || !Number.isFinite(price)) return NOT_ENOUGH_DATA;
  let index = upper.length - 1;
  while (index >= 0 && !(Number.isFinite(upper[index]) && Number.isFinite(lower[index]))) index -= 1;
  if (index < 0) return NOT_ENOUGH_DATA;
  const width = bandWidth(upper[index], middle[index], lower[index]);
  let squeeze = Number.isFinite(width);
  for (let bar = Math.max(0, index - SQUEEZE_LOOKBACK_BARS + 1); squeeze && bar < index; bar += 1) {
    const other = bandWidth(upper[bar], middle[bar], lower[bar]);
    if (Number.isFinite(other) && other < width) squeeze = false;
  }
  let position: BollingerPosition = 'inside the bands';
  if (price > upper[index]) position = 'stretched up';
  else if (price < lower[index]) position = 'stretched down';
  return { kind: 'ready', position, squeeze };
}

export function volumeNote(bars: BarLines | null, formingTime: number | null): VolumeNote {
  const volume = bars?.lines.volume;
  const average = bars?.lines.average;
  if (!bars || !volume || !average || bars.times.length === 0) return NOT_ENOUGH_DATA;
  const last = bars.times.length - 1;
  const closed = bars.times[last] === formingTime ? last - 1 : last;
  if (closed < 0) return NOT_ENOUGH_DATA;
  const value = volume[closed];
  const mean = average[closed];
  if (!Number.isFinite(value) || !Number.isFinite(mean)) return NOT_ENOUGH_DATA;
  if (value > mean) return { kind: 'ready', comparison: 'above' };
  if (value < mean) return { kind: 'ready', comparison: 'below' };
  return { kind: 'ready', comparison: 'level' };
}

function daysBetween(fromSeconds: number, toSeconds: number): number {
  return Math.round((utcDayStart(toSeconds) - utcDayStart(fromSeconds)) / DAY_SECONDS);
}

export function halvingNote(nowMs: number, next: HalvingEstimate | null): HalvingNote | null {
  const now = Math.floor(nowMs / 1000);
  let last: number | null = null;
  for (const date of HALVING_DATES) if (date <= now && (last === null || date > last)) last = date;
  if (last === null) return null;
  const upcoming = next !== null && next.time > now ? { time: next.time, daysUntil: daysBetween(now, next.time) } : null;
  return { daysSince: daysBetween(last, now), next: upcoming };
}
