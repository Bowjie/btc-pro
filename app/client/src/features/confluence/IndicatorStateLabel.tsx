import { isTallyIndicatorId } from '../../core/confluence/tally-membership';
import type { TallyIndicatorId } from '../../core/models/confluence';
import type { IndicatorId } from '../../core/models/indicator';
import { StateChip } from '../../shared/components/StateChip';
import { useIndicatorState } from './useIndicatorState';

export interface IndicatorStateLabelProps {
  id: IndicatorId;
}

interface TallyStateChipProps {
  id: TallyIndicatorId;
}

function TallyStateChip({ id }: TallyStateChipProps) {
  const reading = useIndicatorState(id);
  return <StateChip state={reading.state} flag={reading.flag} />;
}

export function IndicatorStateLabel({ id }: IndicatorStateLabelProps) {
  return isTallyIndicatorId(id) ? <TallyStateChip id={id} /> : null;
}
