import type { Candle } from '../models/candle';
import type { CandleCalculator } from './calculator';
import { RmaStep } from './primitives';

export const ATR_PERIOD = 14;

export function trueRange(candle: Candle, previousClose: number): number {
  const range = candle.high - candle.low;
  if (Number.isNaN(previousClose)) return range;
  return Math.max(range, Math.abs(candle.high - previousClose), Math.abs(candle.low - previousClose));
}

export function createAtrCalculator(): CandleCalculator {
  const average = new RmaStep(ATR_PERIOD);
  let previousClose = NaN;
  return {
    keys: ['value'],
    step(candle, index, lines, commit) {
      lines.value[index] = average.next(trueRange(candle, previousClose), commit);
      if (commit) previousClose = candle.close;
      return null;
    },
  };
}
