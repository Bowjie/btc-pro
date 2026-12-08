import {
  AreaSeries,
  HistogramSeries,
  LineSeries,
  LineStyle,
  PriceScaleMode,
  createSeriesMarkers,
  type AutoscaleInfoProvider,
  type AreaSeriesPartialOptions,
  type HistogramSeriesPartialOptions,
  type IChartApi,
  type IPaneApi,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type LineSeriesPartialOptions,
  type LineWidth,
  type PriceFormatCustom,
  type SeriesMarker,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import type {
  ChartAxisLabel,
  ChartBand,
  ChartBandOptions,
  ChartHandle,
  ChartLineWidth,
  ChartLegendLine,
  ChartLegendTarget,
  ChartLineStyle,
  ChartMarker,
  ChartPane,
  ChartPointMarkers,
  ChartPriceLine,
  ChartSeries,
  ChartSeriesOptions,
  ChartSeriesPoint,
  ChartTickLabels,
  ChartTimeMarkers,
  ChartValueFormat,
} from './chart-api';
import {
  AxisLabelsPrimitive,
  BandPrimitive,
  MarkerLabelBoard,
  PointMarkersPrimitive,
  TimeMarkersPrimitive,
  type LabelRect,
} from './chart-primitives';
import { readTokenNumber, resolveColor } from './css-tokens';
import { formatNumber } from './format';
import { ValueStore } from './value-store';

const LINE_STYLES: Record<ChartLineStyle, LineStyle> = {
  solid: LineStyle.Solid,
  dotted: LineStyle.SparseDotted,
  dashed: LineStyle.Dashed,
};

const hiddenTickmarks = (prices: readonly number[]) => prices.map(() => '');

export function priceFormatFor(format: ChartValueFormat, tickLabels: ChartTickLabels = 'auto'): PriceFormatCustom {
  const decimals = format === 'volume' ? 0 : 2;
  return {
    type: 'custom',
    minMove: 0.01,
    formatter: (price: number) => formatNumber(price, decimals),
    ...(tickLabels === 'hidden' ? { tickmarksFormatter: hiddenTickmarks } : {}),
  };
}

export function legendPaneIndex(target: ChartLegendTarget): number {
  if (target === 'price') return 0;
  return 'paneIndex' in target ? target.paneIndex() : target.index();
}

export interface ChartHandleInternal extends ChartHandle {
  legendLines(): readonly ChartLegendLine[];
  subscribeLegend(listener: () => void): () => void;
  layoutVersion(): number;
  notifyLayout(): void;
  keepLowerPanesLinear(): void;
  setLegendExclusion(rect: LabelRect | null): void;
  setResetExclusion(rect: LabelRect | null): void;
  setCrosshairTime(time: number | null): void;
  dispose(): void;
}

interface OwnedSeries {
  destroy(): void;
}

interface PaneRecord {
  api: IPaneApi<Time>;
  removed: boolean;
  series: Set<OwnedSeries>;
}

const INERT_BAND: ChartBand = {
  setData: () => undefined,
  refresh: () => undefined,
  remove: () => undefined,
};

const INERT_MARKERS: ChartPointMarkers & ChartTimeMarkers = {
  setMarkers: () => undefined,
  remove: () => undefined,
};

const INERT_SERIES: ChartSeries = {
  setData: () => undefined,
  update: () => undefined,
  setMarkers: () => undefined,
  addPriceLine: () => () => undefined,
  addAxisLabels: () => () => undefined,
  paneIndex: () => -1,
  removed: () => true,
  remove: () => undefined,
};

const INERT_PANE: ChartPane = {
  index: () => -1,
  height: () => 0,
  setHeight: () => undefined,
  setStretch: () => undefined,
  removed: () => true,
  remove: () => undefined,
};

function lineWidthOf(width: ChartLineWidth | undefined): LineWidth {
  if (width === undefined) return 2;
  return (typeof width === 'number' ? width : readTokenNumber(width)) as LineWidth;
}

function autoscaleProvider(options: ChartSeriesOptions, autoscale: boolean): AutoscaleInfoProvider | undefined {
  const fixed = options.fixedRange;
  if (fixed) return () => ({ priceRange: { minValue: fixed.min, maxValue: fixed.max } });
  if (!autoscale) return () => null;
  const include = options.autoscaleInclude ?? [];
  if (include.length === 0) return undefined;
  const low = Math.min(...include);
  const high = Math.max(...include);
  return (base) => {
    const info = base();
    const range = info?.priceRange ?? null;
    const priceRange = range
      ? { minValue: Math.min(range.minValue, low), maxValue: Math.max(range.maxValue, high) }
      : { minValue: low, maxValue: high };
    return { ...info, priceRange };
  };
}

function pointMapper(options: ChartSeriesOptions) {
  const opacity = options.opacity ?? 1;
  const colors = new Map<string, string>();
  const colorOf = (token: ChartSeriesPoint['color'] & string) => {
    let color = colors.get(token);
    if (color === undefined) {
      color = resolveColor(token, opacity);
      colors.set(token, color);
    }
    return color;
  };
  const hidden = options.kind === 'line' ? resolveColor(options.color, 0) : null;
  return (point: ChartSeriesPoint) => {
    const time = point.time as UTCTimestamp;
    const value = point.value;
    if (value === undefined || !Number.isFinite(value)) return { time };
    if (point.gapAfter && hidden !== null) return { time, value, color: hidden };
    return point.color ? { time, value, color: colorOf(point.color) } : { time, value };
  };
}

export function createChartHandle(chart: IChartApi, priceSeries: ISeriesApi<SeriesType>): ChartHandleInternal {
  let disposed = false;
  const legend = new ValueStore<readonly ChartLegendLine[]>([]);
  const crosshair = new ValueStore<number | null>(null);
  const layout = new ValueStore(0);
  const panes = new WeakMap<ChartPane, PaneRecord>();
  const seriesApis = new WeakMap<ChartSeries, { series: ISeriesApi<SeriesType>; owned: Set<OwnedSeries> }>();
  const labelBoard = new MarkerLabelBoard();
  const bumpLayout = () => layout.set(layout.get() + 1);
  let settleFrames: [number, number] = [0, 0];
  const cancelSettle = () => {
    cancelAnimationFrame(settleFrames[0]);
    cancelAnimationFrame(settleFrames[1]);
  };
  const notifyLayout = () => {
    bumpLayout();
    cancelSettle();
    settleFrames = [
      requestAnimationFrame(() => {
        if (disposed) return;
        bumpLayout();
        settleFrames[1] = requestAnimationFrame(() => {
          if (!disposed) bumpLayout();
        });
      }),
      0,
    ];
  };
  const usable = () => !disposed;
  const keepLowerPanesLinear = () => {
    if (!usable()) return;
    const count = chart.panes().length;
    for (let index = 1; index < count; index += 1) {
      chart.priceScale('right', index).applyOptions({ mode: PriceScaleMode.Normal });
    }
  };

  const createSeries = (options: ChartSeriesOptions, paneIndex: number): ISeriesApi<SeriesType> => {
    const color = resolveColor(options.color, options.opacity ?? 1);
    const autoscale = options.autoscale ?? paneIndex !== 0;
    const provider = autoscaleProvider(options, autoscale);
    const common = {
      priceFormat: priceFormatFor(options.valueFormat ?? (paneIndex === 0 ? 'price' : 'ratio'), options.tickLabels),
      lastValueVisible: options.lastValueVisible ?? false,
      priceLineVisible: false,
      ...(options.priceScaleId ? { priceScaleId: options.priceScaleId } : {}),
      ...(provider ? { autoscaleInfoProvider: provider } : {}),
    };
    if (options.kind === 'histogram') {
      const histogram: HistogramSeriesPartialOptions = { ...common, color };
      return chart.addSeries(HistogramSeries, histogram, paneIndex);
    }
    if (options.kind === 'area') {
      const area: AreaSeriesPartialOptions = {
        ...common,
        lineColor: color,
        lineWidth: lineWidthOf(options.lineWidth),
        lineStyle: LINE_STYLES[options.lineStyle ?? 'solid'],
        topColor: options.topColor ? resolveColor(options.topColor) : resolveColor(options.color, 0.3),
        bottomColor: options.bottomColor ? resolveColor(options.bottomColor) : resolveColor(options.color, 0),
        crosshairMarkerVisible: false,
      };
      return chart.addSeries(AreaSeries, area, paneIndex);
    }
    const line: LineSeriesPartialOptions = {
      ...common,
      color,
      lineWidth: lineWidthOf(options.lineWidth),
      lineStyle: LINE_STYLES[options.lineStyle ?? 'solid'],
      crosshairMarkerVisible: false,
    };
    return chart.addSeries(LineSeries, line, paneIndex);
  };

  const addSeries = (options: ChartSeriesOptions): ChartSeries => {
    if (!usable()) return INERT_SERIES;
    const record = options.pane === 'price' ? null : panes.get(options.pane);
    if (options.pane !== 'price' && (!record || record.removed)) return INERT_SERIES;
    const paneIndex = record ? record.api.paneIndex() : 0;
    const series = createSeries(options, paneIndex);
    const toPoint = pointMapper(options);
    notifyLayout();
    let markers: ISeriesMarkersPluginApi<Time> | null = null;
    let removed = false;
    const alive = () => usable() && !removed;
    const attached = new Set<OwnedSeries>();
    const owned: OwnedSeries = {
      destroy() {
        if (removed) return;
        for (const item of [...attached]) item.destroy();
        attached.clear();
        markers?.detach();
        markers = null;
        chart.removeSeries(series);
        removed = true;
      },
    };
    record?.series.add(owned);
    const api: ChartSeries = {
      setData(points) {
        if (alive()) series.setData(points.map(toPoint));
      },
      update(point, historical) {
        if (alive()) series.update(toPoint(point), historical ?? false);
      },
      setMarkers(list: readonly ChartMarker[]) {
        if (!alive()) return;
        const mapped: SeriesMarker<Time>[] = list.map((marker) => ({
          time: marker.time as UTCTimestamp,
          position: marker.position,
          shape: marker.shape,
          color: resolveColor(marker.color),
          ...(marker.text ? { text: marker.text } : {}),
        }));
        if (markers) markers.setMarkers(mapped);
        else markers = createSeriesMarkers(series, mapped);
      },
      addPriceLine(priceLine: ChartPriceLine) {
        if (!alive()) return () => undefined;
        const created = series.createPriceLine({
          price: priceLine.price,
          color: resolveColor(priceLine.color),
          lineWidth: 1,
          lineStyle: LINE_STYLES[priceLine.lineStyle ?? 'solid'],
          axisLabelVisible: priceLine.label ?? false,
          axisLabelColor: resolveColor('--color-surface-chart'),
          axisLabelTextColor: resolveColor('--color-text-muted'),
        });
        return () => {
          if (alive()) series.removePriceLine(created);
        };
      },
      addAxisLabels(labels: readonly ChartAxisLabel[]) {
        if (!alive() || labels.length === 0) return () => undefined;
        const primitive = new AxisLabelsPrimitive(
          labels,
          resolveColor('--color-text-muted'),
          resolveColor('--color-surface-chart'),
        );
        series.attachPrimitive(primitive);
        let detached = false;
        const item: OwnedSeries = {
          destroy() {
            if (detached) return;
            detached = true;
            series.detachPrimitive(primitive);
          },
        };
        attached.add(item);
        return () => {
          if (detached || !alive()) return;
          item.destroy();
          attached.delete(item);
        };
      },
      paneIndex() {
        return alive() ? series.getPane().paneIndex() : -1;
      },
      removed() {
        return !alive();
      },
      remove() {
        if (!alive()) return;
        owned.destroy();
        record?.series.delete(owned);
        seriesApis.delete(api);
        notifyLayout();
      },
    };
    seriesApis.set(api, { series, owned: attached });
    return api;
  };

  const attachSeriesPrimitive = <P extends BandPrimitive | PointMarkersPrimitive>(
    anchor: ChartSeries,
    primitive: P,
  ): (() => void) | null => {
    const entry = seriesApis.get(anchor);
    if (!usable() || !entry || anchor.removed()) return null;
    entry.series.attachPrimitive(primitive);
    let detached = false;
    const item: OwnedSeries = {
      destroy() {
        if (detached) return;
        detached = true;
        entry.series.detachPrimitive(primitive);
      },
    };
    entry.owned.add(item);
    return () => {
      if (detached || !usable()) return;
      item.destroy();
      entry.owned.delete(item);
    };
  };

  const addBand = (options: ChartBandOptions): ChartBand => {
    const primitive = new BandPrimitive(resolveColor(options.color, options.opacity));
    const detach = attachSeriesPrimitive(options.anchor, primitive);
    if (!detach) return INERT_BAND;
    let removed = false;
    return {
      setData(times, upper, lower) {
        if (!removed) primitive.setData(times, upper, lower);
      },
      refresh() {
        if (!removed) primitive.refresh();
      },
      remove() {
        if (removed) return;
        removed = true;
        detach();
      },
    };
  };

  const addPointMarkers = (anchor: ChartSeries): ChartPointMarkers => {
    const primitive = new PointMarkersPrimitive(labelBoard);
    const detach = attachSeriesPrimitive(anchor, primitive);
    if (!detach) return INERT_MARKERS;
    let removed = false;
    return {
      setMarkers(list) {
        if (!removed) primitive.setMarkers(list);
      },
      remove() {
        if (removed) return;
        removed = true;
        detach();
      },
    };
  };

  const addTimeMarkers = (): ChartTimeMarkers => {
    if (!usable()) return INERT_MARKERS;
    const primitive = new TimeMarkersPrimitive(labelBoard);
    priceSeries.attachPrimitive(primitive);
    let removed = false;
    return {
      setMarkers(list) {
        if (!removed && usable()) primitive.setMarkers(list);
      },
      remove() {
        if (removed) return;
        removed = true;
        if (usable()) priceSeries.detachPrimitive(primitive);
      },
    };
  };

  const addPane = (): ChartPane => {
    if (!usable()) return INERT_PANE;
    const record: PaneRecord = { api: chart.addPane(true), removed: false, series: new Set() };
    const alive = () => usable() && !record.removed;
    const pane: ChartPane = {
      index: () => (alive() ? record.api.paneIndex() : -1),
      height: () => (alive() ? record.api.getHeight() : 0),
      setHeight(height) {
        if (!alive()) return;
        record.api.setHeight(height);
        notifyLayout();
      },
      setStretch(factor) {
        if (!alive()) return;
        record.api.setStretchFactor(factor);
        notifyLayout();
      },
      removed: () => !alive(),
      remove() {
        if (!alive()) return;
        for (const owned of record.series) owned.destroy();
        record.series.clear();
        const index = record.api.paneIndex();
        record.removed = true;
        if (index > 0) chart.removePane(index);
        notifyLayout();
      },
    };
    panes.set(pane, record);
    keepLowerPanesLinear();
    notifyLayout();
    return pane;
  };

  return {
    addSeries,
    addPane,
    addBand,
    addPointMarkers,
    addTimeMarkers,
    paneCount() {
      return usable() ? chart.panes().length : 0;
    },
    paneHeights() {
      return usable() ? chart.panes().map((pane) => pane.getHeight()) : [];
    },
    setPricePaneStretch(factor) {
      if (!usable()) return;
      chart.panes()[0]?.setStretchFactor(factor);
      notifyLayout();
    },
    refreshLegend() {
      legend.set([...legend.get()]);
    },
    addLegendLine(line) {
      legend.set([...legend.get().filter((item) => item.id !== line.id), line].sort((a, b) => a.order - b.order));
      return () => legend.set(legend.get().filter((item) => item !== line));
    },
    resolveColor,
    subscribeCrosshair: crosshair.subscribe,
    crosshairTime: crosshair.get,
    legendLines: legend.get,
    subscribeLegend: legend.subscribe,
    subscribeLayout: layout.subscribe,
    layoutVersion: layout.get,
    notifyLayout,
    keepLowerPanesLinear,
    setLegendExclusion(rect) {
      labelBoard.setExclusion('legend', rect);
    },
    setResetExclusion(rect) {
      labelBoard.setExclusion('reset-view', rect);
    },
    setCrosshairTime(time) {
      crosshair.set(time);
    },
    dispose() {
      disposed = true;
      cancelSettle();
    },
  };
}
