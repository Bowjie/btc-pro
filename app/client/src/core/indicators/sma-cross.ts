import type { CandleCalculator } from './calculator';
import { SmaStep } from './primitives';

export const SMA_CROSS_FAST = 50;
export const SMA_CROSS_SLOW = 200;

export function createSmaCrossCalculator(): CandleCalculator {
  const fast = new SmaStep(SMA_CROSS_FAST);
  const slow = new SmaStep(SMA_CROSS_SLOW);
  let order = 0;
  return {
    keys: ['sma50', 'sma200'],
    step(candle, index, lines, commit) {
      const fastValue = fast.next(candle.close, commit);
      const slowValue = slow.next(candle.close, commit);
      lines.sma50[index] = fastValue;
      lines.sma200[index] = slowValue;
      if (Number.isNaN(fastValue) || Number.isNaN(slowValue) || fastValue === slowValue) return null;
      const current = fastValue > slowValue ? 1 : -1;
      const previous = order;
      if (commit) order = current;
      if (previous === 0 || previous === current) return null;
      return current > 0 ? 'golden-cross' : 'death-cross';
    },
  };
}
