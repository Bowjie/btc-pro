export type SourceState =
  | { kind: 'pending' }
  | { kind: 'ok'; at: number }
  | { kind: 'failed'; reason: string; at: number };

export type SourceId = 'candles' | 'live-price' | (string & {});

export interface SourceRow {
  id: SourceId;
  label: string;
  order: number;
  state: SourceState;
  pendingText?: string;
  retry?: () => void;
}
