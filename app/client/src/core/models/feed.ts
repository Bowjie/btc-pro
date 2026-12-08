import type { SourceState } from './source-state';

export type FeedId = 'fear-greed' | 'mvrv-z' | 'block-height';

export interface DatedPoint {
  time: number;
  value: number;
}

export interface FearGreedPoint extends DatedPoint {
  classification: string;
}

export interface SeriesFeed<P extends DatedPoint> {
  source: SourceState;
  points: readonly P[];
  latest: P | null;
  available: boolean;
  lastSuccessAt: number | null;
}

export interface HalvingEstimate {
  height: number;
  blocksRemaining: number;
  time: number;
  requestedAt: number;
}

export interface BlockHeightFeed {
  source: SourceState;
  height: number | null;
  nextHalving: HalvingEstimate | null;
  lastSuccessAt: number | null;
}

export interface FeedAvailability {
  fearGreed: boolean;
  mvrvZ: boolean;
}
