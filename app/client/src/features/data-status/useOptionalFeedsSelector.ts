import { useContext, useSyncExternalStore } from 'react';
import { OptionalFeedsContext } from './optional-feeds-context';
import type { OptionalFeedsSnapshot } from './optional-feeds-store';

export function useOptionalFeedsSelector<T>(selector: (snapshot: OptionalFeedsSnapshot) => T): T {
  const store = useContext(OptionalFeedsContext);
  if (store === null) throw new Error('Optional feed hooks must be used inside OptionalFeedsProvider');
  return useSyncExternalStore(store.subscribe, () => selector(store.getSnapshot()));
}
