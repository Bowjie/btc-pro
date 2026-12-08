import type { Candle } from '../../core/models/candle';
import type {
  IndicatorDefinition,
  IndicatorFeedId,
  IndicatorHistogramLine,
  IndicatorId,
  IndicatorLineStroke,
  IndicatorMarker,
  IndicatorPlotLine,
} from '../../core/models/indicator';
import { INDICATOR_DEFINITIONS, indicatorDefinition } from '../../core/models/indicator-definitions';
import type { PriceScale } from '../../core/models/price-scale';
import type { Timeframe } from '../../core/models/timeframe';
import {
  formatDay,
  formatNumber,
  type ChartBand,
  type ChartHandle,
  type ChartLegendValue,
  type ChartPane,
  type ChartPointMarker,
  type ChartPointMarkers,
  type ChartSeries,
  type ChartSeriesPoint,
  type ChartStrokeToken,
  type ChartTimeMarkers,
  type ColorToken,
} from '../chart';
import { FEAR_GREED_CREDIT, type FeedStatus, type FeedStatuses } from './feed-status';
import type { IndicatorSnapshot, IndicatorStore } from './indicator-store';
import { isPaneIndicator, PANE_DEFINITIONS } from './visibility';

export interface IndicatorRendererConfig {
  timeframe: Timeframe;
  priceScale: PriceScale;
  visible: readonly IndicatorId[];
  feeds: FeedStatuses;
}

type DrawnLine = IndicatorPlotLine | IndicatorHistogramLine;

const STROKE_TOKENS: Readonly<Record<IndicatorLineStroke, ChartStrokeToken>> = {
  primary: '--stroke-line',
  secondary: '--stroke-line-second',
  hair: '--stroke-hair',
};

const BAND_OPACITY: Partial<Readonly<Record<IndicatorId, number>>> = { bmsb: 0.3, bollinger: 0.1 };
const DEFAULT_BAND_OPACITY = 0.1;
const HISTOGRAM_OPACITY = 0.55;
const PRICE_PANE_SHARE: Readonly<Record<number, number>> = { 1: 0.72, 2: 0.62, 3: 0.55, 4: 0.5 };
const MIN_PRICE_PANE_SHARE = 0.5;
const PANE_SEPARATOR_PX = 1;
const REFERENCE_LINE_COLOR: ColorToken = '--color-border-default';
const UNAVAILABLE_COLOR: ColorToken = '--color-text-muted';
const LEGEND_ORDER_BASE = 100;
const MAX_LEVEL_DECIMALS = 2;
const AUTO_TICK_PANES: readonly IndicatorId[] = ['macd'];

const UNAVAILABLE_NAMES: Readonly<Record<IndicatorFeedId, string>> = {
  'fear-greed': 'Fear & Greed unavailable',
  'mvrv-z': 'MVRV Z-score unavailable',
};

const MARKER_PLACEMENT: Readonly<Record<IndicatorMarker['kind'], ChartPointMarker['placement']>> = {
  'golden-cross': 'below',
  'death-cross': 'above',
  'pi-cycle-cross': 'above',
  halving: 'above',
};

interface RenderContext {
  snapshot(): IndicatorSnapshot | null;
  positiveOnly(): boolean;
  indexOf(time: number): number;
  feedStatus(id: IndicatorFeedId): FeedStatus;
}

function isDrawn(line: IndicatorDefinition['lines'][number]): line is DrawnLine {
  return line.draw !== 'legend';
}

function isFeedIndicator(id: IndicatorId): id is IndicatorFeedId {
  return id === 'fear-greed' || id === 'mvrv-z';
}

function levelDecimals(levels: readonly number[]): number {
  for (let decimals = 0; decimals < MAX_LEVEL_DECIMALS; decimals += 1) {
    const factor = 10 ** decimals;
    if (levels.every((level) => Math.abs(Math.round(level * factor) - level * factor) < 1e-9)) return decimals;
  }
  return MAX_LEVEL_DECIMALS;
}

