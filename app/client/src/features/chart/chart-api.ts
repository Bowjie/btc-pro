export type ColorToken = `--${string}`;

export type ChartSeriesKind = 'line' | 'histogram' | 'area';

export type ChartLineStyle = 'solid' | 'dotted' | 'dashed';

export type ChartStrokeToken = `--stroke-${string}`;

export type ChartLineWidth = number | ChartStrokeToken;

export type ChartValueFormat = 'price' | 'ratio' | 'volume';

export interface ChartPane {
  index(): number;
  height(): number;
  setHeight(height: number): void;
  setStretch(factor: number): void;
  removed(): boolean;
  remove(): void;
}

export type ChartPaneTarget = 'price' | ChartPane;

export interface ChartSeriesOptions {
  kind: ChartSeriesKind;
  pane: ChartPaneTarget;
  color: ColorToken;
  opacity?: number;
  lineWidth?: ChartLineWidth;
  lineStyle?: ChartLineStyle;
  valueFormat?: ChartValueFormat;
  autoscale?: boolean;
  priceScaleId?: string;
  lastValueVisible?: boolean;
  topColor?: ColorToken;
  bottomColor?: ColorToken;
  fixedRange?: ChartFixedRange;
  autoscaleInclude?: readonly number[];
  tickLabels?: ChartTickLabels;
}

export type ChartTickLabels = 'auto' | 'hidden';

export interface ChartAxisLabel {
  price: number;
  text: string;
}

export interface ChartFixedRange {
  min: number;
  max: number;
}

export interface ChartSeriesPoint {
  time: number;
  value?: number;
  color?: ColorToken;
  gapAfter?: boolean;
}

export interface ChartMarker {
  time: number;
  position: 'aboveBar' | 'belowBar' | 'inBar';
  shape: 'circle' | 'square' | 'arrowUp' | 'arrowDown';
  color: ColorToken;
  text?: string;
}

export interface ChartPriceLine {
  price: number;
  color: ColorToken;
  lineStyle?: ChartLineStyle;
  label?: boolean;
}

export interface ChartSeries {
  setData(points: readonly ChartSeriesPoint[]): void;
  update(point: ChartSeriesPoint, historical?: boolean): void;
  setMarkers(markers: readonly ChartMarker[]): void;
  addPriceLine(line: ChartPriceLine): () => void;
  addAxisLabels(labels: readonly ChartAxisLabel[]): () => void;
  paneIndex(): number;
  removed(): boolean;
  remove(): void;
}

export type ChartLegendFormat = ChartValueFormat | 'percent';

export interface ChartLegendValue {
  label?: string;
  value: number | null;
  format?: ChartLegendFormat;
  color?: ColorToken;
  note?: string;
}

export interface ChartLegendCredit {
  label: string;
  href: string;
}

export type ChartLegendTarget = 'price' | ChartPane | ChartSeries;

export interface ChartLegendLine {
  id: string;
  target: ChartLegendTarget;
  order: number;
  name: string;
  color: ColorToken;
  credit?: ChartLegendCredit;
  values(time: number): readonly ChartLegendValue[];
}

export interface ChartBandOptions {
  anchor: ChartSeries;
  color: ColorToken;
  opacity: number;
}

export interface ChartBand {
  setData(times: readonly number[], upper: ArrayLike<number>, lower: ArrayLike<number>): void;
  refresh(): void;
  remove(): void;
}

export type ChartPointMarkerPlacement = 'above' | 'below';

export interface ChartPointMarker {
  time: number;
  price: number;
  color: ColorToken;
  label: string;
  placement: ChartPointMarkerPlacement;
}

export interface ChartPointMarkers {
  setMarkers(markers: readonly ChartPointMarker[]): void;
  remove(): void;
}

export interface ChartTimeMarker {
  time: number;
  label: string;
  color: ColorToken;
}

export interface ChartTimeMarkers {
  setMarkers(markers: readonly ChartTimeMarker[]): void;
  remove(): void;
}

export interface ChartHandle {
  addSeries(options: ChartSeriesOptions): ChartSeries;
  addPane(): ChartPane;
  addBand(options: ChartBandOptions): ChartBand;
  addPointMarkers(anchor: ChartSeries): ChartPointMarkers;
  addTimeMarkers(): ChartTimeMarkers;
  paneCount(): number;
  paneHeights(): number[];
  setPricePaneStretch(factor: number): void;
  subscribeLayout(listener: () => void): () => void;
  addLegendLine(line: ChartLegendLine): () => void;
  refreshLegend(): void;
  resolveColor(token: ColorToken, opacity?: number): string;
  subscribeCrosshair(listener: () => void): () => void;
  crosshairTime(): number | null;
}
