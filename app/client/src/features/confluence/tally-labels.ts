import type { CountedState, IndicatorState, TallyIndicatorId } from '../../core/models/confluence';
import { INDICATOR_DEFINITIONS } from '../../core/models/indicator-definitions';

export const COUNTED_STATES: readonly CountedState[] = ['bullish', 'neutral', 'bearish'];

export const MEMBER_ROWS: readonly IndicatorState[] = ['bullish', 'neutral', 'bearish', 'unavailable'];

export const STATE_LABELS: Readonly<Record<IndicatorState, string>> = {
  bullish: 'Bullish',
  neutral: 'Neutral',
  bearish: 'Bearish',
  unavailable: 'Unavailable',
};

const NAMES = new Map<string, string>(INDICATOR_DEFINITIONS.map((definition) => [definition.id, definition.name]));

export function indicatorNames(ids: readonly TallyIndicatorId[]): string {
  return ids.map((id) => NAMES.get(id) ?? id).join(', ');
}
