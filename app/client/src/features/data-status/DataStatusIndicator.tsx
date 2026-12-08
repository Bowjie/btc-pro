import { useEffect, useId, useMemo, useRef, useState, type FocusEvent, type JSX } from 'react';
import type { DataStatus } from '../../core/models/data-status';
import type { SourceRow, SourceState } from '../../core/models/source-state';
import type { DataStatusInput } from './derive-status';
import { BUILT_IN_SOURCE_IDS } from './source-registry';
import { SourceList } from './SourceList';
import { StatusGlyph, type StatusGlyphKind } from './StatusGlyph';
import { useDataStatus } from './useDataStatus';
import { useSourceRows } from './useSourceRows';
import styles from './DataStatusIndicator.module.css';

export interface DataStatusIndicatorProps extends DataStatusInput {
  candles: SourceState;
  livePrice: SourceState;
  onRetryCandles: () => void;
  onRetryLivePrice: () => void;
}

const GLYPH: Record<DataStatus, StatusGlyphKind> = {
  Connecting: 'reconnecting',
  Live: 'live',
  Polling: 'polling',
  Reconnecting: 'reconnecting',
  Stale: 'stale',
  Offline: 'stale',
};

export function DataStatusIndicator(props: DataStatusIndicatorProps): JSX.Element {
  const { onRetryCandles, onRetryLivePrice, candles, livePrice } = props;
  const reading = useDataStatus(props);
  const registered = useSourceRows();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  const rows = useMemo<SourceRow[]>(
    () => [
      { id: 'candles', label: 'Candles', order: 0, state: candles, pendingText: 'Loading', retry: onRetryCandles },
      { id: 'live-price', label: 'Live price', order: 1, state: livePrice, pendingText: 'Connecting', retry: onRetryLivePrice },
      ...registered.filter((row) => !BUILT_IN_SOURCE_IDS.includes(row.id)),
    ],
    [candles, livePrice, onRetryCandles, onRetryLivePrice, registered],
  );
  const retryable = rows.filter((row) => row.state.kind === 'failed' && row.retry !== undefined);

  const retryFailed = () => {
    for (const row of retryable) row.retry?.();
  };

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const root = rootRef.current;
      if (root && event.target instanceof Node && !root.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      setOpen(false);
      pillRef.current?.focus();
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer, true);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer, true);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const closeOnFocusLeave = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (open && next instanceof Node && !event.currentTarget.contains(next)) setOpen(false);
  };

  return (
    <div ref={rootRef} className={styles.root} onBlur={closeOnFocusLeave}>
      <button
        ref={pillRef}
        type="button"
        className={styles.pill}
        aria-label={`Data status: ${reading.label}`}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
      >
        <StatusGlyph kind={GLYPH[reading.status]} />
        <span>{reading.label}</span>
        <svg className={styles.chevron} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
          <path d="M2.5 4.5 6 8 9.5 4.5" />
        </svg>
      </button>
      <span className="sr-only" role="status">
        Data status: {reading.label}
      </span>
      <SourceList id={listId} hidden={!open} rows={rows} canRetry={retryable.length > 0} onRetry={retryFailed} />
    </div>
  );
}
