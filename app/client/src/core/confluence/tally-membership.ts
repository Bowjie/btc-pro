import type { TallyId, TallyIndicatorId } from '../models/confluence';
import type { IndicatorId } from '../models/indicator';
import { INDICATOR_DEFINITIONS } from '../models/indicator-definitions';

const TALLY_INDICATORS: Readonly<Record<TallyIndicatorId, true>> = {
  bmsb: true,
  'sma-200w': true,
  'sma-cross': true,
  rsi: true,
  macd: true,
  'pi-cycle': true,
  'two-year-ma': true,
  mayer: true,
  'fear-greed': true,
  'mvrv-z': true,
};

export function isTallyIndicatorId(id: IndicatorId): id is TallyIndicatorId {
  return Object.hasOwn(TALLY_INDICATORS, id);
}

function membersOf(group: TallyId): readonly TallyIndicatorId[] {
  const members: TallyIndicatorId[] = [];
  for (const definition of INDICATOR_DEFINITIONS) {
    if (definition.group === group && isTallyIndicatorId(definition.id)) members.push(definition.id);
  }
  return members;
}

export const TALLY_MEMBERS: Readonly<Record<TallyId, readonly TallyIndicatorId[]>> = {
  'trend-momentum': membersOf('trend-momentum'),
  'cycle-valuation': membersOf('cycle-valuation'),
};
