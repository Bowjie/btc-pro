import { useCallback, useMemo, useState } from 'react';
import type { IndicatorId } from '../../core/models/indicator';
import { defaultIndicatorVisibility } from '../../core/models/indicator-definitions';
import { TIMEFRAMES, type Timeframe } from '../../core/models/timeframe';
import {
  readIndicatorVisibility,
  writeIndicatorVisibility,
  type IndicatorVisibility,
} from '../../core/storage/preferences';
import type { IndicatorToggles } from './indicator-context';
import { limitPanes, visiblePaneCount, withToggle } from './visibility';

type VisibilityByTimeframe = Readonly<Record<Timeframe, IndicatorVisibility>>;

function readAll(): VisibilityByTimeframe {
  const all = {} as Record<Timeframe, IndicatorVisibility>;
  for (const timeframe of TIMEFRAMES) all[timeframe] = limitPanes(readIndicatorVisibility(timeframe));
  return all;
}

function defaultsAll(): VisibilityByTimeframe {
  const all = {} as Record<Timeframe, IndicatorVisibility>;
  for (const timeframe of TIMEFRAMES) all[timeframe] = defaultIndicatorVisibility(timeframe);
  return all;
}

export function useIndicatorVisibilityState(timeframe: Timeframe): IndicatorToggles {
  const [all, setAll] = useState<VisibilityByTimeframe>(readAll);
  const visibility = all[timeframe];

  const setVisible = useCallback(
    (id: IndicatorId, on: boolean) => {
      const next = withToggle(all[timeframe], id, on);
      if (next === all[timeframe]) return;
      writeIndicatorVisibility(timeframe, next);
      setAll({ ...all, [timeframe]: next });
    },
    [all, timeframe],
  );

  const resetToDefaults = useCallback(() => {
    const defaults = defaultsAll();
    for (const item of TIMEFRAMES) writeIndicatorVisibility(item, defaults[item]);
    setAll(defaults);
  }, []);

  return useMemo(
    () => ({ timeframe, visibility, paneCount: visiblePaneCount(visibility), setVisible, resetToDefaults }),
    [timeframe, visibility, setVisible, resetToDefaults],
  );
}
