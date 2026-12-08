import { useContext } from 'react';
import type { SourceRow } from '../../core/models/source-state';
import { SourceRowsContext } from './source-registry';

export function useSourceRows(): readonly SourceRow[] {
  const rows = useContext(SourceRowsContext);
  if (rows === null) throw new Error('useSourceRows must be called inside a SourceRegistryProvider');
  return rows;
}
