import { useContext, useSyncExternalStore } from 'react';
import type { IndicatorId } from '../../core/models/indicator';
import { InfoLayerContext } from './info-layer-context';
import type { InfoLayer, InfoLayerStore } from './info-layer-store';

export interface InfoLayerHandle {
  layer: InfoLayer | null;
  layers: InfoLayerStore;
}

export function useInfoLayer(id: IndicatorId): InfoLayerHandle {
  const layers = useContext(InfoLayerContext);
  if (!layers) throw new Error('useInfoLayer must be used inside IndicatorList');
  const layer = useSyncExternalStore(layers.subscribe, () => {
    const active = layers.getSnapshot();
    return active?.id === id ? active : null;
  });
  return { layer, layers };
}
