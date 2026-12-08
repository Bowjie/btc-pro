import { useMemo } from 'react';
import type { FeedAvailability } from '../../core/models/feed';
import type { IndicatorLatestValues, IndicatorResult } from '../../core/models/indicator';
import type { Timeframe } from '../../core/models/timeframe';
import { useFeedAvailability } from '../data-status';
import type { FeedStatuses } from './feed-status';
import { useFeedStatuses } from './useFeedStatuses';
import { useIndicatorSnapshot } from './useIndicatorSnapshot';

export interface IndicatorReadings {
  timeframe: Timeframe;
  result: IndicatorResult | null;
  latest: IndicatorLatestValues | null;
  latestDailyTime: number | null;
  availability: FeedAvailability;
  feeds: FeedStatuses;
  version: number;
}

export function useIndicatorReadings(): IndicatorReadings {
  const snapshot = useIndicatorSnapshot();
  const availability = useFeedAvailability();
  const feeds = useFeedStatuses();
  return useMemo(
    () => ({
      timeframe: snapshot.timeframe,
      result: snapshot.result,
      latest: snapshot.latest,
      latestDailyTime: snapshot.latestDailyTime,
      availability,
      feeds,
      version: snapshot.version,
    }),
    [snapshot, availability, feeds],
  );
}
