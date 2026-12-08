import type { DatedValue, IndicatorLines } from '../models/indicator';
import { alignDatedValues } from './sampling';

export function fearGreedLines(
  points: readonly DatedValue[] | null | undefined,
  dayTimes: readonly number[],
): IndicatorLines {
  return { value: alignDatedValues(points ?? [], dayTimes) };
}