function pointAt(
  line: DrawnLine,
  values: Float64Array,
  times: readonly number[],
  candles: readonly Candle[],
  index: number,
  positiveOnly: boolean,
): ChartSeriesPoint {
  const time = times[index];
  const value = values[index];
  if (!isDrawable(value, positiveOnly)) return { time };
  if (line.draw !== 'histogram') {
    const gapAfter = positiveOnly && index + 1 < times.length && !isDrawable(values[index + 1], positiveOnly);
    return gapAfter ? { time, value, gapAfter } : { time, value };
  }
  if (line.colorBy === 'sign') return { time, value, color: value >= 0 ? line.color : line.downColor };
  const candle = candles.length === times.length ? candles[index] : undefined;
  if (value === 0) return { time };
  return { time, value, color: !candle || candle.close >= candle.open ? line.color : line.downColor };
}

function isDrawable(value: number, positiveOnly: boolean): boolean {
  return positiveOnly ? value > 0 : Number.isFinite(value);
}

class IndicatorDrawing {
  readonly definition: IndicatorDefinition;
  readonly pane: ChartPane | null;
  private readonly handle: ChartHandle;
  private readonly context: RenderContext;
  private readonly order: number;
  private readonly series: { line: DrawnLine; series: ChartSeries }[] = [];
  private readonly releasePriceLines: (() => void)[] = [];
  private band: ChartBand | null = null;
  private pointMarkers: ChartPointMarkers | null = null;
  private timeMarkers: ChartTimeMarkers | null = null;
  private removeLegend: (() => void) | null = null;

  constructor(handle: ChartHandle, definition: IndicatorDefinition, context: RenderContext) {
    this.handle = handle;
    this.definition = definition;
    this.context = context;
    this.order = LEGEND_ORDER_BASE + INDICATOR_DEFINITIONS.indexOf(definition);
    this.pane = definition.placement === 'pane' ? handle.addPane() : null;
    this.createSeries();
    this.createExtras();
    if (definition.lines.length > 0) this.registerLegend();
  }

  private createSeries(): void {
    const { definition, pane } = this;
    const drawn = definition.lines.filter(isDrawn);
    const ordered = [...drawn.filter((line) => line.draw === 'histogram'), ...drawn.filter((line) => line.draw === 'line')];
    const fixedRange = definition.pane?.scale ? { min: definition.pane.scale.min, max: definition.pane.scale.max } : undefined;
    const autoscaleInclude = fixedRange ? undefined : definition.pane?.referenceLines;
    const levels = definition.pane?.referenceLines ?? [];
    const autoTicks = levels.length === 0 || AUTO_TICK_PANES.includes(definition.id);
    const tickLabels = autoTicks ? 'auto' : 'hidden';
    for (const line of ordered) {
      const valueFormat = line.format === 'percent' ? 'ratio' : line.format;
      const series =
        line.draw === 'histogram'
          ? this.handle.addSeries({
              kind: 'histogram',
              pane: pane ?? 'price',
              color: line.color,
              opacity: HISTOGRAM_OPACITY,
              valueFormat,
              fixedRange,
              autoscaleInclude,
              tickLabels,
            })
          : this.handle.addSeries({
              kind: 'line',
              pane: pane ?? 'price',
              color: line.color,
              opacity: line.opacity,
              lineWidth: STROKE_TOKENS[line.stroke],
              valueFormat,
              fixedRange,
              autoscaleInclude,
              tickLabels,
            });
      this.series.push({ line, series });
    }
    const first = this.series[0]?.series;
    if (first && levels.length > 0) {
      for (const price of levels) {
        this.releasePriceLines.push(first.addPriceLine({ price, color: REFERENCE_LINE_COLOR, lineStyle: 'solid' }));
      }
      const decimals = autoTicks ? MAX_LEVEL_DECIMALS : levelDecimals(levels);
      this.releasePriceLines.push(
        first.addAxisLabels(levels.map((price) => ({ price, text: formatNumber(price, decimals) }))),
      );
    }
  }

