import { useContext } from 'react';
import { MarketDataContext } from './chart-context';
import type { MarketDataStore } from './market-data-store';

export function useMarketStore(): MarketDataStore {
  const store = useContext(MarketDataContext);
  if (!store) throw new Error('useMarketStore must be used inside ChartProvider');
  return store;
}
