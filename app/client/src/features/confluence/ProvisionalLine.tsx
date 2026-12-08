import { timeToCandleClose } from '../../core/confluence/candle-close';
import type { Timeframe } from '../../core/models/timeframe';
import styles from './ContextNotes.module.css';
import { selectStatus } from './confluence-selectors';
import { formatCountdown } from './note-text';
import { useConfluenceSelector } from './useConfluenceSelector';
import { useSecondClock } from './useSecondClock';

export interface ProvisionalLineProps {
  timeframe: Timeframe;
}

export function ProvisionalLine({ timeframe }: ProvisionalLineProps) {
  const status = useConfluenceSelector(selectStatus);
  const now = useSecondClock();
  if (status.status === 'Stale') {
    return <p className={`${styles.line} ${styles.stale}`}>{status.label}</p>;
  }
  return (
    <p className={styles.line}>
      Live — based on the forming candle; readings can change until it closes{' '}
      <span className={styles.countdown}>({formatCountdown(timeToCandleClose(now, timeframe), timeframe)} left)</span>
    </p>
  );
}
