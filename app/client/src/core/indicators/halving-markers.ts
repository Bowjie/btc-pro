import type { IndicatorMarker } from '../models/indicator';
import type { Timeframe } from '../models/timeframe';
import { createMarker } from './calculator';
import { barIndexByTime, barIndexOfDate } from './sampling';

export const HALVING_DATES: readonly number[] = [
  Date.UTC(2012, 10, 28) / 1000,
  Date.UTC(2016, 6, 9) / 1000,
  Date.UTC(2020, 4, 11) / 1000,
  Date.UTC(2024, 3, 20) / 1000,
];

export function halvingMarkers(times: readonly number[], timeframe: Timeframe): IndicatorMarker[] {
  const index = barIndexByTime(times);
  const markers: IndicatorMarker[] = [];
  for (const date of HALVING_DATES) {
    const bar = barIndexOfDate(date, timeframe, index);
    if (bar < 0) continue;
    markers.push(createMarker('halving', times[bar], date, `Halving ${new Date(date * 1000).getUTCFullYear()}`));
  }
  return markers;
}
