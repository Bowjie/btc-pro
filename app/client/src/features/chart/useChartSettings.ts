import { useContext } from 'react';
import { ChartSettingsContext, type ChartSettings } from './chart-context';

export function useChartSettings(): ChartSettings {
  const settings = useContext(ChartSettingsContext);
  if (!settings) throw new Error('useChartSettings must be used inside ChartProvider');
  return settings;
}
