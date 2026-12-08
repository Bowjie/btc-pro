import { createContext } from 'react';
import type { ConfluenceStore } from './confluence-store';

export const ConfluenceStoreContext = createContext<ConfluenceStore | null>(null);
