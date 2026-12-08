import { useId, type ReactNode } from 'react';
import type { Tally as TallyReading } from '../../core/models/confluence';
import { StateGlyph } from '../../shared/components/StateChip';
import { TallyBar } from '../../shared/components/TallyBar';
import styles from './Tally.module.css';
import { COUNTED_STATES, indicatorNames, MEMBER_ROWS, STATE_LABELS } from './tally-labels';

export interface TallyProps {
  title: string;
  tally: TallyReading;
  children?: ReactNode;
}

export function Tally({ title, tally, children }: TallyProps) {
  const headingId = useId();
  const rows = MEMBER_ROWS.filter((state) => tally.members[state].length > 0);
  return (
    <section className={styles.card} aria-labelledby={headingId} data-component="features/confluence/Tally">
      <div className={styles.header}>
        <h2 id={headingId} className={styles.title}>
          {title}
        </h2>
        {tally.available < tally.total ? (
          <span className={styles.available}>
            {tally.available} of {tally.total} available
          </span>
        ) : null}
      </div>
      <ul className={styles.counts}>
        {COUNTED_STATES.map((state) => (
          <li key={state} className={styles.count}>
            <span className={`${styles.number} ${tally.counts[state] === 0 ? styles.zero : ''}`}>
              {tally.counts[state]}
            </span>
            <span className={`${styles.label} ${styles[state]}`}>
              <StateGlyph state={state} />
              {STATE_LABELS[state]}
            </span>
          </li>
        ))}
      </ul>
      <TallyBar counts={tally.counts} />
      {rows.length > 0 ? (
        <dl className={styles.members}>
          {rows.map((state) => (
            <div key={state} className={styles.member}>
              <dt className={`${styles.memberState} ${styles[state]}`}>{STATE_LABELS[state]}</dt>
              <dd className={styles.memberNames}>{indicatorNames(tally.members[state])}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {children ? <p className={styles.footnote}>{children}</p> : null}
    </section>
  );
}
