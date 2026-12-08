import type { IndicatorDefinition, IndicatorGroup } from '../../core/models/indicator';

export const STATE_GROUPS: readonly IndicatorGroup[] = ['trend-momentum', 'cycle-valuation'];

export function hasStateSlot(definition: IndicatorDefinition): boolean {
  return STATE_GROUPS.includes(definition.group);
}
