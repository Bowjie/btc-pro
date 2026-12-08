import type { CandleCalculator } from './calculator';
import { SmaStep } from './primitives';

export const TWO_YEAR_MA_PERIOD = 730;
export const TWO_YEAR_MA_MULTIPLIER = 5;

export function createTwoYearMaCalculator(): CandleCalculator {
  const average = new SmaStep(TWO_YEAR_MA_PERIOD);
  return {
    keys: ['sma', 'upper'],
    step(candle, index, lines, commit) {
      const value = average.next(candle.close, commit);
      lines.sma[index] = value;
      lines.upper[index] = TWO_YEAR_MA_MULTIPLIER * value;
      return null;
    },
  };
}
