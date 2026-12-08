import { TIMEFRAMES, type Timeframe } from '../../core/models/timeframe';
import { SegmentedControl, type SegmentedOption } from '../../shared/components/SegmentedControl';

const OPTIONS: readonly SegmentedOption<Timeframe>[] = TIMEFRAMES.map((timeframe) => ({ value: timeframe, label: timeframe }));

interface TimeframeSwitchProps {
  value: Timeframe;
  onChange: (timeframe: Timeframe) => void;
}

export function TimeframeSwitch({ value, onChange }: TimeframeSwitchProps) {
  return (
    <SegmentedControl
      label="Timeframe"
      options={OPTIONS}
      value={value}
      onChange={onChange}
      dataComponent="features/chart/TimeframeSwitch"
    />
  );
}
