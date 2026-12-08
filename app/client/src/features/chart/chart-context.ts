import { createContext } from 'react';
import type { PriceScale } from '../../core/models/price-scale';
import type { Timeframe } from '../../core/models/timeframe';
import type { ChartHandleInternal } from './chart-handle';
import type { MarketDataStore } from './market-data-store';
import type { ValueStore } from './value-store';

export interface ChartSettings {
  timeframe: Timeframe;
  priceScales: Readonly<Record<Timeframe, PriceScale>>;
  priceScale: PriceScale;
  setTimeframe(timeframe: Timeframe): void;
  setPriceScale(timeframe: Timeframe, scale: PriceScale): void;
}

export const MarketDataContext = createContext<MarketDataStore | null>(null);

export const ChartSettingsContext = createContext<ChartSettings | null>(null);

export const ChartHandleContext = createContext<ValueStore<ChartHandleInternal | null> | null>(null);
