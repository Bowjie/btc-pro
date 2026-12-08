import {
  PriceScaleMode,
  type IChartApiBase,
  type IPanePrimitive,
  type IPrimitivePaneRenderer,
  type IPrimitivePaneView,
  type ISeriesApi,
  type ISeriesPrimitive,
  type ISeriesPrimitiveAxisView,
  type PaneAttachedParameter,
  type PrimitivePaneViewZOrder,
  type SeriesAttachedParameter,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import type { ChartAxisLabel, ChartPointMarker, ChartTimeMarker } from './chart-api';
import { readToken, readTokenNumber, resolveColor } from './css-tokens';

type RenderTarget = Parameters<IPrimitivePaneRenderer['draw']>[0];

const NO_VIEWS: readonly IPrimitivePaneView[] = [];
const NO_AXIS_VIEWS: readonly ISeriesPrimitiveAxisView[] = [];
const PILL_HEIGHT = 18;
const PILL_BORDER = 1;
const MARKER_RADIUS = 5;
const MARKER_RING = 2.5;
const MARKER_LABEL_GAP = 6;
const TIME_LABEL_OFFSET_X = 7;
const TIME_LABEL_BOTTOM = 34;
const DOT_GAP = 5;
const DOT_LENGTH = 0.1;

function lowerBound(times: readonly number[], value: number): number {
  let low = 0;
  let high = times.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (times[middle] < value) low = middle + 1;
    else high = middle;
  }
  return low;
}

function visibleIndexRange(chart: IChartApiBase<Time>, times: readonly number[]): [number, number] | null {
  const range = chart.timeScale().getVisibleRange();
  if (!range || times.length === 0) return null;
  const from = Math.max(0, lowerBound(times, Number(range.from)) - 1);
  const to = Math.min(times.length - 1, lowerBound(times, Number(range.to)) + 1);
  return from <= to ? [from, to] : null;
}

function labelFont(): string {
  return `${readToken('--font-weight-medium')} ${readToken('--font-size-2xs')} ${readToken('--font-sans')}`;
}

function drawPill(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  text: string,
  textColor: string,
  fill: string,
  border: string | null,
): void {
  const padding = readTokenNumber('--space-2');
  const width = Math.ceil(context.measureText(text).width) + padding * 2 + (border ? PILL_BORDER * 2 : 0);
  const height = PILL_HEIGHT + (border ? PILL_BORDER * 2 : 0);
  context.beginPath();
  context.roundRect(left, top, width, height, height / 2);
  context.fillStyle = fill;
  context.fill();
  if (border) {
    context.lineWidth = PILL_BORDER;
    context.strokeStyle = border;
    context.beginPath();
    context.roundRect(left + PILL_BORDER / 2, top + PILL_BORDER / 2, width - PILL_BORDER, height - PILL_BORDER, height / 2);
    context.stroke();
  }
  context.fillStyle = textColor;
  context.textBaseline = 'middle';
  context.textAlign = 'left';
  context.fillText(text, left + width / 2 - context.measureText(text).width / 2, top + height / 2);
}

function pillWidth(context: CanvasRenderingContext2D, text: string, bordered: boolean): number {
  return Math.ceil(context.measureText(text).width) + readTokenNumber('--space-2') * 2 + (bordered ? PILL_BORDER * 2 : 0);
}

class StaticView implements IPrimitivePaneView {
  private readonly order: PrimitivePaneViewZOrder;
  private readonly paneRenderer: IPrimitivePaneRenderer;

  constructor(order: PrimitivePaneViewZOrder, draw: (target: RenderTarget) => void) {
    this.order = order;
    this.paneRenderer = { draw };
  }

  zOrder(): PrimitivePaneViewZOrder {
    return this.order;
  }

  renderer(): IPrimitivePaneRenderer {
    return this.paneRenderer;
  }
}

export class BandPrimitive implements ISeriesPrimitive<Time> {
  private chart: IChartApiBase<Time> | null = null;
  private series: ISeriesApi<SeriesType, Time> | null = null;
  private requestUpdate: (() => void) | null = null;
  private times: readonly number[] = [];
  private upper: ArrayLike<number> = [];
  private lower: ArrayLike<number> = [];
  private fill: string;
  private readonly views: readonly IPrimitivePaneView[];

