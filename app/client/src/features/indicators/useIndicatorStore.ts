import { useContext } from 'react';
import { IndicatorStoreContext } from './indicator-context';
import type { IndicatorStore } from './indicator-store';

export function useIndicatorStore(): IndicatorStore {
  const store = useContext(IndicatorStoreContext);
  if (!store) throw new Error('useIndicatorStore must be used inside IndicatorProvider');
  return store;
}
