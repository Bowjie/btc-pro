import { Button } from './Button';
import styles from './AreaFailure.module.css';

interface AreaFailureProps {
  variant: 'bar' | 'card';
}

export function AreaFailure({ variant }: AreaFailureProps) {
  return (
    <div role="alert" className={variant === 'card' ? `${styles.area} ${styles.card}` : `${styles.area} ${styles.bar}`}>
      <p className={styles.text}>This part of the screen stopped working. Reload the page to try again.</p>
      <Button size="sm" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </div>
  );
}
