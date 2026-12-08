import type { CandleCalculator } from './calculator';

export function createObvCalculator(): CandleCalculator {
  let total = 0;
  let previousClose = NaN;
  return {
    keys: ['value'],
    step(candle, index, lines, commit) {
      let value = total;
      if (candle.close > previousClose) value = total + candle.volume;
      else if (candle.close < previousClose) value = total - candle.volume;
      lines.value[index] = value;
      if (commit) {
        total = value;
        previousClose = candle.close;
      }
      return null;
    },
  };
}
