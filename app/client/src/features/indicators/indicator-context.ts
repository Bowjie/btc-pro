import { createContext } from 'react';
import type { IndicatorId } from '../../core/models/indicator';
import type { Timeframe } from '../../core/models/timeframe';
import type { IndicatorVisibility } from '../../core/storage/preferences';
import type { IndicatorStore } from './indicator-store';

export interface IndicatorToggles {
  timeframe: Timeframe;
  visibility: IndicatorVisibility;
  paneCount: number;
  setVisible(id: IndicatorId, on: boolean): void;
  resetToDefaults(): void;
}

export const IndicatorStoreContext = createContext<IndicatorStore | null>(null);

export const IndicatorTogglesContext = createContext<IndicatorToggles | null>(null);
