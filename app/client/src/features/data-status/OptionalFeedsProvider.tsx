import { useEffect, useMemo, useState, type JSX, type ReactNode } from 'react';
import type { FeedId } from '../../core/models/feed';
import type { SourceRow, SourceState } from '../../core/models/source-state';
import { OptionalFeedsContext } from './optional-feeds-context';
import { OptionalFeedsStore, type OptionalFeedsSnapshot } from './optional-feeds-store';
import { useOptionalFeedsSelector } from './useOptionalFeedsSelector';
import { useSourceRow } from './useSourceRow';

const PENDING_TEXT = 'Checking';

const selectFearGreedSource = (snapshot: OptionalFeedsSnapshot) => snapshot.fearGreed.source;
const selectMvrvZSource = (snapshot: OptionalFeedsSnapshot) => snapshot.mvrvZ.source;
const selectBlockHeightSource = (snapshot: OptionalFeedsSnapshot) => snapshot.blockHeight.source;

export interface OptionalFeedsProviderProps {
  children: ReactNode;
}

interface FeedRowProps {
  id: FeedId;
  label: string;
  order: number;
  state: SourceState;
  retry: () => void;
}

function FeedRow({ id, label, order, state, retry }: FeedRowProps): null {
  const row = useMemo<SourceRow>(
    () => ({ id, label, order, state, pendingText: PENDING_TEXT, retry }),
    [id, label, order, state, retry],
  );
  useSourceRow(row);
  return null;
}

function FeedRows({ store }: { store: OptionalFeedsStore }): JSX.Element {
  const { retry } = store;
  const fearGreed = useOptionalFeedsSelector(selectFearGreedSource);
  const mvrvZ = useOptionalFeedsSelector(selectMvrvZSource);
  const blockHeight = useOptionalFeedsSelector(selectBlockHeightSource);
  return (
    <>
      <FeedRow id="fear-greed" label="Fear & Greed" order={3} state={fearGreed} retry={retry['fear-greed']} />
      <FeedRow id="mvrv-z" label="MVRV Z-score" order={4} state={mvrvZ} retry={retry['mvrv-z']} />
      <FeedRow id="block-height" label="Block height" order={5} state={blockHeight} retry={retry['block-height']} />
    </>
  );
}

export function OptionalFeedsProvider({ children }: OptionalFeedsProviderProps): JSX.Element {
  const [store] = useState(() => new OptionalFeedsStore());

  useEffect(() => {
    store.start();
    return () => store.stop();
  }, [store]);

  return (
    <OptionalFeedsContext value={store}>
      <FeedRows store={store} />
      {children}
    </OptionalFeedsContext>
  );
}
