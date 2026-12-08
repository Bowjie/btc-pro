import type { JSX } from 'react';
import styles from './ChartError.module.css';

export interface ChartErrorProps {
  onRetry: () => void;
  retrying: boolean;
  failedAt: number | null;
}

export function ChartError({ onRetry, retrying, failedAt }: ChartErrorProps): JSX.Element {
  const retry = () => {
    if (!retrying) onRetry();
  };

  return (
    <div className={styles.root}>
      <p key={failedAt ?? 'unknown'} className={styles.message} role="alert">
        Could not load price history from Bitstamp
      </p>
      <button
        type="button"
        className={styles.retry}
        aria-disabled={retrying ? true : undefined}
        aria-busy={retrying ? true : undefined}
        onClick={retry}
      >
        {retrying ? (
          <svg className={styles.spinner} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
            <circle cx="6" cy="6" r="4.2" />
          </svg>
        ) : null}
        {retrying ? 'Retrying' : 'Retry'}
      </button>
      <a className={styles.tradingView} href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">
        Charts by TradingView
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );
}
