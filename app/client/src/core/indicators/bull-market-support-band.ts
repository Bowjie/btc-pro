import type { CandleCalculator } from './calculator';
import { EmaStep, SmaStep } from './primitives';

export const BMSB_SMA_PERIOD = 20;
export const BMSB_EMA_PERIOD = 21;

export function createBullMarketSupportBandCalculator(): CandleCalculator {
  const sma = new SmaStep(BMSB_SMA_PERIOD);
  const ema = new EmaStep(BMSB_EMA_PERIOD);
  return {
    keys: ['sma', 'ema'],
    step(candle, index, lines, commit) {
      const smaValue = sma.next(candle.close, commit);
      const emaValue = ema.next(candle.close, commit);
      if (Number.isNaN(smaValue) || Number.isNaN(emaValue)) return null;
      lines.sma[index] = smaValue;
      lines.ema[index] = emaValue;
      return null;
    },
  };
}
