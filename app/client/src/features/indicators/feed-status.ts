import type { DatedPoint, SeriesFeed } from '../../core/models/feed';
import type { IndicatorFeedId } from '../../core/models/indicator';

export type FeedStatus = 'pending' | 'available' | 'unavailable';

export type FeedStatuses = Readonly<Record<IndicatorFeedId, FeedStatus>>;

export const FEAR_GREED_CREDIT = {
  label: 'alternative.me',
  href: 'https://alternative.me/crypto/fear-and-greed-index/',
} as const;

export function feedStatusOf(feed: SeriesFeed<DatedPoint>): FeedStatus {
  if (feed.available) return 'available';
  return feed.source.kind === 'pending' ? 'pending' : 'unavailable';
}
