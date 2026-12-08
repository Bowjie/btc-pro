import { createContext } from 'react';
import type { OptionalFeedsStore } from './optional-feeds-store';

export const OptionalFeedsContext = createContext<OptionalFeedsStore | null>(null);
