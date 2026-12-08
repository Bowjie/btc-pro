import type { JSX, ReactNode } from 'react';
import styles from './AttributionFooter.module.css';

function ExternalLink({ href, children }: { href: string; children: ReactNode }): JSX.Element {
  return (
    <a className={styles.link} href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export function AttributionFooter(): JSX.Element {
  return (
    <footer className={styles.footer}>
      <ul className={styles.credits}>
        <li className={styles.credit}>Price data: Bitstamp</li>
        <li className={styles.credit}>
          <ExternalLink href="https://alternative.me/crypto/fear-and-greed-index/">
            Fear &amp; Greed Index: alternative.me
          </ExternalLink>
        </li>
        <li className={styles.credit}>
          <ExternalLink href="https://bitview.space/">MVRV Z-score: Bitview (CC BY 4.0)</ExternalLink>
        </li>
        <li className={styles.credit}>Block height: mempool.space</li>
      </ul>
      <p className={styles.disclaimer}>
        For personal information only. Not financial advice. Indicators describe the past and guarantee nothing.
      </p>
    </footer>
  );
}
