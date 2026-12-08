import type { ConfluenceInput, ConfluenceReadings } from '../models/confluence';
import { bollingerNote, halvingNote, volumeNote } from './context-notes';
import { indicatorStates } from './indicator-states';
import { buildTallies } from './tallies';

export function computeConfluence(input: ConfluenceInput): ConfluenceReadings {
  const states = indicatorStates(input);
  return {
    timeframe: input.timeframe,
    states,
    tallies: buildTallies(states),
    notes: {
      bollinger: bollingerNote(input.bollinger, input.price),
      volume: volumeNote(input.volume, input.formingTime),
      halving: halvingNote(input.now, input.nextHalving),
    },
  };
}
