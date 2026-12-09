import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
  PriceScaleMode,
  createChart,
  type CandlestickData,
  type ChartOptions,
  type DeepPartial,
  type IChartApi,
  type ISeriesApi,
  type LogicalRange,
  type MouseEventParams,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { useEffect, useRef, type Ref } from 'react';
import type { Candle } from '../../core/models/candle';
import type { Timeframe } from '../../core/models/timeframe';
import { ResetIcon } from '../../shared/components/ResetIcon';
import { loadAxisFont, resolveAxisFont } from './axis-font';
import { createChartHandle, priceFormatFor, type ChartHandleInternal } from './chart-handle';
import styles from './ChartCanvas.module.css';
import { readTokenNumber, resolveColor } from './css-tokens';
import { formatCandleDate } from './format';
import { useChartHandleStore } from './useChartHandleStore';
import { useChartSettings } from './useChartSettings';
import { useMarketSelector } from './useMarketSelector';
import { ValueLegend } from './ValueLegend';

const DEFAULT_VISIBLE_CANDLES: Record<Timeframe, number> = { '1D': 365, '1W': 208, '1M': Number.POSITIVE_INFINITY };
const RIGHT_PADDING_BARS: Record<Timeframe, number> = { '1D': 8, '1W': 5, '1M': 4 };
const LIBRARY_MIN_BAR_SPACING = 0.5;
const CROSSHAIR_OPACITY = 0.55;
const PRICE_SCALE_MARGIN = 0.08;

interface ChartRuntime {
  chart: IChartApi;
  candles: ISeriesApi<'Candlestick'>;
  handle: ChartHandleInternal;
  minBarSpacing: number;
  defaultRangeActive: boolean;
  syncLayout: () => void;
}

interface AppliedData {
  timeframe: Timeframe;
  dataVersion: number;
  tickVersion: number;
  count: number;
}

function toBar(candle: Candle): CandlestickData<Time> {
  return { time: candle.time as UTCTimestamp, open: candle.open, high: candle.high, low: candle.low, close: candle.close };
}

function timeFormatter(timeframe: Timeframe) {
  return (time: Time) => (typeof time === 'number' ? formatCandleDate(time, timeframe) : String(time));
}

function chartOptions(timeframe: Timeframe, fontFamily: string): DeepPartial<ChartOptions> {
  const crosshairLine = {
    color: resolveColor('--color-text-muted', CROSSHAIR_OPACITY),
    width: 1 as const,
    style: LineStyle.Solid,
    labelBackgroundColor: resolveColor('--color-surface-hover'),
  };
  return {
    layout: {
      background: { type: ColorType.Solid, color: resolveColor('--color-surface-chart') },
      textColor: resolveColor('--color-text-muted'),
      fontSize: readTokenNumber('--font-size-2xs'),
      ...(fontFamily ? { fontFamily } : {}),
      attributionLogo: true,
      panes: {
        separatorColor: resolveColor('--color-border-subtle'),
        separatorHoverColor: resolveColor('--color-surface-hover'),
      },
    },
    localization: {
      locale: 'en-US',
      timeFormatter: timeFormatter(timeframe),
    },
    grid: {
      vertLines: { visible: false },
      horzLines: { visible: true, color: resolveColor('--color-border-subtle'), style: LineStyle.Solid },
    },
    rightPriceScale: {
      borderVisible: false,
      entireTextOnly: true,
      minimumWidth: readTokenNumber('--size-price-axis'),
      scaleMargins: { top: PRICE_SCALE_MARGIN, bottom: PRICE_SCALE_MARGIN },
    },
    timeScale: {
      borderVisible: true,
      borderColor: resolveColor('--color-border-subtle'),
      fixLeftEdge: true,
      rightOffset: RIGHT_PADDING_BARS[timeframe],
      minimumHeight: readTokenNumber('--size-time-axis'),
    },
    crosshair: {
      mode: CrosshairMode.Normal,
      vertLine: crosshairLine,
      horzLine: crosshairLine,
    },
    handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
    handleScale: {
      mouseWheel: true,
      pinch: true,
      axisPressedMouseMove: { time: true, price: true },
      axisDoubleClickReset: { time: true, price: true },
    },
  };
}

