import type { FeedAvailability } from '../../core/models/feed';
import type { OptionalFeedsSnapshot } from './optional-feeds-store';
import { useOptionalFeedsSelector } from './useOptionalFeedsSelector';

const selectAvailability = (snapshot: OptionalFeedsSnapshot) => snapshot.availability;

export function useFeedAvailability(): FeedAvailability {
  return useOptionalFeedsSelector(selectAvailability);
}
