import { useCallback, useSyncExternalStore } from 'react';
import type { Candle } from '../../core/models/candle';
import type { Timeframe } from '../../core/models/timeframe';
import type { ChartLegendLine, ChartLegendValue } from './chart-api';
import { legendPaneIndex } from './chart-handle';
import { resolveColor } from './css-tokens';
import { formatCandleDate, formatNumber, formatPrice, formatSigned } from './format';
import { useChartHandleStore } from './useChartHandleStore';
import styles from './ValueLegend.module.css';

interface ValueLegendProps {
  timeframe: Timeframe;
  candles: readonly Candle[];
}

const NO_LINES: readonly ChartLegendLine[] = [];
const PANE_SEPARATOR_PX = 1;
const subscribeNothing = () => () => undefined;
const nothing = () => null;
const noLines = () => NO_LINES;
const zero = () => 0;

function findCandle(candles: readonly Candle[], time: number): Candle | null {
  let low = 0;
  let high = candles.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const candle = candles[middle];
    if (candle.time === time) return candle;
    if (candle.time < time) low = middle + 1;
    else high = middle - 1;
  }
  return null;
}

function legendText(item: ChartLegendValue): string {
  if (item.value === null || !Number.isFinite(item.value)) return '—';
  if (item.format === 'percent') return `${formatNumber(item.value * 100, 2)}%`;
  return formatNumber(item.value, 2);
}

function paneOf(line: ChartLegendLine): number {
  return legendPaneIndex(line.target);
}

interface LegendLineRowProps {
  line: ChartLegendLine;
  time: number;
}

function LegendLineRow({ line, time }: LegendLineRowProps) {
  return (
    <div className={styles.row} style={{ color: resolveColor(line.color) }}>
      <span className={styles.name}>{line.name}</span>
      {line.values(time).map((item, index) => (
        <span key={item.label ?? index} style={item.color ? { color: resolveColor(item.color) } : undefined}>
          {item.label ? `${item.label} ` : ''}
          {legendText(item)}
          {item.note ? <span className={styles.note}> {item.note}</span> : null}
        </span>
      ))}
      {line.credit ? (
        <a className={styles.credit} href={line.credit.href} target="_blank" rel="noopener noreferrer">
          {line.credit.label}
        </a>
      ) : null}
    </div>
  );
}

export function ValueLegend({ timeframe, candles }: ValueLegendProps) {
  const handleStore = useChartHandleStore();
  const handle = useSyncExternalStore(handleStore.subscribe, handleStore.get);
  const crosshairTime = useSyncExternalStore(handle?.subscribeCrosshair ?? subscribeNothing, handle?.crosshairTime ?? nothing);
  const lines = useSyncExternalStore(handle?.subscribeLegend ?? subscribeNothing, handle?.legendLines ?? noLines);
  useSyncExternalStore(handle?.subscribeLayout ?? subscribeNothing, handle?.layoutVersion ?? zero);
  const observePriceLegend = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || !handle) return;
      const report = () => {
        handle.setLegendExclusion({
          left: node.offsetLeft,
          top: node.offsetTop,
          right: node.offsetLeft + node.offsetWidth,
          bottom: node.offsetTop + node.offsetHeight,
        });
      };
      const observer = new ResizeObserver(report);
      observer.observe(node);
      report();
      return () => {
        observer.disconnect();
        handle.setLegendExclusion(null);
      };
    },
    [handle],
  );

  const hovered = crosshairTime === null ? null : findCandle(candles, crosshairTime);
  const candle = hovered ?? candles[candles.length - 1];
  if (!candle) return null;

  const change = candle.open === 0 ? 0 : ((candle.close - candle.open) / candle.open) * 100;
  const priceLines = lines.filter((line) => paneOf(line) === 0);
  const lowerPanes = [...new Set(lines.map(paneOf).filter((pane) => pane > 0))].sort((a, b) => a - b);
  const heights = lowerPanes.length > 0 && handle ? handle.paneHeights() : [];
  const paneTop = (pane: number) =>
    heights.slice(0, pane).reduce((sum, height) => sum + height + PANE_SEPARATOR_PX, 0);

  return (
    <>
      <div ref={observePriceLegend} className={styles.legend} data-component="features/chart/ValueLegend">
        <div className={`${styles.row} ${styles.ohlc}`}>
          <span className={styles.name}>{formatCandleDate(candle.time, timeframe)}</span>
          <span>
            <span className={styles.key}>O</span> {formatPrice(candle.open)}
          </span>
          <span>
            <span className={styles.key}>H</span> {formatPrice(candle.high)}
          </span>
          <span>
            <span className={styles.key}>L</span> {formatPrice(candle.low)}
          </span>
          <span>
            <span className={styles.key}>C</span> {formatPrice(candle.close)}
          </span>
          <span className={change >= 0 ? styles.up : styles.down}>{formatSigned(change)}%</span>
          <span>
            <span className={styles.key}>Vol</span> {formatNumber(candle.volume, 2)} BTC
          </span>
        </div>
        {priceLines.map((line) => (
          <LegendLineRow key={line.id} line={line} time={candle.time} />
        ))}
      </div>
      {lowerPanes.map((pane) => (
        <div
          key={pane}
          className={`${styles.legend} ${styles.paneLegend}`}
          style={{ top: paneTop(pane) }}
          data-component="features/chart/ValueLegend"
        >
          {lines
            .filter((line) => paneOf(line) === pane)
            .map((line) => (
              <LegendLineRow key={line.id} line={line} time={candle.time} />
            ))}
        </div>
      ))}
    </>
  );
}
