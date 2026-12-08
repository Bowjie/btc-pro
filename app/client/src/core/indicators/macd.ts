import type { CandleCalculator } from './calculator';
import { EmaStep } from './primitives';

export const MACD_FAST = 12;
export const MACD_SLOW = 26;
export const MACD_SIGNAL = 9;

export function createMacdCalculator(): CandleCalculator {
  const fast = new EmaStep(MACD_FAST);
  const slow = new EmaStep(MACD_SLOW);
  const signal = new EmaStep(MACD_SIGNAL);
  return {
    keys: ['macd', 'signal', 'histogram'],
    step(candle, index, lines, commit) {
      const macd = fast.next(candle.close, commit) - slow.next(candle.close, commit);
      lines.macd[index] = macd;
      if (Number.isNaN(macd)) return null;
      const signalValue = signal.next(macd, commit);
      lines.signal[index] = signalValue;
      lines.histogram[index] = macd - signalValue;
      return null;
    },
  };
}
