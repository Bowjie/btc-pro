import { useMemo, useSyncExternalStore } from 'react';
import type { MarketSnapshot } from './market-data-store';
import { createSelectionGetter } from './selection-cache';
import { useMarketStore } from './useMarketStore';

export function useMarketSelector<T>(
  selector: (snapshot: MarketSnapshot) => T,
  isEqual?: (previous: T, next: T) => boolean,
): T {
  const store = useMarketStore();
  const getSelection = useMemo(
    () => createSelectionGetter(store.getSnapshot, selector, isEqual),
    [store, selector, isEqual],
  );
  return useSyncExternalStore(store.subscribe, getSelection);
}
