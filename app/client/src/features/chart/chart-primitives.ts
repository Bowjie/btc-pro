import {
  PriceScaleMode,
  type IChartApiBase,
  type IPrimitivePaneRenderer,
  type IPrimitivePaneView,
  type ISeriesApi,
  type ISeriesPrimitive,
  type ISeriesPrimitiveAxisView,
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
const RING_CLEARANCE = 2;
const HALVING_LABEL_SLOTS = 4;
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
  rect: LabelRect,
  text: string,
  textColor: string,
  fill: string,
  border: string | null,
): void {
  const width = rect.right - rect.left;
  const height = rect.bottom - rect.top;
  context.beginPath();
  context.roundRect(rect.left, rect.top, width, height, height / 2);
  context.fillStyle = fill;
  context.fill();
  if (border) {
    context.lineWidth = PILL_BORDER;
    context.strokeStyle = border;
    context.beginPath();
    context.roundRect(
      rect.left + PILL_BORDER / 2,
      rect.top + PILL_BORDER / 2,
      width - PILL_BORDER,
      height - PILL_BORDER,
      height / 2,
    );
    context.stroke();
  }
  context.fillStyle = textColor;
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  context.fillText(text, rect.left + width / 2, rect.top + height / 2);
}

class StaticView implements IPrimitivePaneView {
  private readonly order: PrimitivePaneViewZOrder;
  private readonly paneRenderer: IPrimitivePaneRenderer;

