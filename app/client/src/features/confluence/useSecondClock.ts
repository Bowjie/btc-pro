import { useSyncExternalStore } from 'react';
import { secondClock } from './second-clock';

export function useSecondClock(): number {
  return useSyncExternalStore(secondClock.subscribe, secondClock.getSnapshot);
}
