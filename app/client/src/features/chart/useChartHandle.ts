import { useSyncExternalStore } from 'react';
import type { ChartHandle } from './chart-api';
import { useChartHandleStore } from './useChartHandleStore';

export function useChartHandle(): ChartHandle | null {
  const store = useChartHandleStore();
  return useSyncExternalStore(store.subscribe, store.get);
}
