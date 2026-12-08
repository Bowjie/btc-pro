import { useMemo } from 'react';
import { useFearGreedFeed, useMvrvZFeed } from '../data-status';
import { feedStatusOf, type FeedStatuses } from './feed-status';

export function useFeedStatuses(): FeedStatuses {
  const fearGreed = feedStatusOf(useFearGreedFeed());
  const mvrvZ = feedStatusOf(useMvrvZFeed());
  return useMemo(() => ({ 'fear-greed': fearGreed, 'mvrv-z': mvrvZ }), [fearGreed, mvrvZ]);
}
