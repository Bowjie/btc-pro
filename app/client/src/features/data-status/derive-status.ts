import type { DataStatus, DataStatusReading } from '../../core/models/data-status';
import type { FeedState, HistoryState } from '../../core/models/history';
import { formatLocalTime } from './local-time';

export const STALE_AFTER_MS = 60_000;

export interface DataStatusInput {
  startedAt: number | null;
  history: HistoryState;
  feed: FeedState;
  priceUpdatedAt: number | null;
  cacheWrittenAt: number | null;
}

function reading(status: DataStatus, lastUpdatedAt: number | null): DataStatusReading {
  return { status, label: status, lastUpdatedAt };
}

export function staleLabel(lastUpdatedAt: number | null): string {
  return lastUpdatedAt === null ? 'Stale' : `Stale — last updated ${formatLocalTime(lastUpdatedAt)}`;
}

function staleReading(lastUpdatedAt: number | null): DataStatusReading {
  return { status: 'Stale', label: staleLabel(lastUpdatedAt), lastUpdatedAt };
}

export function deriveDataStatus(input: DataStatusInput, now: number): DataStatusReading {
  const { cacheOnly } = input.history;
  const lastUpdatedAt = cacheOnly ? input.cacheWrittenAt : (input.priceUpdatedAt ?? input.cacheWrittenAt);
  if (input.history.offline) return reading('Offline', lastUpdatedAt);
  const reference = input.priceUpdatedAt ?? input.startedAt;
  if (reference !== null && now - reference > STALE_AFTER_MS) return staleReading(lastUpdatedAt);
  if (input.feed.firstLiveAt === null) return reading('Connecting', lastUpdatedAt);
  if (cacheOnly) return staleReading(lastUpdatedAt);
  if (input.feed.stream === 'live') return reading('Live', lastUpdatedAt);
  if (input.feed.deliveredSinceDrop) return reading('Polling', lastUpdatedAt);
  return reading('Reconnecting', lastUpdatedAt);
}
