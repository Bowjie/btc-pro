import type { Candle } from './candle';
import type { DatedPoint } from './feed';
import type { Timeframe } from './timeframe';

export type IndicatorId =
  | 'bmsb'
  | 'sma-200w'
  | 'sma-cross'
  | 'rsi'
  | 'macd'
  | 'pi-cycle'
  | 'two-year-ma'
  | 'mayer'
  | 'fear-greed'
  | 'mvrv-z'
  | 'bollinger'
  | 'volume'
  | 'halving'
  | 'atr'
  | 'obv'
  | 'stoch-rsi'
  | 'golden-ratio'
  | 'power-law';

export type IndicatorGroup = 'trend-momentum' | 'cycle-valuation' | 'context' | 'optional';

export type IndicatorKind = 'native' | 'daily' | 'weekly';

export type IndicatorPlacement = 'overlay' | 'pane';

export type IndicatorColorToken = `--color-${string}`;

export type IndicatorValueFormat = 'price' | 'ratio' | 'volume' | 'percent';

export type IndicatorLineStroke = 'primary' | 'secondary' | 'hair';

export type IndicatorMarkerKind = 'golden-cross' | 'death-cross' | 'pi-cycle-cross' | 'halving';

export type IndicatorFeedId = 'fear-greed' | 'mvrv-z';

interface IndicatorLineBase {
  readonly key: string;
  readonly label: string | null;
  readonly color: IndicatorColorToken;
  readonly format: IndicatorValueFormat;
}

export interface IndicatorPlotLine extends IndicatorLineBase {
  readonly draw: 'line';
  readonly stroke: IndicatorLineStroke;
  readonly opacity: number;
}

export interface IndicatorHistogramLine extends IndicatorLineBase {
  readonly draw: 'histogram';
  readonly colorBy: 'sign' | 'candle';
  readonly downColor: IndicatorColorToken;
}

export interface IndicatorLegendLine extends IndicatorLineBase {
  readonly draw: 'legend';
}

export type IndicatorLineDefinition = IndicatorPlotLine | IndicatorHistogramLine | IndicatorLegendLine;

export interface IndicatorBand {
  readonly between: readonly [string, string];
}

export interface IndicatorScale {
  readonly min: number;
  readonly max: number;
}

export interface IndicatorPaneDefinition {
  readonly order: number;
  readonly scale: IndicatorScale | null;
  readonly referenceLines: readonly number[];
}

interface IndicatorDefinitionBase {
  readonly id: IndicatorId;
  readonly name: string;
  readonly legendName: string;
  readonly group: IndicatorGroup;
  readonly kind: IndicatorKind;
  readonly swatch: IndicatorColorToken;
  readonly defaultOn: Readonly<Record<Timeframe, boolean>>;
  readonly lines: readonly IndicatorLineDefinition[];
  readonly band: IndicatorBand | null;
  readonly markers: readonly IndicatorMarkerKind[];
}

export interface IndicatorOverlayDefinition extends IndicatorDefinitionBase {
  readonly placement: 'overlay';
  readonly pane: null;
}

export interface IndicatorPaneIndicatorDefinition extends IndicatorDefinitionBase {
  readonly placement: 'pane';
  readonly pane: IndicatorPaneDefinition;
}

export type IndicatorDefinition = IndicatorOverlayDefinition | IndicatorPaneIndicatorDefinition;

export interface IndicatorGroupDefinition {
  readonly id: IndicatorGroup;
  readonly name: string;
}

export type IndicatorLines = Readonly<Record<string, Float64Array>>;

export interface IndicatorMarker {
  readonly kind: IndicatorMarkerKind;
  readonly time: number;
  readonly date: number;
  readonly label: string;
  readonly color: IndicatorColorToken;
}

export interface IndicatorSeries {
  readonly id: IndicatorId;
  readonly lines: IndicatorLines;
  readonly markers: readonly IndicatorMarker[];
}

export type DatedValue = DatedPoint;

export interface IndicatorFeeds {
  readonly fearGreed?: readonly DatedValue[] | null;
  readonly mvrvZ?: readonly DatedValue[] | null;
}

export interface IndicatorInput {
  readonly candles: Readonly<Record<Timeframe, readonly Candle[]>>;
  readonly formingTimes: Readonly<Record<Timeframe, number | null>>;
  readonly feeds?: IndicatorFeeds;
}

export interface IndicatorResult {
  readonly timeframe: Timeframe;
  readonly times: readonly number[];
  readonly series: Readonly<Record<IndicatorId, IndicatorSeries>>;
  readonly changedFrom: number;
  readonly feedLatest: Readonly<Record<IndicatorFeedId, DatedValue | null>>;
}

export interface IndicatorLatest {
  readonly time: number | null;
  readonly date: number;
  readonly values: Readonly<Record<string, number>>;
}

export type IndicatorLatestValues = Readonly<Record<IndicatorId, IndicatorLatest | null>>;
