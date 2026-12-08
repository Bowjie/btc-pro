import { useSyncExternalStore } from 'react';
import type { MarketSnapshot } from './market-data-store';
import { useMarketStore } from './useMarketStore';

export function useMarketData(): MarketSnapshot {
  const store = useMarketStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
