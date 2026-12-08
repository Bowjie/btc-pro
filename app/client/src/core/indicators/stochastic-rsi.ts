import type { CandleCalculator } from './calculator';
import { SmaStep, WindowStep } from './primitives';
import { RsiStep } from './rsi';

export const STOCH_RSI_PERIOD = 14;
export const STOCH_RSI_SMOOTHING = 3;

function rawStochastic(rsiWindow: Float64Array, current: number, previous: number): number {
  let lowest = rsiWindow[0];
  let highest = rsiWindow[0];
  for (let index = 1; index < rsiWindow.length; index += 1) {
    if (rsiWindow[index] < lowest) lowest = rsiWindow[index];
    if (rsiWindow[index] > highest) highest = rsiWindow[index];
  }
  if (highest === lowest) return previous;
  return (100 * (current - lowest)) / (highest - lowest);
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value));
}

export function createStochasticRsiCalculator(): CandleCalculator {
  const rsi = new RsiStep();
  const recent = new WindowStep(STOCH_RSI_PERIOD);
  const k = new SmaStep(STOCH_RSI_SMOOTHING);
  const d = new SmaStep(STOCH_RSI_SMOOTHING);
  let previousRaw = NaN;
  return {
    keys: ['k', 'd'],
    step(candle, index, lines, commit) {
      const rsiValue = rsi.next(candle.close, commit);
      if (Number.isNaN(rsiValue)) return null;
      const rsiWindow = recent.next(rsiValue, commit);
      if (!rsiWindow) return null;
      const raw = rawStochastic(rsiWindow, rsiValue, previousRaw);
      if (Number.isNaN(raw)) return null;
      if (commit) previousRaw = raw;
      const kValue = clampPercent(k.next(raw, commit));
      lines.k[index] = kValue;
      if (!Number.isNaN(kValue)) lines.d[index] = clampPercent(d.next(kValue, commit));
      return null;
    },
  };
}
