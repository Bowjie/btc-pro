import type { DatedPoint, SeriesFeed } from '../../core/models/feed';
import type { OptionalFeedsSnapshot } from './optional-feeds-store';
import { useOptionalFeedsSelector } from './useOptionalFeedsSelector';

const selectFeed = (snapshot: OptionalFeedsSnapshot) => snapshot.mvrvZ;
const selectPoints = (snapshot: OptionalFeedsSnapshot) => snapshot.mvrvZ.points;
const selectLatest = (snapshot: OptionalFeedsSnapshot) => snapshot.mvrvZ.latest;

export function useMvrvZFeed(): SeriesFeed<DatedPoint> {
  return useOptionalFeedsSelector(selectFeed);
}

export function useMvrvZPoints(): readonly DatedPoint[] {
  return useOptionalFeedsSelector(selectPoints);
}

export function useMvrvZLatest(): DatedPoint | null {
  return useOptionalFeedsSelector(selectLatest);
}
