import type { FeedAvailability, HalvingEstimate } from './feed';
import type { IndicatorGroup, IndicatorId, IndicatorLatestValues, IndicatorLines } from './indicator';
import type { Timeframe } from './timeframe';

export type IndicatorState = 'bullish' | 'neutral' | 'bearish' | 'unavailable';

export type CountedState = Exclude<IndicatorState, 'unavailable'>;

export type RsiFlag = 'overbought' | 'oversold';

export type TallyId = Extract<IndicatorGroup, 'trend-momentum' | 'cycle-valuation'>;

export type TallyIndicatorId = Extract<
  IndicatorId,
  'bmsb' | 'sma-200w' | 'sma-cross' | 'rsi' | 'macd' | 'pi-cycle' | 'two-year-ma' | 'mayer' | 'fear-greed' | 'mvrv-z'
>;

export interface StateReading {
  readonly state: IndicatorState;
  readonly flag: RsiFlag | null;
}

export type IndicatorStates = Readonly<Record<TallyIndicatorId, StateReading>>;

export interface Tally {
  readonly id: TallyId;
  readonly total: number;
  readonly available: number;
  readonly counts: Readonly<Record<CountedState, number>>;
  readonly members: Readonly<Record<IndicatorState, readonly TallyIndicatorId[]>>;
}

export type Tallies = Readonly<Record<TallyId, Tally>>;

export interface WeeklyAverageStep {
  readonly latest: number;
  readonly previous: number;
}

export interface StateInput {
  readonly price: number | null;
  readonly latest: IndicatorLatestValues | null;
  readonly feeds: FeedAvailability;
  readonly sma200Week: WeeklyAverageStep | null;
}

export type BollingerPosition = 'stretched up' | 'stretched down' | 'inside the bands';

export type VolumeComparison = 'above' | 'below' | 'level';

export type BollingerNote =
  | { readonly kind: 'ready'; readonly position: BollingerPosition; readonly squeeze: boolean }
  | { readonly kind: 'not-enough-data' };

export type VolumeNote =
  | { readonly kind: 'ready'; readonly comparison: VolumeComparison }
  | { readonly kind: 'not-enough-data' };

export interface NextHalvingNote {
  readonly time: number;
  readonly daysUntil: number;
}

export interface HalvingNote {
  readonly daysSince: number;
  readonly next: NextHalvingNote | null;
}

export interface ContextNotes {
  readonly bollinger: BollingerNote;
  readonly volume: VolumeNote;
  readonly halving: HalvingNote | null;
}

export interface BarLines {
  readonly times: readonly number[];
  readonly lines: IndicatorLines;
}

export interface ConfluenceInput extends StateInput {
  readonly timeframe: Timeframe;
  readonly now: number;
  readonly bollinger: BarLines | null;
  readonly volume: BarLines | null;
  readonly formingTime: number | null;
  readonly nextHalving: HalvingEstimate | null;
}

export interface ConfluenceReadings {
  readonly timeframe: Timeframe;
  readonly states: IndicatorStates;
  readonly tallies: Tallies;
  readonly notes: ContextNotes;
}
