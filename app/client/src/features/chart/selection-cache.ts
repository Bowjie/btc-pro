export function createSelectionGetter<S, T>(
  getSnapshot: () => S,
  selector: (snapshot: S) => T,
  isEqual?: (previous: T, next: T) => boolean,
): () => T {
  let hasSelection = false;
  let lastSnapshot: S | undefined;
  let lastSelection: T | undefined;
  return () => {
    const snapshot = getSnapshot();
    if (hasSelection && snapshot === lastSnapshot) return lastSelection as T;
    const next = selector(snapshot);
    const keepPrevious = hasSelection && isEqual !== undefined && isEqual(lastSelection as T, next);
    hasSelection = true;
    lastSnapshot = snapshot;
    if (!keepPrevious) lastSelection = next;
    return lastSelection as T;
  };
}