  constructor(fill: string) {
    this.fill = fill;
    this.views = [new StaticView('bottom', (target) => this.draw(target))];
  }

  attached(param: SeriesAttachedParameter<Time>): void {
    this.chart = param.chart;
    this.series = param.series;
    this.requestUpdate = param.requestUpdate;
  }

  detached(): void {
    this.chart = null;
    this.series = null;
    this.requestUpdate = null;
  }

  paneViews(): readonly IPrimitivePaneView[] {
    return this.chart ? this.views : NO_VIEWS;
  }

  setData(times: readonly number[], upper: ArrayLike<number>, lower: ArrayLike<number>): void {
    this.times = times;
    this.upper = upper;
    this.lower = lower;
    this.requestUpdate?.();
  }

  refresh(): void {
    this.requestUpdate?.();
  }

  private draw(target: RenderTarget): void {
    const chart = this.chart;
    const series = this.series;
    if (!chart || !series) return;
    const range = visibleIndexRange(chart, this.times);
    if (!range) return;
    const timeScale = chart.timeScale();
    const { times, upper, lower } = this;
    const positiveOnly = series.priceScale().options().mode === PriceScaleMode.Logarithmic;
    const drawable = (value: number) => Number.isFinite(value) && (!positiveOnly || value > 0);
    target.useMediaCoordinateSpace(({ context }) => {
      context.fillStyle = this.fill;
      let top: [number, number][] = [];
      let bottom: [number, number][] = [];
      const flush = () => {
        if (top.length > 1) {
          context.beginPath();
          context.moveTo(top[0][0], top[0][1]);
          for (let index = 1; index < top.length; index += 1) context.lineTo(top[index][0], top[index][1]);
          for (let index = bottom.length - 1; index >= 0; index -= 1) context.lineTo(bottom[index][0], bottom[index][1]);
          context.closePath();
          context.fill();
        }
        top = [];
        bottom = [];
      };
      for (let index = range[0]; index <= range[1]; index += 1) {
        const high = upper[index];
        const low = lower[index];
        const x = drawable(high) && drawable(low) ? timeScale.timeToCoordinate(times[index] as UTCTimestamp) : null;
        const yHigh = x === null ? null : series.priceToCoordinate(high);
        const yLow = x === null ? null : series.priceToCoordinate(low);
        if (x === null || yHigh === null || yLow === null || !Number.isFinite(yHigh) || !Number.isFinite(yLow)) {
          flush();
          continue;
        }
        top.push([x, yHigh]);
        bottom.push([x, yLow]);
      }
      flush();
    });
  }
}

export interface LabelRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface PillCandidate {
  marker: ChartPointMarker;
  rect: LabelRect;
}

