import type { CandleCalculator } from './calculator';
import { SmaStep } from './primitives';

export const SMA_200_WEEK_PERIOD = 200;

export function createSma200WeekCalculator(): CandleCalculator {
  const average = new SmaStep(SMA_200_WEEK_PERIOD);
  return {
    keys: ['value'],
    step(candle, index, lines, commit) {
      lines.value[index] = average.next(candle.close, commit);
      return null;
    },
  };
}
