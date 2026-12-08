import { useSyncExternalStore } from 'react';
import type { IndicatorSnapshot } from './indicator-store';
import { useIndicatorStore } from './useIndicatorStore';

export function useIndicatorSnapshot(): IndicatorSnapshot {
  const store = useIndicatorStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
