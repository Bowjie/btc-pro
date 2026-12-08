import { createContext } from 'react';
import type { SourceId, SourceRow, SourceState } from '../../core/models/source-state';

export interface SourceRegistry {
  register(row: SourceRow): void;
  unregister(id: SourceId): void;
}

export const BUILT_IN_SOURCE_IDS: readonly SourceId[] = ['candles', 'live-price'];

export const SourceRegistryContext = createContext<SourceRegistry | null>(null);

export const SourceRowsContext = createContext<readonly SourceRow[] | null>(null);

function sameState(a: SourceState, b: SourceState): boolean {
  if (a.kind === 'pending' || b.kind === 'pending') return a.kind === b.kind;
  if (a.kind === 'ok' || b.kind === 'ok') return a.kind === b.kind && a.at === b.at;
  return a.at === b.at && a.reason === b.reason;
}

export function sameRow(a: SourceRow | undefined, b: SourceRow): boolean {
  return (
    a !== undefined &&
    a.id === b.id &&
    a.label === b.label &&
    a.order === b.order &&
    a.pendingText === b.pendingText &&
    a.retry === b.retry &&
    sameState(a.state, b.state)
  );
}

export function byOrder(a: SourceRow, b: SourceRow): number {
  return a.order - b.order || a.label.localeCompare(b.label);
}
