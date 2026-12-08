import type { FearGreedPoint, SeriesFeed } from '../../core/models/feed';
import type { OptionalFeedsSnapshot } from './optional-feeds-store';
import { useOptionalFeedsSelector } from './useOptionalFeedsSelector';

const selectFeed = (snapshot: OptionalFeedsSnapshot) => snapshot.fearGreed;
const selectPoints = (snapshot: OptionalFeedsSnapshot) => snapshot.fearGreed.points;
const selectLatest = (snapshot: OptionalFeedsSnapshot) => snapshot.fearGreed.latest;

export function useFearGreedFeed(): SeriesFeed<FearGreedPoint> {
  return useOptionalFeedsSelector(selectFeed);
}

export function useFearGreedPoints(): readonly FearGreedPoint[] {
  return useOptionalFeedsSelector(selectPoints);
}

export function useFearGreedLatest(): FearGreedPoint | null {
  return useOptionalFeedsSelector(selectLatest);
}