  private createExtras(): void {
    const { definition } = this;
    if (definition.band) {
      const anchor = this.seriesFor(definition.band.between[0]);
      if (anchor) {
        this.band = this.handle.addBand({
          anchor,
          color: definition.swatch,
          opacity: BAND_OPACITY[definition.id] ?? DEFAULT_BAND_OPACITY,
        });
      }
    }
    if (definition.markers.includes('halving')) this.timeMarkers = this.handle.addTimeMarkers();
    else if (definition.markers.length > 0 && this.series[0]) {
      this.pointMarkers = this.handle.addPointMarkers(this.series[0].series);
    }
  }

  private seriesFor(key: string): ChartSeries | null {
    return this.series.find((item) => item.line.key === key)?.series ?? null;
  }

  registerLegend(): void {
    const { definition } = this;
    const feed = isFeedIndicator(definition.id) ? definition.id : null;
    const unavailable = feed !== null && this.context.feedStatus(feed) === 'unavailable';
    this.removeLegend?.();
    this.removeLegend = this.handle.addLegendLine({
      id: `indicator:${definition.id}`,
      target: this.pane ?? 'price',
      order: this.order,
      name: unavailable && feed ? UNAVAILABLE_NAMES[feed] : definition.legendName,
      color: unavailable ? UNAVAILABLE_COLOR : definition.swatch,
      ...(definition.id === 'fear-greed' ? { credit: FEAR_GREED_CREDIT } : {}),
      values: unavailable ? () => [] : (time) => this.legendValues(time),
    });
  }

  private legendValues(time: number): readonly ChartLegendValue[] {
    const { definition } = this;
    const snapshot = this.context.snapshot();
    const result = snapshot?.result ?? null;
    const index = result ? this.context.indexOf(time) : -1;
    const lines = result?.series[definition.id].lines;
    const items = definition.lines.map((line): ChartLegendValue => {
      const value = lines && index >= 0 ? (lines[line.key]?.[index] ?? NaN) : NaN;
      let color: ColorToken | undefined = line.color !== definition.swatch ? line.color : undefined;
      if (line.draw === 'histogram' && line.colorBy === 'sign' && Number.isFinite(value)) {
        color = value >= 0 ? line.color : line.downColor;
      }
      return {
        ...(line.label ? { label: line.label } : {}),
        value,
        format: line.format,
        ...(color ? { color } : {}),
      };
    });
    if (definition.id !== 'mvrv-z' || !snapshot || !result || index !== result.times.length - 1) return items;
    const latest = snapshot.latest?.['mvrv-z'] ?? null;
    const value = latest?.values.value;
    if (!latest || value === undefined) return items;
    const lagging = snapshot.latestDailyTime !== null && latest.date < snapshot.latestDailyTime;
    return [{ value, format: 'ratio', ...(lagging ? { note: `(${formatDay(latest.date)})` } : {}) }];
  }

  setFull(snapshot: IndicatorSnapshot): void {
    const result = snapshot.result;
    if (!result) {
      for (const { series } of this.series) series.setData([]);
      this.band?.setData([], [], []);
      this.pointMarkers?.setMarkers([]);
      this.timeMarkers?.setMarkers([]);
      return;
    }
    const lines = result.series[this.definition.id].lines;
    const times = result.times;
    const positiveOnly = this.pane === null && this.context.positiveOnly();
    for (const { line, series } of this.series) {
      const values = lines[line.key];
      if (!values) continue;
      const points: ChartSeriesPoint[] = new Array(times.length);
      for (let index = 0; index < times.length; index += 1) {
        points[index] = pointAt(line, values, times, snapshot.candles, index, positiveOnly);
      }
      series.setData(points);
    }
    if (this.band && this.definition.band) {
      const [upper, lower] = this.definition.band.between;
      this.band.setData(times, lines[upper] ?? [], lines[lower] ?? []);
    }
    this.timeMarkers?.setMarkers(
      result.series[this.definition.id].markers.map((marker) => ({
        time: marker.time,
        label: marker.label,
        color: marker.color,
      })),
    );
    this.updateMarkers(snapshot);
  }

