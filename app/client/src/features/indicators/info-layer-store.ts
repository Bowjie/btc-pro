import type { IndicatorId } from '../../core/models/indicator';
import type { InfoAnchor } from './info-anchor';

export type InfoLayerKind = 'hint' | 'note';

export interface InfoLayer {
  readonly id: IndicatorId;
  readonly kind: InfoLayerKind;
  readonly anchor: InfoAnchor;
}

export interface InfoLayerStore {
  subscribe(listener: () => void): () => void;
  getSnapshot(): InfoLayer | null;
  showHint(id: IndicatorId, anchor: InfoAnchor): void;
  openNote(id: IndicatorId, anchor: InfoAnchor): void;
  close(id: IndicatorId, kind: InfoLayerKind): void;
  relayout(id: IndicatorId, anchor: InfoAnchor): void;
}

export function createInfoLayerStore(): InfoLayerStore {
  let active: InfoLayer | null = null;
  const listeners = new Set<() => void>();

  const set = (next: InfoLayer | null) => {
    if (next === active) return;
    active = next;
    for (const listener of listeners) listener();
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => active,
    showHint(id, anchor) {
      if (active?.kind === 'note') return;
      if (active?.id === id && active.kind === 'hint') return;
      set({ id, kind: 'hint', anchor });
    },
    openNote(id, anchor) {
      set({ id, kind: 'note', anchor });
    },
    close(id, kind) {
      if (active?.id === id && active.kind === kind) set(null);
    },
    relayout(id, anchor) {
      if (active?.id !== id || sameAnchor(active.anchor, anchor)) return;
      set({ ...active, anchor });
    },
  };
}

function sameAnchor(a: InfoAnchor, b: InfoAnchor): boolean {
  return (
    a.rowTop === b.rowTop &&
    a.rowBottom === b.rowBottom &&
    a.controlLeft === b.controlLeft &&
    a.listLeft === b.listLeft &&
    a.viewportWidth === b.viewportWidth &&
    a.viewportHeight === b.viewportHeight
  );
}
