export type Timeframe = '1D' | '1W' | '1M';

export const TIMEFRAMES: readonly Timeframe[] = ['1D', '1W', '1M'];

export function isTimeframe(value: unknown): value is Timeframe {
  return typeof value === 'string' && (TIMEFRAMES as readonly string[]).includes(value);
}
