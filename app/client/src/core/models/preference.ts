import type { PriceScale } from './price-scale';
import type { Timeframe } from './timeframe';

export interface Preference {
  timeframe: Timeframe;
  priceScale: Record<Timeframe, PriceScale>;
}

export const DEFAULT_TIMEFRAME: Timeframe = '1D';

export const DEFAULT_PRICE_SCALE: Readonly<Record<Timeframe, PriceScale>> = {
  '1D': 'linear',
  '1W': 'log',
  '1M': 'log',
};
