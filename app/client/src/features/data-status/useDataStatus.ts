import { useEffect, useMemo, useRef, useState } from 'react';
import type { DataStatusReading } from '../../core/models/data-status';
import { deriveDataStatus, type DataStatusInput } from './derive-status';

const TICK_MS = 1000;

export function useDataStatus(input: DataStatusInput): DataStatusReading {
  const { startedAt, history, feed, priceUpdatedAt, cacheWrittenAt } = input;
  const [clock, setClock] = useState(0);
  const current = useMemo<DataStatusInput>(
    () => ({ startedAt, history, feed, priceUpdatedAt, cacheWrittenAt }),
    [startedAt, history, feed, priceUpdatedAt, cacheWrittenAt],
  );
  const reading = useMemo(() => deriveDataStatus(current, clock), [current, clock]);
  const latest = useRef({ input: current, label: reading.label });

  useEffect(() => {
    latest.current = { input: current, label: reading.label };
  }, [current, reading.label]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      if (deriveDataStatus(latest.current.input, now).label !== latest.current.label) setClock(now);
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  return reading;
}
