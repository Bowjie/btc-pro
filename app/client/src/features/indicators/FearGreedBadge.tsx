import { useFearGreedFeed } from '../data-status';
import styles from './FearGreedBadge.module.css';
import { FEAR_GREED_CREDIT, feedStatusOf } from './feed-status';

export function FearGreedBadge() {
  const feed = useFearGreedFeed();
  const status = feedStatusOf(feed);
  const latest = feed.latest;
  return (
    <div className={styles.badge} data-component="features/indicators/FearGreedBadge">
      {status === 'unavailable' ? (
        <span className={`${styles.pill} ${styles.unavailable}`}>
          <span className={styles.label}>Fear &amp; Greed</span>
          <span className={styles.state}>{' unavailable'}</span>
        </span>
      ) : (
        <span className={styles.pill}>
          <span className={styles.label}>Fear &amp; Greed</span>
          <span className={styles.value}>
            {status === 'available' && latest ? `${Math.round(latest.value)} · ${latest.classification}` : '—'}
          </span>
        </span>
      )}
      <a href={FEAR_GREED_CREDIT.href} target="_blank" rel="noopener noreferrer">
        {FEAR_GREED_CREDIT.label}
      </a>
    </div>
  );
}
