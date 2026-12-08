import { useCallback } from 'react';
import type { StateReading, TallyIndicatorId } from '../../core/models/confluence';
import type { ConfluenceSnapshot } from './confluence-store';
import { useConfluenceSelector } from './useConfluenceSelector';

export function useIndicatorState(id: TallyIndicatorId): StateReading {
  const select = useCallback((snapshot: ConfluenceSnapshot) => snapshot.readings.states[id], [id]);
  return useConfluenceSelector(select);
}
