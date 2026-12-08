import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMarketStore } from '../chart';
import { useFeedAvailability, useNextHalving } from '../data-status';
import { useIndicatorSnapshot } from '../indicators';
import { ConfluenceStoreContext } from './confluence-context';
import { ConfluenceStore } from './confluence-store';
import { secondClock } from './second-clock';

export interface ConfluenceProviderProps {
  children: ReactNode;
}

export function ConfluenceProvider({ children }: ConfluenceProviderProps) {
  const market = useMarketStore();
  const indicators = useIndicatorSnapshot();
  const feeds = useFeedAvailability();
  const nextHalving = useNextHalving();
  const sources = useMemo(() => ({ indicators, feeds, nextHalving }), [indicators, feeds, nextHalving]);
  const [store] = useState(() => new ConfluenceStore(market, secondClock, sources));

  useEffect(() => {
    store.setSources(sources);
  }, [store, sources]);

  return <ConfluenceStoreContext value={store}>{children}</ConfluenceStoreContext>;
}
