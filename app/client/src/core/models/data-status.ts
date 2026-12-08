export type DataStatus = 'Connecting' | 'Live' | 'Polling' | 'Reconnecting' | 'Stale' | 'Offline';

export interface DataStatusReading {
  status: DataStatus;
  label: string;
  lastUpdatedAt: number | null;
}
