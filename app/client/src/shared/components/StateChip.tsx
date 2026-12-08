import type { IndicatorState, RsiFlag } from '../../core/models/confluence';
import styles from './StateChip.module.css';

export interface StateGlyphProps {
  state: IndicatorState;
}

export function StateGlyph({ state }: StateGlyphProps) {
  return (
    <svg className={styles.glyph} width="11" height="11" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      {state === 'bullish' ? <path className={styles.triangle} d="M6 2.6 10 9.2H2Z" /> : null}
      {state === 'bearish' ? <path className={styles.triangle} d="M2 2.8H10L6 9.4Z" /> : null}
      {state === 'neutral' ? <rect className={styles.bar} x="1.5" y="4.4" width="9" height="3.2" rx="1.6" /> : null}
      {state === 'unavailable' ? <circle className={styles.ring} cx="6" cy="6" r="4" /> : null}
    </svg>
  );
}

export interface StateChipProps {
  state: IndicatorState;
  flag?: RsiFlag | null;
}

export function StateChip({ state, flag = null }: StateChipProps) {
  return (
    <span
      className={`${styles.chip} ${styles[state]} ${flag ? styles.flagged : ''}`}
      data-component="shared/components/StateChip"
      data-state={state}
    >
      <StateGlyph state={state} />
      <span className={styles.text}>
        <span className={styles.word}>{state}</span>
        {flag ? (
          <span className={styles.flag}>
            <span className="sr-only">, </span>
            {flag}
          </span>
        ) : null}
      </span>
    </span>
  );
}