function overlaps(a: LabelRect, b: LabelRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

export class MarkerLabelBoard {
  private readonly points = new Set<PointMarkersPrimitive>();
  private readonly times = new Set<TimeMarkersPrimitive>();
  private exclusion: LabelRect | null = null;

  setExclusion(rect: LabelRect | null): void {
    const current = this.exclusion;
    if (
      current === rect ||
      (current &&
        rect &&
        current.left === rect.left &&
        current.top === rect.top &&
        current.right === rect.right &&
        current.bottom === rect.bottom)
    ) {
      return;
    }
    this.exclusion = rect;
    for (const primitive of this.points) primitive.refresh();
  }

  addPoints(primitive: PointMarkersPrimitive): void {
    this.points.add(primitive);
  }

  removePoints(primitive: PointMarkersPrimitive): void {
    this.points.delete(primitive);
  }

  addTimes(primitive: TimeMarkersPrimitive): void {
    this.times.add(primitive);
  }

  removeTimes(primitive: TimeMarkersPrimitive): void {
    this.times.delete(primitive);
  }

  acceptedPills(context: CanvasRenderingContext2D, width: number, height: number): Set<ChartPointMarker> {
    const reserved: LabelRect[] = this.exclusion ? [this.exclusion] : [];
    for (const primitive of this.times) reserved.push(...primitive.labelRects(context, height));
    const candidates: PillCandidate[] = [];
    for (const primitive of this.points) candidates.push(...primitive.pillCandidates(context));
    candidates.sort((a, b) => a.rect.left - b.rect.left);
    const accepted = new Set<ChartPointMarker>();
    for (const candidate of candidates) {
      const { rect } = candidate;
      if (rect.left < 0 || rect.top < 0 || rect.right > width || rect.bottom > height) continue;
      if (reserved.some((other) => overlaps(rect, other))) continue;
      reserved.push(rect);
      accepted.add(candidate.marker);
    }
    return accepted;
  }
}

export class PointMarkersPrimitive implements ISeriesPrimitive<Time> {
  private chart: IChartApiBase<Time> | null = null;
  private series: ISeriesApi<SeriesType, Time> | null = null;
  private requestUpdate: (() => void) | null = null;
  private markers: readonly ChartPointMarker[] = [];
  private readonly board: MarkerLabelBoard;
  private readonly views: readonly IPrimitivePaneView[];

  constructor(board: MarkerLabelBoard) {
    this.board = board;
    this.views = [new StaticView('top', (target) => this.draw(target))];
  }

  attached(param: SeriesAttachedParameter<Time>): void {
    this.chart = param.chart;
    this.series = param.series;
    this.requestUpdate = param.requestUpdate;
    this.board.addPoints(this);
  }

  detached(): void {
    this.board.removePoints(this);
    this.chart = null;
    this.series = null;
    this.requestUpdate = null;
  }

  paneViews(): readonly IPrimitivePaneView[] {
    return this.chart ? this.views : NO_VIEWS;
  }

  setMarkers(markers: readonly ChartPointMarker[]): void {
    this.markers = markers;
    this.requestUpdate?.();
  }

  refresh(): void {
    this.requestUpdate?.();
  }

  private position(marker: ChartPointMarker): [number, number] | null {
    const chart = this.chart;
    const series = this.series;
    if (!chart || !series) return null;
    const x = chart.timeScale().timeToCoordinate(marker.time as UTCTimestamp);
    const y = series.priceToCoordinate(marker.price);
    return x === null || y === null || !Number.isFinite(y) ? null : [x, y];
  }

  pillCandidates(context: CanvasRenderingContext2D): PillCandidate[] {
    const candidates: PillCandidate[] = [];
    const height = PILL_HEIGHT + PILL_BORDER * 2;
    for (const marker of this.markers) {
      const position = this.position(marker);
      if (!position) continue;
      const [x, y] = position;
      const width = pillWidth(context, marker.label, true);
      const top =
        marker.placement === 'below' ? y + MARKER_RADIUS + MARKER_LABEL_GAP : y - MARKER_RADIUS - MARKER_LABEL_GAP - height;
      candidates.push({ marker, rect: { left: x - width / 2, top, right: x + width / 2, bottom: top + height } });
    }
    return candidates;
  }

  private draw(target: RenderTarget): void {
    if (!this.chart || !this.series || this.markers.length === 0) return;
    const surface = resolveColor('--color-surface-chart');
    const raised = resolveColor('--color-surface-raised');
    const text = resolveColor('--color-text-primary');
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      context.font = labelFont();
      const accepted = this.board.acceptedPills(context, mediaSize.width, mediaSize.height);
      for (const marker of this.markers) {
        const position = this.position(marker);
        if (!position) continue;
        const [x, y] = position;
        if (x < -MARKER_RADIUS || x > mediaSize.width + MARKER_RADIUS) continue;
        const color = resolveColor(marker.color);
        context.beginPath();
        context.arc(x, y, MARKER_RADIUS - MARKER_RING / 2, 0, Math.PI * 2);
        context.fillStyle = surface;
        context.fill();
        context.lineWidth = MARKER_RING;
        context.strokeStyle = color;
        context.stroke();
        if (!accepted.has(marker)) continue;
        const height = PILL_HEIGHT + PILL_BORDER * 2;
        const width = pillWidth(context, marker.label, true);
        const top =
          marker.placement === 'below' ? y + MARKER_RADIUS + MARKER_LABEL_GAP : y - MARKER_RADIUS - MARKER_LABEL_GAP - height;
        drawPill(context, x - width / 2, top, marker.label, text, raised, color);
      }
    });
  }
}

export class TimeMarkersPrimitive implements IPanePrimitive<Time> {
  private chart: IChartApiBase<Time> | null = null;
  private requestUpdate: (() => void) | null = null;
  private markers: readonly ChartTimeMarker[] = [];
  private readonly board: MarkerLabelBoard;
  private readonly views: readonly IPrimitivePaneView[];