  update(snapshot: IndicatorSnapshot): void {
    const result = snapshot.result;
    if (!result) return;
    const lines = result.series[this.definition.id].lines;
    const times = result.times;
    const positiveOnly = this.pane === null && this.context.positiveOnly();
    const last = times.length - 1;
    const from =
      positiveOnly && snapshot.changedFrom <= last ? Math.max(0, snapshot.changedFrom - 1) : snapshot.changedFrom;
    for (const { line, series } of this.series) {
      const values = lines[line.key];
      if (!values) continue;
      for (let index = from; index <= last; index += 1) {
        series.update(pointAt(line, values, times, snapshot.candles, index, positiveOnly), index < last);
      }
    }
    if (snapshot.changedFrom <= last) this.band?.refresh();
    this.updateMarkers(snapshot);
  }

  private updateMarkers(snapshot: IndicatorSnapshot): void {
    const result = snapshot.result;
    const anchorLine = this.series[0]?.line;
    if (!this.pointMarkers || !result || !anchorLine) return;
    const values = result.series[this.definition.id].lines[anchorLine.key];
    const markers: ChartPointMarker[] = [];
    for (const marker of result.series[this.definition.id].markers) {
      const index = this.context.indexOf(marker.time);
      const price = values && index >= 0 ? values[index] : NaN;
      if (!Number.isFinite(price)) continue;
      markers.push({
        time: marker.time,
        price,
        color: marker.color,
        label: marker.label,
        placement: MARKER_PLACEMENT[marker.kind],
      });
    }
    this.pointMarkers.setMarkers(markers);
  }

  dispose(): void {
    this.removeLegend?.();
    this.removeLegend = null;
    for (const release of this.releasePriceLines) release();
    this.releasePriceLines.length = 0;
    this.band?.remove();
    this.pointMarkers?.remove();
    this.timeMarkers?.remove();
    for (const { series } of this.series) series.remove();
    this.series.length = 0;
    this.pane?.remove();
  }
}

export class IndicatorRenderer {
  private readonly handle: ChartHandle;
  private readonly store: IndicatorStore;
  private readonly drawings = new Map<IndicatorId, IndicatorDrawing>();
  private readonly context: RenderContext;
  private config: IndicatorRendererConfig | null = null;
  private applied: { computeId: number; version: number } | null = null;
  private indexTimes: readonly number[] | null = null;
  private indexByTime = new Map<number, number>();
  private lastCorrection: string | null = null;
  private settledHeights: readonly number[] | null = null;
  private paneOrder: IndicatorId[] = [];
  private layoutFrame = 0;
  private disposed = false;
  private readonly unsubscribeStore: () => void;
  private readonly unsubscribeLayout: () => void;

  constructor(handle: ChartHandle, store: IndicatorStore) {
    this.handle = handle;
    this.store = store;
    this.context = {
      snapshot: () => this.currentSnapshot(),
      indexOf: (time) => this.indexOf(time),
      feedStatus: (id) => this.config?.feeds[id] ?? 'pending',
      positiveOnly: () => this.config?.priceScale === 'log',
    };
    this.unsubscribeStore = store.subscribe(this.onStore);
    this.unsubscribeLayout = handle.subscribeLayout(this.onLayout);
  }

