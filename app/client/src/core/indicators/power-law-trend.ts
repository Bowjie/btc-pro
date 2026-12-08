import { DAY_SECONDS } from '../models/candle';
import type { CandleCalculator } from './calculator';

export const POWER_LAW_ORIGIN = Date.UTC(2009, 0, 3) / 1000;
export const POWER_LAW_INTERCEPT = -16.509;
export const POWER_LAW_SLOPE = 5.69;

export function powerLawPrice(dayStartSeconds: number): number {
  const days = Math.floor((dayStartSeconds - POWER_LAW_ORIGIN) / DAY_SECONDS);
  if (days <= 0) return NaN;
  return 10 ** (POWER_LAW_INTERCEPT + POWER_LAW_SLOPE * Math.log10(days));
}

export function createPowerLawCalculator(): CandleCalculator {
  return {
    keys: ['value'],
    step(candle, index, lines) {
      lines.value[index] = powerLawPrice(candle.time);
      return null;
    },
  };
}
