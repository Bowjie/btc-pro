import { useMemo, useState, type JSX, type ReactNode } from 'react';
import type { SourceId, SourceRow } from '../../core/models/source-state';
import { SourceRegistryContext, SourceRowsContext, byOrder, sameRow, type SourceRegistry } from './source-registry';

export interface SourceRegistryProviderProps {
  children: ReactNode;
}

export function SourceRegistryProvider({ children }: SourceRegistryProviderProps): JSX.Element {
  const [rows, setRows] = useState<ReadonlyMap<SourceId, SourceRow>>(() => new Map());

  const registry = useMemo<SourceRegistry>(
    () => ({
      register: (row) =>
        setRows((previous) => {
          if (sameRow(previous.get(row.id), row)) return previous;
          const next = new Map(previous);
          next.set(row.id, row);
          return next;
        }),
      unregister: (id) =>
        setRows((previous) => {
          if (!previous.has(id)) return previous;
          const next = new Map(previous);
          next.delete(id);
          return next;
        }),
    }),
    [],
  );

  const sorted = useMemo(() => [...rows.values()].sort(byOrder), [rows]);

  return (
    <SourceRegistryContext value={registry}>
      <SourceRowsContext value={sorted}>{children}</SourceRowsContext>
    </SourceRegistryContext>
  );
}
