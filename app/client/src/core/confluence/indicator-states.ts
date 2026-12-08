import type {
  StateReading,
  IndicatorStates,
  IndicatorState,
  RsiFlag,
  StateInput,
  TallyIndicatorId,
} from '../models/confluence';

export const RSI_MIDLINE = 50;
export const RSI_OVERBOUGHT = 70;
export const RSI_OVERSOLD = 30;
export const MAYER_BULLISH_BELOW = 0.8;
export const MAYER_BEARISH_ABOVE = 2.4;
export const FEAR_GREED_BULLISH_AT_MOST = 25;
export const FEAR_GREED_BEARISH_AT_LEAST = 75;
export const MVRV_Z_BULLISH_BELOW = 0;
export const MVRV_Z_BEARISH_ABOVE = 7;

const UNAVAILABLE: StateReading = { state: 'unavailable', flag: null };

function reading(state: IndicatorState, flag: RsiFlag | null = null): StateReading {
  return { state, flag };
}

function tri(bullish: boolean, bearish: boolean): StateReading {
  if (bullish) return reading('bullish');
  if (bearish) return reading('bearish');
  return reading('neutral');
}

function finite(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function valuesOf(input: StateInput, id: TallyIndicatorId, keys: readonly string[]): number[] | null {
  const latest = input.latest?.[id];
  if (!latest) return null;
  const values: number[] = [];
  for (const key of keys) {
    const value = latest.values[key];
    if (!finite(value)) return null;
    values.push(value);
  }
  return values;
}

export function rsiFlag(value: number): RsiFlag | null {
  if (value > RSI_OVERBOUGHT) return 'overbought';
  if (value < RSI_OVERSOLD) return 'oversold';
  return null;
}

function bmsbState(input: StateInput, price: number | null): StateReading {
  const values = valuesOf(input, 'bmsb', ['sma', 'ema']);
  if (!values || price === null) return UNAVAILABLE;
  const [sma, ema] = values;
  return tri(price > sma && price > ema, price < sma && price < ema);
}

function sma200WeekState(input: StateInput, price: number | null): StateReading {
  const values = valuesOf(input, 'sma-200w', ['value']);
  if (!values || price === null) return UNAVAILABLE;
  const [average] = values;
  const step = input.sma200Week;
  const rising = step !== null && finite(step.previous) && finite(step.latest) && step.latest > step.previous;
  return tri(price > average && rising, price < average);
}

function smaCrossState(input: StateInput, price: number | null): StateReading {
  const values = valuesOf(input, 'sma-cross', ['sma50', 'sma200']);
  if (!values || price === null) return UNAVAILABLE;
  const [fast, slow] = values;
  return tri(fast > slow && price > slow, fast < slow && price < slow);
}

function rsiState(input: StateInput): StateReading {
  const values = valuesOf(input, 'rsi', ['value']);
  if (!values) return UNAVAILABLE;
  const [value] = values;
  const flag = rsiFlag(value);
  if (value > RSI_MIDLINE) return reading('bullish', flag);
  if (value < RSI_MIDLINE) return reading('bearish', flag);
  return reading('neutral', flag);
}

function macdState(input: StateInput): StateReading {
  const values = valuesOf(input, 'macd', ['macd', 'signal']);
  if (!values) return UNAVAILABLE;
  const [macd, signal] = values;
  return tri(macd > signal, macd < signal);
}

function piCycleState(input: StateInput): StateReading {
  const values = valuesOf(input, 'pi-cycle', ['fast', 'slow']);
  if (!values) return UNAVAILABLE;
  const [fast, doubledSlow] = values;
  return tri(false, fast >= doubledSlow);
}

function twoYearMaState(input: StateInput, price: number | null): StateReading {
  const values = valuesOf(input, 'two-year-ma', ['sma', 'upper']);
  if (!values || price === null) return UNAVAILABLE;
  const [average, upper] = values;
  return tri(price < average, price > upper);
}

function mayerState(input: StateInput): StateReading {
  const values = valuesOf(input, 'mayer', ['value']);
  if (!values) return UNAVAILABLE;
  const [value] = values;
  return tri(value < MAYER_BULLISH_BELOW, value > MAYER_BEARISH_ABOVE);
}

function fearGreedState(input: StateInput): StateReading {
  if (!input.feeds.fearGreed) return UNAVAILABLE;
  const values = valuesOf(input, 'fear-greed', ['value']);
  if (!values) return UNAVAILABLE;
  const [value] = values;
  return tri(value <= FEAR_GREED_BULLISH_AT_MOST, value >= FEAR_GREED_BEARISH_AT_LEAST);
}

function mvrvZState(input: StateInput): StateReading {
  if (!input.feeds.mvrvZ) return UNAVAILABLE;
  const values = valuesOf(input, 'mvrv-z', ['value']);
  if (!values) return UNAVAILABLE;
  const [value] = values;
  return tri(value < MVRV_Z_BULLISH_BELOW, value > MVRV_Z_BEARISH_ABOVE);
}

export function indicatorStates(input: StateInput): IndicatorStates {
  const price = finite(input.price) ? input.price : null;
  return {
    bmsb: bmsbState(input, price),
    'sma-200w': sma200WeekState(input, price),
    'sma-cross': smaCrossState(input, price),
    rsi: rsiState(input),
    macd: macdState(input),
    'pi-cycle': piCycleState(input),
    'two-year-ma': twoYearMaState(input, price),
    mayer: mayerState(input),
    'fear-greed': fearGreedState(input),
    'mvrv-z': mvrvZState(input),
  };
}
