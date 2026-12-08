import type { JSX } from 'react';
import styles from './ChartLoading.module.css';

export interface ChartLoadingProps {
  pagesLoaded: number;
  pagesTotal: number;
}

function wholePages(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

export function ChartLoading({ pagesLoaded, pagesTotal }: ChartLoadingProps): JSX.Element {
  const total = wholePages(pagesTotal);
  const loaded = Math.min(wholePages(pagesLoaded), total);

  return (
    <div className={styles.root}>
      <div className={styles.status} role="status">
        <p className={styles.title}>Loading price history</p>
        <div className={styles.progress} aria-hidden="true">
          {Array.from({ length: total }, (_, index) => (
            <span key={index} className={index < loaded ? `${styles.segment} ${styles.segmentDone}` : styles.segment} />
          ))}
        </div>
        <p className={styles.detail}>{total > 0 ? `${loaded} of ${total} pages loaded` : 'Starting'}</p>
      </div>
      <a className={styles.tradingView} href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">
        Charts by TradingView
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );
}