  constructor(
    order: PrimitivePaneViewZOrder,
    draw: (target: RenderTarget) => void,
    drawBackground?: (target: RenderTarget) => void,
  ) {
    this.order = order;
    this.paneRenderer = drawBackground ? { draw, drawBackground } : { draw };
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

interface PointAnchor {
  marker: ChartPointMarker;
  x: number;
  y: number;
}

interface TimeAnchor {
  marker: ChartTimeMarker;
  x: number;
}

interface MarkerLayout {
  pills: ReadonlyMap<ChartPointMarker, LabelRect>;
  halvings: ReadonlyMap<ChartTimeMarker, LabelRect>;
}

interface PillCandidate {
  marker: ChartPointMarker;
  rect: LabelRect;
}

const EMPTY_LAYOUT: MarkerLayout = { pills: new Map(), halvings: new Map() };

function overlaps(a: LabelRect, b: LabelRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function ringRect(anchor: PointAnchor): LabelRect {
  const reach = MARKER_RADIUS + RING_CLEARANCE;
  return { left: anchor.x - reach, top: anchor.y - reach, right: anchor.x + reach, bottom: anchor.y + reach };
}

function pillRect(anchor: PointAnchor, width: number): LabelRect {
  const height = PILL_HEIGHT + PILL_BORDER * 2;
  const top =
    anchor.marker.placement === 'below'
      ? anchor.y + MARKER_RADIUS + MARKER_LABEL_GAP
      : anchor.y - MARKER_RADIUS - MARKER_LABEL_GAP - height;
  return { left: anchor.x - width / 2, top, right: anchor.x + width / 2, bottom: top + height };
}

export class MarkerLabelBoard {
  private readonly points = new Set<PointMarkersPrimitive>();
  private readonly times = new Set<TimeMarkersPrimitive>();
  private readonly textWidths = new Map<string, number>();
  private readonly exclusions = new Map<string, LabelRect>();
  private version = 0;
  private layoutKey: string | null = null;
  private layout: MarkerLayout = EMPTY_LAYOUT;
  private fontStatus: FontFaceSetLoadStatus | null = null;

  setExclusion(id: string, rect: LabelRect | null): void {
    const current = this.exclusions.get(id) ?? null;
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
    if (rect) this.exclusions.set(id, rect);
    else this.exclusions.delete(id);
    this.invalidate();
    for (const primitive of this.points) primitive.refresh();
    for (const primitive of this.times) primitive.refresh();
  }

  invalidate(): void {
    this.version += 1;
  }

  addPoints(primitive: PointMarkersPrimitive): void {
    this.points.add(primitive);
    this.invalidate();
  }

  removePoints(primitive: PointMarkersPrimitive): void {
    this.points.delete(primitive);
    this.invalidate();
  }

  addTimes(primitive: TimeMarkersPrimitive): void {
    this.times.add(primitive);
    this.invalidate();
  }

  removeTimes(primitive: TimeMarkersPrimitive): void {
    this.times.delete(primitive);
    this.invalidate();
  }

  placement(context: CanvasRenderingContext2D, width: number, height: number): MarkerLayout {
    const pointAnchors: PointAnchor[] = [];
    const timeAnchors: TimeAnchor[] = [];
    for (const primitive of this.points) pointAnchors.push(...primitive.anchors());
    for (const primitive of this.times) timeAnchors.push(...primitive.anchors());
    const parts: number[] = [width, height, this.version];
    for (const anchor of pointAnchors) parts.push(anchor.x, anchor.y);
    for (const anchor of timeAnchors) parts.push(anchor.x);
    const fontStatus = document.fonts.status;
    if (fontStatus !== this.fontStatus) {
      this.fontStatus = fontStatus;
      this.textWidths.clear();
    }
    const key = `${fontStatus}:${parts.join(',')}`;
    if (key === this.layoutKey) return this.layout;
    this.layoutKey = key;
    this.layout = this.place(context, width, height, pointAnchors, timeAnchors);
    return this.layout;
  }

  private place(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
    pointAnchors: readonly PointAnchor[],
    timeAnchors: readonly TimeAnchor[],
  ): MarkerLayout {
    context.font = labelFont();
    const padding = readTokenNumber('--space-2');
    const slotGap = readTokenNumber('--space-1');
    const lineWidth = readTokenNumber('--stroke-line');
    const reserved: LabelRect[] = [...this.exclusions.values()];
    for (const anchor of pointAnchors) reserved.push(ringRect(anchor));
    const halvings = new Map<ChartTimeMarker, LabelRect>();
    const base = height - TIME_LABEL_BOTTOM - PILL_HEIGHT;
    const visibleLines = timeAnchors
      .filter((anchor) => anchor.x >= -lineWidth && anchor.x <= width + lineWidth)
      .sort((a, b) => a.x - b.x);
    for (const anchor of visibleLines) {
      const left = anchor.x + TIME_LABEL_OFFSET_X;
      const right = left + this.textWidth(context, anchor.marker.label) + padding * 2;
      for (let slot = 0; slot < HALVING_LABEL_SLOTS; slot += 1) {
        const top = base - slot * (PILL_HEIGHT + slotGap);
        if (top <= 0) break;
        const rect = { left, top, right, bottom: top + PILL_HEIGHT };
        if (reserved.some((other) => overlaps(rect, other))) continue;
        reserved.push(rect);
        halvings.set(anchor.marker, rect);
        break;
      }
    }
    const candidates: PillCandidate[] = pointAnchors.map((anchor) => ({
      marker: anchor.marker,
      rect: pillRect(anchor, this.textWidth(context, anchor.marker.label) + padding * 2 + PILL_BORDER * 2),
    }));
    candidates.sort((a, b) => a.rect.left - b.rect.left);
    const pills = new Map<ChartPointMarker, LabelRect>();
    for (const { marker, rect } of candidates) {
      if (rect.left < 0 || rect.top < 0 || rect.right > width || rect.bottom > height) continue;
      if (reserved.some((other) => overlaps(rect, other))) continue;
      reserved.push(rect);
      pills.set(marker, rect);
    }
    return { pills, halvings };
  }

  private textWidth(context: CanvasRenderingContext2D, text: string): number {
    const key = `${context.font}\n${text}`;
    let width = this.textWidths.get(key);
    if (width === undefined) {
      width = Math.ceil(context.measureText(text).width);
      this.textWidths.set(key, width);
    }
    return width;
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
    this.views = [
      new StaticView(
        'top',
        (target) => this.drawPills(target),
        (target) => this.drawRings(target),
      ),
    ];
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
    this.board.invalidate();
    this.requestUpdate?.();
  }

  refresh(): void {
    this.requestUpdate?.();
  }

  anchors(): PointAnchor[] {
    const chart = this.chart;
    const series = this.series;
    if (!chart || !series) return [];
    const timeScale = chart.timeScale();
    const anchors: PointAnchor[] = [];
    for (const marker of this.markers) {
      const x = timeScale.timeToCoordinate(marker.time as UTCTimestamp);
      const y = series.priceToCoordinate(marker.price);
      if (x === null || y === null || !Number.isFinite(y)) continue;
      anchors.push({ marker, x, y });
    }
    return anchors;
  }

  private drawRings(target: RenderTarget): void {
    if (!this.chart || !this.series || this.markers.length === 0) return;
    const surface = resolveColor('--color-surface-chart');
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      for (const { marker, x, y } of this.anchors()) {
        if (x < -MARKER_RADIUS || x > mediaSize.width + MARKER_RADIUS) continue;
        context.beginPath();
        context.arc(x, y, MARKER_RADIUS - MARKER_RING / 2, 0, Math.PI * 2);
        context.fillStyle = surface;
        context.fill();
        context.lineWidth = MARKER_RING;
        context.strokeStyle = resolveColor(marker.color);
        context.stroke();
      }
    });
  }

  private drawPills(target: RenderTarget): void {
    if (!this.chart || !this.series || this.markers.length === 0) return;
    const raised = resolveColor('--color-surface-raised');
    const text = resolveColor('--color-text-primary');
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      const { pills } = this.board.placement(context, mediaSize.width, mediaSize.height);
      context.font = labelFont();
      for (const marker of this.markers) {
        const rect = pills.get(marker);
        if (rect) drawPill(context, rect, marker.label, text, raised, resolveColor(marker.color));
      }
    });
  }
}

