import type { ConfluenceReadings, IndicatorStates, StateReading, Tally, TallyId } from '../models/confluence';
import type { Timeframe } from '../models/timeframe';
import { TALLY_MEMBERS } from './tally-membership';

const UNAVAILABLE: StateReading = { state: 'unavailable', flag: null };

const UNAVAILABLE_STATES: IndicatorStates = {
  bmsb: UNAVAILABLE,
  'sma-200w': UNAVAILABLE,
  'sma-cross': UNAVAILABLE,
  rsi: UNAVAILABLE,
  macd: UNAVAILABLE,
  'pi-cycle': UNAVAILABLE,
  'two-year-ma': UNAVAILABLE,
  mayer: UNAVAILABLE,
  'fear-greed': UNAVAILABLE,
  'mvrv-z': UNAVAILABLE,
};

function emptyTally(id: TallyId): Tally {
  return {
    id,
    total: TALLY_MEMBERS[id].length,
    available: 0,
    counts: { bullish: 0, neutral: 0, bearish: 0 },
    members: { bullish: [], neutral: [], bearish: [], unavailable: TALLY_MEMBERS[id] },
  };
}

const EMPTY_TALLIES = {
  'trend-momentum': emptyTally('trend-momentum'),
  'cycle-valuation': emptyTally('cycle-valuation'),
} as const;

const EMPTY_NOTES = {
  bollinger: { kind: 'not-enough-data' },
  volume: { kind: 'not-enough-data' },
  halving: null,
} as const;

export function emptyReadings(timeframe: Timeframe): ConfluenceReadings {
  return { timeframe, states: UNAVAILABLE_STATES, tallies: EMPTY_TALLIES, notes: EMPTY_NOTES };
}
