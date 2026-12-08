import { useEffect, useRef } from 'react';
import styles from './ChartArea.module.css';
import { ChartCanvas } from './ChartCanvas';
import { ChartError } from './ChartError';
import { ChartLoading } from './ChartLoading';
import { useMarketSelector } from './useMarketSelector';
import { useMarketStore } from './useMarketStore';

type ChartView = 'chart' | 'error' | 'loading' | 'waiting';

export function ChartArea() {
  const store = useMarketStore();
  const history = useMarketSelector((snapshot) => snapshot.history);
  const hasCandles = useMarketSelector((snapshot) => snapshot.candles['1D'].length > 0);
  const chartRef = useRef<HTMLElement>(null);
  const previousViewRef = useRef<ChartView | null>(null);

  let view: ChartView = 'waiting';
  if (hasCandles) view = 'chart';
  else if (history.offline || history.phase === 'failed') view = 'error';
  else if (history.phase === 'loading' && !history.fromCache) view = 'loading';

  useEffect(() => {
    const previous = previousViewRef.current;
    previousViewRef.current = view;
    if (view !== 'chart' || previous !== 'error') return;
    const active = document.activeElement;
    if (active === null || active === document.body) chartRef.current?.focus();
  }, [view]);

  if (view === 'chart') return <ChartCanvas ref={chartRef} />;
  if (view === 'error') {
    return <ChartError onRetry={store.retryCandles} retrying={history.phase === 'loading'} failedAt={history.failedAt} />;
  }
  if (view === 'loading') return <ChartLoading pagesLoaded={history.pagesLoaded} pagesTotal={history.pagesTotal} />;
  return <div className={styles.placeholder} aria-busy="true" />;
}
