import type { IndicatorId, IndicatorPaneIndicatorDefinition } from '../../core/models/indicator';
import {
  INDICATOR_DEFINITIONS,
  INDICATOR_DEFINITION_BY_ID,
  MAX_LOWER_PANES,
} from '../../core/models/indicator-definitions';
import type { IndicatorVisibility } from '../../core/storage/preferences';

export const PANE_DEFINITIONS: readonly IndicatorPaneIndicatorDefinition[] = INDICATOR_DEFINITIONS.filter(
  (definition): definition is IndicatorPaneIndicatorDefinition => definition.placement === 'pane',
).toSorted((a, b) => a.pane.order - b.pane.order);

export function isPaneIndicator(id: IndicatorId): boolean {
  return INDICATOR_DEFINITION_BY_ID.get(id)?.placement === 'pane';
}

export function visiblePaneCount(visibility: IndicatorVisibility): number {
  return PANE_DEFINITIONS.reduce((count, definition) => count + (visibility[definition.id] ? 1 : 0), 0);
}

export function limitPanes(visibility: IndicatorVisibility): IndicatorVisibility {
  let shown = 0;
  let next: Record<IndicatorId, boolean> | null = null;
  for (const definition of PANE_DEFINITIONS) {
    if (!visibility[definition.id]) continue;
    shown += 1;
    if (shown <= MAX_LOWER_PANES) continue;
    next ??= { ...visibility };
    next[definition.id] = false;
  }
  return next ?? visibility;
}

export function isPaneBlocked(visibility: IndicatorVisibility, id: IndicatorId): boolean {
  return isPaneIndicator(id) && !visibility[id] && visiblePaneCount(visibility) >= MAX_LOWER_PANES;
}

export function withToggle(visibility: IndicatorVisibility, id: IndicatorId, on: boolean): IndicatorVisibility {
  if (visibility[id] === on) return visibility;
  if (on && isPaneBlocked(visibility, id)) return visibility;
  return { ...visibility, [id]: on };
}

export function visibleIndicatorIds(visibility: IndicatorVisibility): readonly IndicatorId[] {
  return INDICATOR_DEFINITIONS.filter((definition) => visibility[definition.id]).map((definition) => definition.id);
}
