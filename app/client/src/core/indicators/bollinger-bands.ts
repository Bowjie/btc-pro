import type { CandleCalculator } from './calculator';
import { mean, populationStdDev, WindowStep } from './primitives';

export const BOLLINGER_PERIOD = 20;
export const BOLLINGER_WIDTH = 2;

export function createBollingerCalculator(): CandleCalculator {
  const recent = new WindowStep(BOLLINGER_PERIOD);
  return {
    keys: ['upper', 'middle', 'lower'],
    step(candle, index, lines, commit) {
      const closes = recent.next(candle.close, commit);
      if (!closes) return null;
      const middle = mean(closes);
      const offset = BOLLINGER_WIDTH * populationStdDev(closes, middle);
      lines.upper[index] = middle + offset;
      lines.middle[index] = middle;
      lines.lower[index] = middle - offset;
      return null;
    },
  };
}
