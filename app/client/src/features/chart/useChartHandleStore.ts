import { useContext } from 'react';
import type { ChartHandleInternal } from './chart-handle';
import { ChartHandleContext } from './chart-context';
import type { ValueStore } from './value-store';

export function useChartHandleStore(): ValueStore<ChartHandleInternal | null> {
  const store = useContext(ChartHandleContext);
  if (!store) throw new Error('useChartHandleStore must be used inside ChartProvider');
  return store;
}
