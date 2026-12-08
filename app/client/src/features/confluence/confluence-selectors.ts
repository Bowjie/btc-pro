import type { ConfluenceSnapshot } from './confluence-store';

export const selectReady = (snapshot: ConfluenceSnapshot) => snapshot.ready;
export const selectReadings = (snapshot: ConfluenceSnapshot) => snapshot.readings;
export const selectStatus = (snapshot: ConfluenceSnapshot) => snapshot.status;
