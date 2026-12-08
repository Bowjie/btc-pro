import type { CandleCalculator } from './calculator';
import { SmaStep } from './primitives';

export const PI_CYCLE_FAST = 111;
export const PI_CYCLE_SLOW = 350;
export const PI_CYCLE_SLOW_MULTIPLIER = 2;

export function createPiCycleCalculator(): CandleCalculator {
  const fast = new SmaStep(PI_CYCLE_FAST);
  const slow = new SmaStep(PI_CYCLE_SLOW);
  let wasBelow: boolean | null = null;
  return {
    keys: ['fast', 'slow', 'ratio'],
    step(candle, index, lines, commit) {
      const fastValue = fast.next(candle.close, commit);
      const slowValue = PI_CYCLE_SLOW_MULTIPLIER * slow.next(candle.close, commit);
      lines.fast[index] = fastValue;
      lines.slow[index] = slowValue;
      if (Number.isNaN(fastValue) || Number.isNaN(slowValue) || slowValue === 0) return null;
      lines.ratio[index] = fastValue / slowValue;
      const below = fastValue < slowValue;
      const crossed = wasBelow === true && !below;
      if (commit) wasBelow = below;
      return crossed ? 'pi-cycle-cross' : null;
    },
  };
}
