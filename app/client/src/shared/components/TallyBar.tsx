import type { CountedState } from '../../core/models/confluence';
import styles from './TallyBar.module.css';

const SEGMENTS: readonly CountedState[] = ['bullish', 'neutral', 'bearish'];

export interface TallyBarProps {
  counts: Readonly<Record<CountedState, number>>;
}

export function TallyBar({ counts }: TallyBarProps) {
  const segments = SEGMENTS.filter((state) => counts[state] > 0);
  return (
    <div
      aria-hidden="true"
      className={`${styles.bar} ${segments.length === 0 ? styles.empty : ''}`}
      data-component="shared/components/TallyBar"
    >
      {segments.map((state) => (
        <span key={state} className={`${styles.segment} ${styles[state]}`} style={{ flexGrow: counts[state] }} />
      ))}
    </div>
  );
}