  sync(config: IndicatorRendererConfig): void {
    if (this.disposed) return;
    const previous = this.config;
    this.config = config;
    const created: IndicatorDrawing[] = [];
    const panesChanged = this.syncPanes(config.visible, created);
    for (const [id, drawing] of this.drawings) {
      if (drawing.pane || config.visible.includes(id)) continue;
      drawing.dispose();
      this.drawings.delete(id);
    }
    for (const id of config.visible) {
      if (this.drawings.has(id) || isPaneIndicator(id)) continue;
      const drawing = new IndicatorDrawing(this.handle, indicatorDefinition(id), this.context);
      this.drawings.set(id, drawing);
      created.push(drawing);
    }
    if (previous && (previous.feeds['fear-greed'] !== config.feeds['fear-greed'] || previous.feeds['mvrv-z'] !== config.feeds['mvrv-z'])) {
      for (const id of ['fear-greed', 'mvrv-z'] as const) {
        const drawing = this.drawings.get(id);
        if (drawing && !created.includes(drawing)) drawing.registerLegend();
      }
    }
    if (panesChanged) this.layoutPanes();
    if (previous && previous.priceScale !== config.priceScale) this.applied = null;
    const snapshot = this.currentSnapshot();
    if (!snapshot) {
      this.applied = null;
      return;
    }
    if (this.isApplied(snapshot)) {
      for (const drawing of created) drawing.setFull(snapshot);
    } else {
      this.applyFull(snapshot);
    }
    this.handle.refreshLegend();
  }