  constructor(board: MarkerLabelBoard) {
    this.board = board;
    this.views = [new StaticView('top', (target) => this.draw(target))];
  }

  attached(param: PaneAttachedParameter<Time>): void {
    this.chart = param.chart;
    this.requestUpdate = param.requestUpdate;
    this.board.addTimes(this);
  }

  detached(): void {
    this.board.removeTimes(this);
    this.chart = null;
    this.requestUpdate = null;
  }

  paneViews(): readonly IPrimitivePaneView[] {
    return this.chart ? this.views : NO_VIEWS;
  }

  setMarkers(markers: readonly ChartTimeMarker[]): void {
    this.markers = markers;
    this.requestUpdate?.();
  }

  labelRects(context: CanvasRenderingContext2D, height: number): LabelRect[] {
    const chart = this.chart;
    if (!chart) return [];
    const top = height - TIME_LABEL_BOTTOM - PILL_HEIGHT;
    if (top <= 0) return [];
    const rects: LabelRect[] = [];
    for (const marker of this.markers) {
      const x = chart.timeScale().timeToCoordinate(marker.time as UTCTimestamp);
      if (x === null) continue;
      const left = x + TIME_LABEL_OFFSET_X;
      rects.push({ left, top, right: left + pillWidth(context, marker.label, false), bottom: top + PILL_HEIGHT });
    }
    return rects;
  }

  private draw(target: RenderTarget): void {
    const chart = this.chart;
    if (!chart || this.markers.length === 0) return;
    const timeScale = chart.timeScale();
    const raised = resolveColor('--color-surface-raised');
    const text = resolveColor('--color-text-secondary');
    const strokeWidth = readTokenNumber('--stroke-line');
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      context.font = labelFont();
      for (const marker of this.markers) {
        const x = timeScale.timeToCoordinate(marker.time as UTCTimestamp);
        if (x === null || x < -strokeWidth || x > mediaSize.width + strokeWidth) continue;
        context.save();
        context.beginPath();
        context.lineWidth = strokeWidth;
        context.lineCap = 'round';
        context.setLineDash([DOT_LENGTH, DOT_GAP]);
        context.strokeStyle = resolveColor(marker.color);
        context.moveTo(x, 0);
        context.lineTo(x, mediaSize.height);
        context.stroke();
        context.restore();
        const top = mediaSize.height - TIME_LABEL_BOTTOM - PILL_HEIGHT;
        if (top > 0) drawPill(context, x + TIME_LABEL_OFFSET_X, top, marker.label, text, raised, null);
      }
    });
  }
}

class AxisLabelView implements ISeriesPrimitiveAxisView {
  private readonly owner: AxisLabelsPrimitive;
  private readonly label: ChartAxisLabel;

  constructor(owner: AxisLabelsPrimitive, label: ChartAxisLabel) {
    this.owner = owner;
    this.label = label;
  }

  coordinate(): number {
    return this.owner.coordinateOf(this.label.price) ?? -1;
  }

  text(): string {
    return this.label.text;
  }

  textColor(): string {
    return this.owner.textColor;
  }

  backColor(): string {
    return this.owner.backColor;
  }

  visible(): boolean {
    return this.owner.coordinateOf(this.label.price) !== null;
  }

  tickVisible(): boolean {
    return false;
  }
}

export class AxisLabelsPrimitive implements ISeriesPrimitive<Time> {
  readonly textColor: string;
  readonly backColor: string;
  private series: ISeriesApi<SeriesType, Time> | null = null;
  private readonly views: readonly ISeriesPrimitiveAxisView[];

  constructor(labels: readonly ChartAxisLabel[], textColor: string, backColor: string) {
    this.textColor = textColor;
    this.backColor = backColor;
    this.views = labels.map((label) => new AxisLabelView(this, label));
  }

  attached(param: SeriesAttachedParameter<Time>): void {
    this.series = param.series;
  }

  detached(): void {
    this.series = null;
  }

  coordinateOf(price: number): number | null {
    const coordinate = this.series?.priceToCoordinate(price) ?? null;
    return coordinate === null || !Number.isFinite(coordinate) ? null : coordinate;
  }

  priceAxisViews(): readonly ISeriesPrimitiveAxisView[] {
    return this.series ? this.views : NO_AXIS_VIEWS;
  }
}
