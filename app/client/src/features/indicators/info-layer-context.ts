import { createContext } from 'react';
import type { InfoLayerStore } from './info-layer-store';

export const InfoLayerContext = createContext<InfoLayerStore | null>(null);
