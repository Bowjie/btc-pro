import { useId, type JSX } from 'react';
import type { SourceRow, SourceState } from '../../core/models/source-state';
import { formatLocalTime, toIsoString } from './local-time';
import styles from './SourceList.module.css';

const DEFAULT_PENDING_TEXT = 'Checking';

export interface SourceListProps {
  id: string;
  hidden: boolean;
  rows: readonly SourceRow[];
  canRetry: boolean;
  onRetry: () => void;
}

function StateIcon({ state }: { state: SourceState }): JSX.Element {
  if (state.kind === 'ok') {
    return (
      <svg className={`${styles.icon} ${styles.iconOk}`} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
        <path d="M2.4 6.4 5 8.9 9.6 3.6" />
      </svg>
    );
  }
  if (state.kind === 'failed') {
    return (
      <svg className={`${styles.icon} ${styles.iconFailed}`} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
        <path d="M3.2 3.2 8.8 8.8M8.8 3.2 3.2 8.8" />
      </svg>
    );
  }
  return (
    <svg className={`${styles.icon} ${styles.iconPending}`} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <circle cx="6" cy="6" r="4.2" />
    </svg>
  );
}

function StateText({ row }: { row: SourceRow }): JSX.Element {
  const { state } = row;
  if (state.kind === 'ok') return <span className={styles.ok}>OK</span>;
  if (state.kind === 'failed') {
    return (
      <>
        <span className={styles.failure}>Failed: {state.reason}</span>
        <time className={styles.time} dateTime={toIsoString(state.at)}>
          <span className="sr-only">at </span>
          {formatLocalTime(state.at)}
        </time>
      </>
    );
  }
  return <span className={styles.pending}>{row.pendingText ?? DEFAULT_PENDING_TEXT}</span>;
}

export function SourceList({ id, hidden, rows, canRetry, onRetry }: SourceListProps): JSX.Element {
  const headingId = useId();

  const retry = () => {
    if (canRetry) onRetry();
  };

  return (
    <section id={id} className={styles.panel} aria-labelledby={headingId} hidden={hidden}>
      <div className={styles.head}>
        <h2 id={headingId} className={styles.heading}>
          Sources
        </h2>
        <button type="button" className={styles.retry} aria-disabled={canRetry ? undefined : true} onClick={retry}>
          Retry
        </button>
      </div>
      <ul className={styles.rows}>
        {rows.map((row) => (
          <li key={row.id} className={styles.row}>
            <span className={styles.name}>{row.label}</span>
            <StateIcon state={row.state} />
            <StateText row={row} />
          </li>
        ))}
      </ul>
    </section>
  );
}
