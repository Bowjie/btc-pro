import styles from './App.module.css';
import { AttributionFooter, ChartArea, ChartHeader, ChartProvider, useMarketSelector, useMarketStore } from './features/chart';
import { ConfluencePanel, ConfluenceProvider, IndicatorStateLabel } from './features/confluence';
import { DataStatusIndicator, OptionalFeedsProvider, SourceRegistryProvider } from './features/data-status';
import type { IndicatorDefinition } from './core/models/indicator';
import { FearGreedBadge, hasStateSlot, IndicatorChartLayer, IndicatorList, IndicatorProvider } from './features/indicators';
import { AreaFailure } from './shared/components/AreaFailure';
import { ErrorBoundary } from './shared/components/ErrorBoundary';

function HeaderStatus() {
  const store = useMarketStore();
  const startedAt = useMarketSelector((snapshot) => snapshot.startedAt);
  const history = useMarketSelector((snapshot) => snapshot.history);
  const feed = useMarketSelector((snapshot) => snapshot.feed);
  const priceUpdatedAt = useMarketSelector((snapshot) => snapshot.price.updatedAt);
  const cacheWrittenAt = useMarketSelector((snapshot) => snapshot.cache.writtenAt);
  const sources = useMarketSelector((snapshot) => snapshot.sources);
  return (
    <DataStatusIndicator
      startedAt={startedAt}
      history={history}
      feed={feed}
      priceUpdatedAt={priceUpdatedAt}
      cacheWrittenAt={cacheWrittenAt}
      candles={sources.candles}
      livePrice={sources.livePrice}
      onRetryCandles={store.retryCandles}
      onRetryLivePrice={store.retryLivePrice}
    />
  );
}

function renderIndicatorState(definition: IndicatorDefinition) {
  return hasStateSlot(definition) ? <IndicatorStateLabel id={definition.id} /> : null;
}

function ChartScreen() {
  return (
    <div className={styles.page}>
      <ErrorBoundary area="Header" fallback={<AreaFailure variant="bar" />}>
        <ChartHeader badgeSlot={<FearGreedBadge />} statusSlot={<HeaderStatus />} />
      </ErrorBoundary>
      <main className={styles.main}>
        <div className={styles.chartColumn}>
          <ErrorBoundary area="Chart" fallback={<AreaFailure variant="card" />}>
            <ChartArea />
            <IndicatorChartLayer />
          </ErrorBoundary>
          <div className={styles.confluenceArea}>
            <ErrorBoundary area="Confluence" fallback={<AreaFailure variant="card" />}>
              <ConfluencePanel />
            </ErrorBoundary>
          </div>
        </div>
        <ErrorBoundary area="Indicators" fallback={<AreaFailure variant="card" />}>
          <IndicatorList renderState={renderIndicatorState} />
        </ErrorBoundary>
      </main>
      <ErrorBoundary area="Footer" fallback={<AreaFailure variant="bar" />}>
        <AttributionFooter />
      </ErrorBoundary>
    </div>
  );
}

export default function App() {
  return (
    <ChartProvider>
      <SourceRegistryProvider>
        <OptionalFeedsProvider>
          <IndicatorProvider>
            <ConfluenceProvider>
              <ChartScreen />
            </ConfluenceProvider>
          </IndicatorProvider>
        </OptionalFeedsProvider>
      </SourceRegistryProvider>
    </ChartProvider>
  );
}
