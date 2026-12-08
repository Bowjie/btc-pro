import type { BlockHeightFeed, HalvingEstimate } from '../../core/models/feed';
import type { OptionalFeedsSnapshot } from './optional-feeds-store';
import { useOptionalFeedsSelector } from './useOptionalFeedsSelector';

const selectFeed = (snapshot: OptionalFeedsSnapshot) => snapshot.blockHeight;
const selectNextHalving = (snapshot: OptionalFeedsSnapshot) => snapshot.blockHeight.nextHalving;

export function useBlockHeightFeed(): BlockHeightFeed {
  return useOptionalFeedsSelector(selectFeed);
}

export function useNextHalving(): HalvingEstimate | null {
  return useOptionalFeedsSelector(selectNextHalving);
}
