import { useContext, useEffect } from 'react';
import type { SourceRow } from '../../core/models/source-state';
import { SourceRegistryContext } from './source-registry';

export function useSourceRow(row: SourceRow | null): void {
  const registry = useContext(SourceRegistryContext);
  const id = row?.id ?? null;

  useEffect(() => {
    if (registry === null || id === null) return;
    return () => registry.unregister(id);
  }, [registry, id]);

  useEffect(() => {
    if (registry !== null && row !== null) registry.register(row);
  }, [registry, row]);

  if (registry === null) throw new Error('useSourceRow must be called inside a SourceRegistryProvider');
}
