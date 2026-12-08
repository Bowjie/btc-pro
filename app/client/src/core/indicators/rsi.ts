import type { CandleCalculator } from './calculator';
import { RmaStep } from './primitives';

export const RSI_PERIOD = 14;

export function rsiFromAverages(averageGain: number, averageLoss: number): number {
  if (Number.isNaN(averageGain) || Number.isNaN(averageLoss)) return NaN;
  if (averageLoss === 0) return 100;
  if (averageGain === 0) return 0;
  return 100 - 100 / (1 + averageGain / averageLoss);
}

export class RsiStep {
  private readonly gains = new RmaStep(RSI_PERIOD);
  private readonly losses = new RmaStep(RSI_PERIOD);
  private previousClose = NaN;

  next(close: number, commit = true): number {
    const previous = this.previousClose;
    if (commit) this.previousClose = close;
    if (Number.isNaN(previous)) return NaN;
    const change = close - previous;
    const averageGain = this.gains.next(change > 0 ? change : 0, commit);
    const averageLoss = this.losses.next(change < 0 ? -change : 0, commit);
    return rsiFromAverages(averageGain, averageLoss);
  }
}

export function createRsiCalculator(): CandleCalculator {
  const rsi = new RsiStep();
  return {
    keys: ['value'],
    step(candle, index, lines, commit) {
      lines.value[index] = rsi.next(candle.close, commit);
      return null;
    },
  };
}
