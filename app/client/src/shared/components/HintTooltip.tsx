import styles from './HintTooltip.module.css';

export interface HintTooltipProps {
  whatItDoes: string;
  purpose: string;
}

export function HintTooltip({ whatItDoes, purpose }: HintTooltipProps) {
  return (
    <div role="tooltip" className={styles.hint} data-component="shared/components/HintTooltip">
      <p className={styles.line}>
        <span className={styles.label}>What it does</span>{' '}
        <span className={styles.text}>{whatItDoes}</span>
      </p>
      <p className={styles.line}>
        <span className={styles.label}>Purpose</span> <span className={styles.text}>{purpose}</span>
      </p>
      <p className={styles.details}>Click for details</p>
    </div>
  );
}
