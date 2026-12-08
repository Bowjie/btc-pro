import { useCallback, useState } from 'react';
import type { Preference } from '../../core/models/preference';
import type { PriceScale } from '../../core/models/price-scale';
import type { Timeframe } from '../../core/models/timeframe';
import { priceScalePreference, readPreference, timeframePreference } from '../../core/storage/preferences';

export interface ChartPreferences {
  preference: Preference;
  setTimeframe: (timeframe: Timeframe) => void;
  setPriceScale: (timeframe: Timeframe, scale: PriceScale) => void;
}

export function useChartPreferences(): ChartPreferences {
  const [preference, setPreference] = useState<Preference>(readPreference);

  const setTimeframe = useCallback((timeframe: Timeframe) => {
    timeframePreference.write(timeframe);
    setPreference((current) => ({ ...current, timeframe }));
  }, []);

  const setPriceScale = useCallback((timeframe: Timeframe, scale: PriceScale) => {
    priceScalePreference[timeframe].write(scale);
    setPreference((current) => ({ ...current, priceScale: { ...current.priceScale, [timeframe]: scale } }));
  }, []);

  return { preference, setTimeframe, setPriceScale };
}
