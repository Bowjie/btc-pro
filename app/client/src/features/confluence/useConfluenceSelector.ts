import { use, useCallback, useSyncExternalStore } from 'react';
import { ConfluenceStoreContext } from './confluence-context';
import type { ConfluenceSnapshot } from './confluence-store';

export function useConfluenceSelector<T>(selector: (snapshot: ConfluenceSnapshot) => T): T {
  const store = use(ConfluenceStoreContext);
  if (!store) throw new Error('useConfluenceSelector must be used inside ConfluenceProvider');
  const getSelection = useCallback(() => selector(store.getSnapshot()), [store, selector]);
  return useSyncExternalStore(store.subscribe, getSelection);
}
