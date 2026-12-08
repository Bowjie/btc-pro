import type { CandleCalculator } from './calculator';
import { SmaStep } from './primitives';

export const MAYER_PERIOD = 200;

export function createMayerCalculator(): CandleCalculator {
  const average = new SmaStep(MAYER_PERIOD);
  return {
    keys: ['value'],
    step(candle, index, lines, commit) {
      const sma = average.next(candle.close, commit);
      lines.value[index] = sma === 0 ? NaN : candle.close / sma;
      return null;
    },
  };
}
