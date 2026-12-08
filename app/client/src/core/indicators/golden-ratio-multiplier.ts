import type { CandleCalculator } from './calculator';
import { SmaStep } from './primitives';

export const GOLDEN_RATIO_PERIOD = 350;

export const GOLDEN_RATIO_MULTIPLES: readonly { readonly key: string; readonly factor: number }[] = [
  { key: 'x1_6', factor: 1.6 },
  { key: 'x2', factor: 2 },
  { key: 'x3', factor: 3 },
  { key: 'x5', factor: 5 },
  { key: 'x8', factor: 8 },
  { key: 'x13', factor: 13 },
  { key: 'x21', factor: 21 },
];

export function createGoldenRatioCalculator(): CandleCalculator {
  const average = new SmaStep(GOLDEN_RATIO_PERIOD);
  return {
    keys: ['sma', ...GOLDEN_RATIO_MULTIPLES.map((multiple) => multiple.key)],
    step(candle, index, lines, commit) {
      const value = average.next(candle.close, commit);
      lines.sma[index] = value;
      for (const multiple of GOLDEN_RATIO_MULTIPLES) lines[multiple.key][index] = multiple.factor * value;
      return null;
    },
  };
}
