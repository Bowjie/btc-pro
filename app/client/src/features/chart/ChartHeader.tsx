import type { ReactNode } from 'react';
import styles from './ChartHeader.module.css';
import { formatPrice, formatSigned } from './format';
import { ScaleControl } from './ScaleControl';
import { TimeframeSwitch } from './TimeframeSwitch';
import { useChartSettings } from './useChartSettings';
import { useDocumentTitle } from './useDocumentTitle';
import { useMarketSelector } from './useMarketSelector';

interface ChartHeaderProps {
  badgeSlot?: ReactNode;
  statusSlot?: ReactNode;
}

const DASH = '—';

export function ChartHeader({ badgeSlot, statusSlot }: ChartHeaderProps) {
  const price = useMarketSelector((snapshot) => snapshot.price);
  const { timeframe, priceScale, setTimeframe, setPriceScale } = useChartSettings();
  useDocumentTitle(price.value);

  const change = price.value !== null && price.dayOpen !== null && price.dayOpen > 0 ? price.value - price.dayOpen : null;
  const percent = change !== null && price.dayOpen ? (change / price.dayOpen) * 100 : null;

  return (
    <header className={styles.header} data-component="features/chart/ChartHeader">
      <div className={styles.quote}>
        <h1 className={styles.pair}>BTC/USD</h1>
        <span className={styles.price}>{price.value === null ? DASH : formatPrice(price.value)}</span>
        {change === null || percent === null ? (
          <span className={styles.changeUnknown}>{DASH}</span>
        ) : (
          <span className={`${styles.change} ${change >= 0 ? styles.up : styles.down}`}>
            {`${formatSigned(change)} (${formatSigned(percent)}%)`}
          </span>
        )}
      </div>
      <TimeframeSwitch value={timeframe} onChange={setTimeframe} />
      <ScaleControl value={priceScale} onChange={(scale) => setPriceScale(timeframe, scale)} />
      <div className={styles.spacer} />
      {badgeSlot ? <div className={styles.badgeSlot}>{badgeSlot}</div> : null}
      {statusSlot}
    </header>
  );
}
