import { useContext } from 'react';
import { IndicatorTogglesContext, type IndicatorToggles } from './indicator-context';

export function useIndicatorToggles(): IndicatorToggles {
  const toggles = useContext(IndicatorTogglesContext);
  if (!toggles) throw new Error('useIndicatorToggles must be used inside IndicatorProvider');
  return toggles;
}
