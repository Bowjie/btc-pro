import type { Candle } from '../models/candle';
import type { IndicatorLines, IndicatorMarker, IndicatorMarkerKind } from '../models/indicator';

export type CrossEvent = Exclude<IndicatorMarkerKind, 'halving'>;

export interface CandleCalculator {
  readonly keys: readonly string[];
  step(candle: Candle, index: number, lines: IndicatorLines, commit: boolean): CrossEvent | null;
}

export interface CalculatorEvent {
  readonly index: number;
  readonly kind: CrossEvent;
}

export interface CalculatorRun {
  readonly lines: IndicatorLines;
  readonly closedEvents: readonly CalculatorEvent[];
  readonly formingEvents: readonly CalculatorEvent[];
}

const MARKER_LABELS: Readonly<Record<IndicatorMarkerKind, string>> = {
  'golden-cross': 'Golden cross',
  'death-cross': 'Death cross',
  'pi-cycle-cross': 'Pi Cycle cross',
  halving: 'Halving',
};

const MARKER_COLORS = {
  'golden-cross': '--color-ind-sma-cross',
  'death-cross': '--color-ind-sma-cross',
  'pi-cycle-cross': '--color-ind-pi-cycle',
  halving: '--color-ind-halving',
} as const satisfies Record<IndicatorMarkerKind, `--color-${string}`>;

export function createMarker(kind: IndicatorMarkerKind, time: number, date: number, label?: string): IndicatorMarker {
  return { kind, time, date, label: label ?? MARKER_LABELS[kind], color: MARKER_COLORS[kind] };
}

export function createLines(keys: readonly string[], length: number): Record<string, Float64Array> {
  const lines: Record<string, Float64Array> = {};
  for (const key of keys) lines[key] = new Float64Array(length).fill(NaN);
  return lines;
}

export function stepRange(
  calculator: CandleCalculator,
  candles: readonly Candle[],
  lines: IndicatorLines,
  from: number,
  to: number,
  commit: boolean,
): CalculatorEvent[] {
  const events: CalculatorEvent[] = [];
  for (let index = from; index < to; index += 1) {
    if (!commit) for (const key of calculator.keys) lines[key][index] = NaN;
    const kind = calculator.step(candles[index], index, lines, commit);
    if (kind) events.push({ index, kind });
  }
  return events;
}

export function runCalculator(
  calculator: CandleCalculator,
  candles: readonly Candle[],
  closedCount = candles.length,
): CalculatorRun {
  const lines = createLines(calculator.keys, candles.length);
  const closedEvents = stepRange(calculator, candles, lines, 0, closedCount, true);
  const formingEvents = stepRange(calculator, candles, lines, closedCount, candles.length, false);
  return { lines, closedEvents, formingEvents };
}
