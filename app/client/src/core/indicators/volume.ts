import type { CandleCalculator } from './calculator';
import { SmaStep } from './primitives';

export const VOLUME_AVERAGE_PERIOD = 20;

export function createVolumeCalculator(): CandleCalculator {
  const average = new SmaStep(VOLUME_AVERAGE_PERIOD);
  return {
    keys: ['volume', 'average'],
    step(candle, index, lines, commit) {
      lines.volume[index] = candle.volume;
      lines.average[index] = average.next(candle.volume, commit);
      return null;
    },
  };
}
