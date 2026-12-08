import { useMemo } from 'react';
import type { Candle } from '../../core/models/candle';
import type { Timeframe } from '../../core/models/timeframe';
import { useMarketSelector } from './useMarketSelector';

export interface CandleView {
  timeframe: Timeframe;
  candles: readonly Candle[];
  formingTime: number | null;
  dataVersion: number;
  tickVersion: number;
}

export function useCandles(timeframe: Timeframe): CandleView {
  const candles = useMarketSelector((snapshot) => snapshot.candles[timeframe]);
  const formingTime = useMarketSelector((snapshot) => snapshot.formingTimes[timeframe]);
  const dataVersion = useMarketSelector((snapshot) => snapshot.dataVersion);
  const tickVersion = useMarketSelector((snapshot) => snapshot.tickVersion);
  return useMemo(
    () => ({ timeframe, candles, formingTime, dataVersion, tickVersion }),
    [timeframe, candles, formingTime, dataVersion, tickVersion],
  );
}
