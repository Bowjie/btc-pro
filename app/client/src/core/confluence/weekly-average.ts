import type { Candle } from '../models/candle';
import type { WeeklyAverageStep } from '../models/confluence';
import { SmaStep } from '../indicators/primitives';
import { SMA_200_WEEK_PERIOD } from '../indicators/sma-200-week';

export function sma200WeekStep(weekly: readonly Candle[]): WeeklyAverageStep | null {
  if (weekly.length < SMA_200_WEEK_PERIOD) return null;
  const average = new SmaStep(SMA_200_WEEK_PERIOD);
  let previous = NaN;
  let latest = NaN;
  for (const candle of weekly) {
    previous = latest;
    latest = average.next(candle.close);
  }
  return { latest, previous };
}
