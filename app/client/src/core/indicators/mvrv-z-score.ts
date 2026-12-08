import type { DatedValue, IndicatorLines } from '../models/indicator';
import { alignDatedValues } from './sampling';

export function mvrvZScoreLines(
  points: readonly DatedValue[] | null | undefined,
  dayTimes: readonly number[],
): IndicatorLines {
  return { value: alignDatedValues(points ?? [], dayTimes) };
}
