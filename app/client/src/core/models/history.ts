export type HistoryPhase = 'idle' | 'loading' | 'ready' | 'failed';

export interface HistoryState {
  phase: HistoryPhase;
  pagesLoaded: number;
  pagesTotal: number;
  fromCache: boolean;
  offline: boolean;
  cacheOnly: boolean;
  failedAt: number | null;
}

export type StreamState = 'idle' | 'connecting' | 'live' | 'down';

export interface FeedState {
  stream: StreamState;
  downSince: number | null;
  deliveredSinceDrop: boolean;
  firstLiveAt: number | null;
}
