import { useEffect, useState, type ReactNode } from 'react';
import { useChartSettings, useMarketStore } from '../chart';
import { useFearGreedPoints, useMvrvZPoints } from '../data-status';
import { IndicatorStoreContext, IndicatorTogglesContext } from './indicator-context';
import { IndicatorStore } from './indicator-store';
import { useIndicatorVisibilityState } from './useIndicatorVisibilityState';

export interface IndicatorProviderProps {
  children: ReactNode;
}

export function IndicatorProvider({ children }: IndicatorProviderProps) {
  const market = useMarketStore();
  const { timeframe } = useChartSettings();
  const [store] = useState(() => new IndicatorStore(market, timeframe));
  const fearGreed = useFearGreedPoints();
  const mvrvZ = useMvrvZPoints();
  const toggles = useIndicatorVisibilityState(timeframe);

  useEffect(() => {
    store.setTimeframe(timeframe);
  }, [store, timeframe]);

  useEffect(() => {
    store.setFeeds(fearGreed, mvrvZ);
  }, [store, fearGreed, mvrvZ]);

  useEffect(() => {
    store.start();
    return () => store.stop();
  }, [store]);

  return (
    <IndicatorStoreContext value={store}>
      <IndicatorTogglesContext value={toggles}>{children}</IndicatorTogglesContext>
    </IndicatorStoreContext>
  );
}
