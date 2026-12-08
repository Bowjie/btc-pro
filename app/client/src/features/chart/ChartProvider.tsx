import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ChartHandleInternal } from './chart-handle';
import { ChartHandleContext, ChartSettingsContext, MarketDataContext, type ChartSettings } from './chart-context';
import { MarketDataStore } from './market-data-store';
import { useChartPreferences } from './useChartPreferences';
import { ValueStore } from './value-store';

interface ChartProviderProps {
  children: ReactNode;
}

export function ChartProvider({ children }: ChartProviderProps) {
  const [store] = useState(() => new MarketDataStore());
  const [handleStore] = useState(() => new ValueStore<ChartHandleInternal | null>(null));
  const { preference, setTimeframe, setPriceScale } = useChartPreferences();

  useEffect(() => {
    store.start();
    return () => store.stop();
  }, [store]);

  const settings = useMemo<ChartSettings>(
    () => ({
      timeframe: preference.timeframe,
      priceScales: preference.priceScale,
      priceScale: preference.priceScale[preference.timeframe],
      setTimeframe,
      setPriceScale,
    }),
    [preference, setTimeframe, setPriceScale],
  );

  return (
    <MarketDataContext value={store}>
      <ChartSettingsContext value={settings}>
        <ChartHandleContext value={handleStore}>{children}</ChartHandleContext>
      </ChartSettingsContext>
    </MarketDataContext>
  );
}