function applyDefaultRange(runtime: ChartRuntime, timeframe: Timeframe, count: number): void {
  if (count === 0) return;
  const visible = DEFAULT_VISIBLE_CANDLES[timeframe];
  const first = Number.isFinite(visible) ? Math.max(0, count - visible) : 0;
  runtime.defaultRangeActive = true;
  runtime.chart.timeScale().setVisibleLogicalRange({
    from: Math.max(0, first - 0.5),
    to: count - 1 + RIGHT_PADDING_BARS[timeframe] + 0.5,
  });
}

function syncMinBarSpacing(runtime: ChartRuntime, timeframe: Timeframe, count: number): void {
  const width = runtime.chart.timeScale().width();
  if (width <= 0 || count === 0) return;
  const target = width / (count + RIGHT_PADDING_BARS[timeframe] + 1);
  if (Math.abs(target - runtime.minBarSpacing) < 1e-6) return;
  runtime.minBarSpacing = target;
  runtime.chart.applyOptions({ timeScale: { minBarSpacing: target } });
}

interface ChartCanvasProps {
  ref?: Ref<HTMLElement>;
}

export function ChartCanvas({ ref }: ChartCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const resetButtonRef = useRef<HTMLButtonElement>(null);
  const runtimeRef = useRef<ChartRuntime | null>(null);
  const appliedRef = useRef<AppliedData | null>(null);
  const layoutFrameRef = useRef(0);
  const handleStore = useChartHandleStore();
  const { timeframe, priceScale } = useChartSettings();
  const candles = useMarketSelector((snapshot) => snapshot.candles[timeframe]);
  const dataVersion = useMarketSelector((snapshot) => snapshot.dataVersion);
  const tickVersion = useMarketSelector((snapshot) => snapshot.tickVersion);
  const settingsRef = useRef({ timeframe, count: candles.length });

  useEffect(() => {
    settingsRef.current = { timeframe, count: candles.length };
  }, [timeframe, candles.length]);

  useEffect(() => {
    const container = containerRef.current;
    const card = container?.parentElement;
    if (!container || !card) return;
    const initial = settingsRef.current;
    const axisFont = resolveAxisFont();
    const chart = createChart(container, chartOptions(initial.timeframe, axisFont.initialFamily));
    const candleUp = resolveColor('--color-up');
    const candleDown = resolveColor('--color-down');
    const candleSeries = chart.addSeries(
      CandlestickSeries,
      {
        upColor: candleUp,
        downColor: candleDown,
        borderVisible: true,
        borderUpColor: candleUp,
        borderDownColor: candleDown,
        wickVisible: true,
        wickUpColor: candleUp,
        wickDownColor: candleDown,
        priceLineVisible: true,
        priceLineWidth: 1,
        priceLineStyle: LineStyle.SparseDotted,
        lastValueVisible: true,
        priceFormat: priceFormatFor('price'),
      },
      0,
    );
    const handle = createChartHandle(chart, candleSeries);
    const resetButton = resetButtonRef.current;
    const reportResetButton = () => {
      if (!resetButton) return;
      handle.setResetExclusion({
        left: resetButton.offsetLeft,
        top: resetButton.offsetTop,
        right: resetButton.offsetLeft + resetButton.offsetWidth,
        bottom: resetButton.offsetTop + resetButton.offsetHeight,
      });
    };
    const containerObserver = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (entry) chart.resize(entry.contentRect.width, entry.contentRect.height);
    });
    containerObserver.observe(container);
    const resetButtonObserver = new ResizeObserver(reportResetButton);
    if (resetButton) resetButtonObserver.observe(resetButton);
    const syncLayout = () => {
      cancelAnimationFrame(layoutFrameRef.current);
      layoutFrameRef.current = requestAnimationFrame(() => {
        if (runtimeRef.current !== runtime) return;
        const { timeframe: currentTimeframe, count } = settingsRef.current;
        syncMinBarSpacing(runtime, currentTimeframe, count);
        if (runtime.defaultRangeActive) applyDefaultRange(runtime, currentTimeframe, count);
        card.style.setProperty('--chart-price-axis-width', `${chart.priceScale('right').width()}px`);
        card.style.setProperty('--chart-time-axis-height', `${chart.timeScale().height()}px`);
        reportResetButton();
        handle.notifyLayout();
      });
    };
    const runtime: ChartRuntime = {
      chart,
      candles: candleSeries,
      handle,
      minBarSpacing: LIBRARY_MIN_BAR_SPACING,
      defaultRangeActive: false,
      syncLayout,
    };
    runtimeRef.current = runtime;
    const onCrosshairMove = (param: MouseEventParams<Time>) => {
      handle.setCrosshairTime(param.point && typeof param.time === 'number' ? param.time : null);
    };
    const onRangeChange = (range: LogicalRange | null) => {
      const { timeframe: currentTimeframe, count } = settingsRef.current;
      if (!range || count === 0) return;
      const padding = RIGHT_PADDING_BARS[currentTimeframe];
      if (range.to - (count - 1) <= padding + 1) return;
      queueMicrotask(() => {
        if (runtimeRef.current === runtime) chart.timeScale().scrollToPosition(padding, false);
      });
    };
    const onUserNavigate = () => {
      runtime.defaultRangeActive = false;
    };
    container.addEventListener('pointerdown', onUserNavigate, { capture: true, passive: true });
    container.addEventListener('wheel', onUserNavigate, { capture: true, passive: true });
    window.addEventListener('pointerup', syncLayout, { passive: true });
    chart.subscribeCrosshairMove(onCrosshairMove);
    chart.timeScale().subscribeSizeChange(syncLayout);
    chart.timeScale().subscribeVisibleLogicalRangeChange(onRangeChange);
    handleStore.set(handle);

    let active = true;
    if (!axisFont.loaded) {
      loadAxisFont(axisFont).then(() => {
        if (active) chart.applyOptions({ layout: { fontFamily: axisFont.family } });
      });
    }

    return () => {
      active = false;
      cancelAnimationFrame(layoutFrameRef.current);
      containerObserver.disconnect();
      resetButtonObserver.disconnect();
      if (handleStore.get() === handle) handleStore.set(null);
      handle.dispose();
      container.removeEventListener('pointerdown', onUserNavigate, { capture: true });
      container.removeEventListener('wheel', onUserNavigate, { capture: true });
      window.removeEventListener('pointerup', syncLayout);
      chart.unsubscribeCrosshairMove(onCrosshairMove);
      chart.timeScale().unsubscribeSizeChange(syncLayout);
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(onRangeChange);
      chart.remove();
      runtimeRef.current = null;
      appliedRef.current = null;
    };
  }, [handleStore]);

  useEffect(() => {
    runtimeRef.current?.chart.applyOptions({ localization: { timeFormatter: timeFormatter(timeframe) } });
  }, [timeframe]);

  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    const applied = appliedRef.current;
    const timeframeChanged = !applied || applied.timeframe !== timeframe;
    if (timeframeChanged || applied.dataVersion !== dataVersion || applied.count === 0) {
      runtime.candles.setData(candles.map(toBar));
      syncMinBarSpacing(runtime, timeframe, candles.length);
      if (timeframeChanged || applied.count === 0) applyDefaultRange(runtime, timeframe, candles.length);
      runtime.syncLayout();
    } else if (applied.tickVersion !== tickVersion) {
      const latest = candles[candles.length - 1];
      if (latest) runtime.candles.update(toBar(latest));
    }
    appliedRef.current = {
      timeframe,
      dataVersion,
      tickVersion,
      count: candles.length,
    };
  }, [candles, timeframe, dataVersion, tickVersion]);

  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    runtime.candles.priceScale().applyOptions({
      mode: priceScale === 'log' ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal,
      autoScale: true,
    });
    runtime.handle.keepLowerPanesLinear();
    runtime.syncLayout();
  }, [priceScale, timeframe]);

  const resetView = () => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    runtime.candles.priceScale().applyOptions({ autoScale: true });
    applyDefaultRange(runtime, timeframe, candles.length);
  };

  return (
    <section
      ref={ref}
      tabIndex={-1}
      className={styles.card}
      aria-label={`BTC/USD candlestick chart, ${timeframe}`}
      data-component="features/chart/ChartCanvas"
    >
      <button ref={resetButtonRef} type="button" className={styles.resetView} onClick={resetView}>
        <ResetIcon />
        Reset view
      </button>
      <div ref={containerRef} className={styles.canvas} data-component="features/chart/PricePane" />
      <ValueLegend timeframe={timeframe} candles={candles} />
      <span className={styles.utc} aria-hidden="true">
        UTC
      </span>
    </section>
  );
}
