import type { ContextNotes as ContextNotesReading } from '../../core/models/confluence';
import type { Timeframe } from '../../core/models/timeframe';
import styles from './ContextNotes.module.css';
import { bollingerText, halvingText, volumeText } from './note-text';
import { ProvisionalLine } from './ProvisionalLine';

export interface ContextNotesProps {
  timeframe: Timeframe;
  notes: ContextNotesReading;
}

export function ContextNotes({ timeframe, notes }: ContextNotesProps) {
  return (
    <section className={styles.card} aria-label="Context notes" data-component="features/confluence/ContextNotes">
      <dl className={styles.notes}>
        <div className={styles.note}>
          <dt className={styles.term}>Bollinger Bands · {timeframe}</dt>
          <dd className={styles.value}>{bollingerText(notes.bollinger)}</dd>
        </div>
        <div className={styles.note}>
          <dt className={styles.term}>Volume · {timeframe}</dt>
          <dd className={styles.value}>{volumeText(notes.volume)}</dd>
        </div>
        <div className={styles.note}>
          <dt className={styles.term}>Halving</dt>
          <dd className={styles.value}>{halvingText(notes.halving)}</dd>
        </div>
      </dl>
      <div className={styles.footer}>
        <ProvisionalLine timeframe={timeframe} />
        <p className={styles.line}>No indicator set guarantees results.</p>
      </div>
    </section>
  );
}