  private syncPanes(visible: readonly IndicatorId[], created: IndicatorDrawing[]): boolean {
    const desired = PANE_DEFINITIONS.filter((definition) => visible.includes(definition.id)).map((definition) => definition.id);
    let kept = 0;
    while (kept < desired.length && kept < this.paneOrder.length && desired[kept] === this.paneOrder[kept]) kept += 1;
    if (kept === desired.length && kept === this.paneOrder.length) return false;
    for (const id of this.paneOrder.slice(kept).reverse()) {
      this.drawings.get(id)?.dispose();
      this.drawings.delete(id);
    }
    for (const id of desired.slice(kept)) {
      const drawing = new IndicatorDrawing(this.handle, indicatorDefinition(id), this.context);
      this.drawings.set(id, drawing);
      created.push(drawing);
    }
    this.paneOrder = desired;
    return true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.layoutFrame);
    this.unsubscribeStore();
    this.unsubscribeLayout();
    for (const id of [...this.paneOrder].reverse()) this.drawings.get(id)?.dispose();
    for (const drawing of this.drawings.values()) if (!drawing.pane) drawing.dispose();
    this.drawings.clear();
    this.paneOrder = [];
    if (this.handle.paneCount() > 0) this.handle.setPricePaneStretch(1);
  }

  private currentSnapshot(): IndicatorSnapshot | null {
    const snapshot = this.store.getSnapshot();
    if (!this.config || snapshot.timeframe !== this.config.timeframe) return null;
    return snapshot;
  }

  private indexOf(time: number): number {
    const result = this.currentSnapshot()?.result;
    if (!result) return -1;
    if (this.indexTimes !== result.times) {
      this.indexTimes = result.times;
      this.indexByTime = new Map(result.times.map((value, index) => [value, index]));
    }
    return this.indexByTime.get(time) ?? -1;
  }

  private isApplied(snapshot: IndicatorSnapshot): boolean {
    return this.applied !== null && this.applied.computeId === snapshot.computeId && this.applied.version === snapshot.version;
  }

  private applyFull(snapshot: IndicatorSnapshot): void {
    for (const drawing of this.drawings.values()) drawing.setFull(snapshot);
    this.applied = { computeId: snapshot.computeId, version: snapshot.version };
  }

  private readonly onStore = (): void => {
    if (this.disposed) return;
    try {
      this.applySnapshot();
    } catch (error) {
      this.applied = null;
      console.error('[Indicators] could not draw the indicators:', error);
    }
  };

  private applySnapshot(): void {
    const snapshot = this.currentSnapshot();
    if (!snapshot) {
      this.applied = null;
      return;
    }
    const applied = this.applied;
    const isDelta =
      applied !== null &&
      applied.computeId === snapshot.computeId &&
      snapshot.version === applied.version + 1 &&
      snapshot.changedFrom > 0;
    if (isDelta) {
      for (const drawing of this.drawings.values()) drawing.update(snapshot);
      this.applied = { computeId: snapshot.computeId, version: snapshot.version };
    } else {
      this.applyFull(snapshot);
    }
    this.handle.refreshLegend();
  }

  private orderedPanes(): ChartPane[] {
    const panes: ChartPane[] = [];
    for (const id of this.paneOrder) {
      const pane = this.drawings.get(id)?.pane;
      if (pane) panes.push(pane);
    }
    return panes;
  }

  private regionHeight(heights: readonly number[]): number {
    if (heights.length === 0) return 0;
    return heights.reduce((sum, height) => sum + height, 0) + PANE_SEPARATOR_PX * (heights.length - 1);
  }

  private applyShares(panes: readonly ChartPane[], priceShare: number, weights: readonly number[]): void {
    if (panes.length === 0) {
      this.handle.setPricePaneStretch(1);
      return;
    }
    const total = this.regionHeight(this.handle.paneHeights());
    const area = total - PANE_SEPARATOR_PX * panes.length;
    if (total <= 0 || area <= 0) {
      this.handle.setPricePaneStretch(1);
      panes.forEach((pane, index) => pane.setStretch(((1 - priceShare) / priceShare) * weights[index]));
      return;
    }
    const price = Math.min(area, devicePixelCeil(priceShare * total));
    this.applyHeights(panes, price, weights.map((weight) => (area - price) * weight));
  }

  private applyHeights(panes: readonly ChartPane[], price: number, lower: readonly number[]): void {
    this.handle.setPricePaneStretch(price);
    panes.forEach((pane, index) => pane.setStretch(Math.max(lower[index], 1)));
  }

  private layoutPanes(): void {
    const panes = this.orderedPanes();
    this.lastCorrection = null;
    this.settledHeights = null;
    const share = PRICE_PANE_SHARE[panes.length] ?? MIN_PRICE_PANE_SHARE;
    this.applyShares(
      panes,
      share,
      panes.map(() => 1 / panes.length),
    );
  }

  private readonly onLayout = (): void => {
    if (this.disposed) return;
    cancelAnimationFrame(this.layoutFrame);
    this.layoutFrame = requestAnimationFrame(() => {
      try {
        this.keepPricePaneShare();
      } catch (error) {
        console.error('[Indicators] could not keep the price pane height:', error);
      }
    });
  };

  private keepPricePaneShare(): void {
    if (this.disposed) return;
    const panes = this.orderedPanes();
    const heights = this.handle.paneHeights();
    if (panes.length === 0 || heights.length !== panes.length + 1) return;
    const total = this.regionHeight(heights);
    if (total <= 0 || heights[0] >= total * MIN_PRICE_PANE_SHARE) {
      this.lastCorrection = null;
      this.settledHeights = heights;
      return;
    }
    const key = `${total}:${heights.join(',')}`;
    if (key === this.lastCorrection) return;
    this.lastCorrection = key;
    const price = devicePixelCeil(total * MIN_PRICE_PANE_SHARE);
    this.applyHeights(panes, price, takeFromGrown(heights, this.settledHeights, price - heights[0]));
  }
}

function devicePixelCeil(value: number): number {
  const ratio = window.devicePixelRatio || 1;
  return Math.ceil(value * ratio) / ratio;
}

function takeFromGrown(heights: readonly number[], settled: readonly number[] | null, deficit: number): number[] {
  const lower = heights.slice(1);
  let next = [...lower];
  let rest = deficit;
  if (settled && settled.length === heights.length) {
    const growth = lower.map((height, index) => Math.max(0, height - settled[index + 1]));
    const grown = growth.reduce((sum, value) => sum + value, 0);
    const taken = Math.min(rest, grown);
    if (grown > 0) next = next.map((height, index) => height - (taken * growth[index]) / grown);
    rest -= taken;
  }
  if (rest > 0) {
    const remaining = next.reduce((sum, value) => sum + value, 0);
    if (remaining > 0) next = next.map((height) => height - (rest * height) / remaining);
  }
  return next;
}
