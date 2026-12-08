import { useEffect, useMemo, useRef } from 'react';
import { useChartHandle, useChartSettings } from '../chart';
import { IndicatorRenderer } from './indicator-renderer';
import { useFeedStatuses } from './useFeedStatuses';
import { useIndicatorStore } from './useIndicatorStore';
import { useIndicatorToggles } from './useIndicatorToggles';
import { visibleIndicatorIds } from './visibility';

export function IndicatorChartLayer() {
  const handle = useChartHandle();
  const store = useIndicatorStore();
  const { timeframe, visibility } = useIndicatorToggles();
  const { priceScale } = useChartSettings();
  const feeds = useFeedStatuses();
  const visible = useMemo(() => visibleIndicatorIds(visibility), [visibility]);
  const rendererRef = useRef<IndicatorRenderer | null>(null);

  useEffect(() => {
    if (!handle) return;
    const renderer = new IndicatorRenderer(handle, store);
    rendererRef.current = renderer;
    return () => {
      renderer.dispose();
      if (rendererRef.current === renderer) rendererRef.current = null;
    };
  }, [handle, store]);

  useEffect(() => {
    if (handle) rendererRef.current?.sync({ timeframe, priceScale, visible, feeds });
  }, [handle, timeframe, priceScale, visible, feeds]);

  return null;
}
