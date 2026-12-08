import type { IndicatorStates, IndicatorState, Tallies, Tally, TallyId, TallyIndicatorId } from '../models/confluence';
import { TALLY_MEMBERS } from './tally-membership';

export function buildTally(id: TallyId, states: IndicatorStates): Tally {
  const members: Record<IndicatorState, TallyIndicatorId[]> = { bullish: [], neutral: [], bearish: [], unavailable: [] };
  const indicators = TALLY_MEMBERS[id];
  for (const indicator of indicators) members[states[indicator]?.state ?? 'unavailable'].push(indicator);
  const counts = {
    bullish: members.bullish.length,
    neutral: members.neutral.length,
    bearish: members.bearish.length,
  };
  return {
    id,
    total: indicators.length,
    available: counts.bullish + counts.neutral + counts.bearish,
    counts,
    members,
  };
}

export function buildTallies(states: IndicatorStates): Tallies {
  return {
    'trend-momentum': buildTally('trend-momentum', states),
    'cycle-valuation': buildTally('cycle-valuation', states),
  };
}