export class TimeMarkersPrimitive implements ISeriesPrimitive<Time> {
  private chart: IChartApiBase<Time> | null = null;
  private requestUpdate: (() => void) | null = null;
  private markers: readonly ChartTimeMarker[] = [];
  private readonly board: MarkerLabelBoard;
  private readonly views: readonly IPrimitivePaneView[];

  constructor(board: MarkerLabelBoard) {
    this.board = board;
    this.views = [
      new StaticView(
        'normal',
        () => undefined,
        (target) => this.drawLines(target),
      ),
      new StaticView('top', (target) => this.drawLabels(target)),
    ];
  }

  attached(param: SeriesAttachedParameter<Time>): void {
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
    this.board.invalidate();
    this.requestUpdate?.();
  }

  refresh(): void {
    this.requestUpdate?.();
  }

  anchors(): TimeAnchor[] {
    const chart = this.chart;
    if (!chart) return [];
    const timeScale = chart.timeScale();
    const anchors: TimeAnchor[] = [];
    for (const marker of this.markers) {
      const x = timeScale.timeToCoordinate(marker.time as UTCTimestamp);
      if (x !== null) anchors.push({ marker, x });
    }
    return anchors;
  }

  private drawLines(target: RenderTarget): void {
    if (!this.chart || this.markers.length === 0) return;
    const strokeWidth = readTokenNumber('--stroke-line');
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      for (const { marker, x } of this.anchors()) {
        if (x < -strokeWidth || x > mediaSize.width + strokeWidth) continue;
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
      }
    });
  }

  private drawLabels(target: RenderTarget): void {
    if (!this.chart || this.markers.length === 0) return;
    const raised = resolveColor('--color-surface-raised');
    const text = resolveColor('--color-text-secondary');
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      const { halvings } = this.board.placement(context, mediaSize.width, mediaSize.height);
      context.font = labelFont();
      for (const marker of this.markers) {
        const rect = halvings.get(marker);
        if (rect) drawPill(context, rect, marker.label, text, raised, null);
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
