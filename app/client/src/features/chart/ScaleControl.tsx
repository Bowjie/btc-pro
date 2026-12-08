import type { PriceScale } from '../../core/models/price-scale';
import { SegmentedControl, type SegmentedOption } from '../../shared/components/SegmentedControl';

const OPTIONS: readonly SegmentedOption<PriceScale>[] = [
  { value: 'linear', label: 'Linear' },
  { value: 'log', label: 'Log' },
];

interface ScaleControlProps {
  value: PriceScale;
  onChange: (scale: PriceScale) => void;
}

export function ScaleControl({ value, onChange }: ScaleControlProps) {
  return (
    <SegmentedControl
      label="Price scale"
      options={OPTIONS}
      value={value}
      onChange={onChange}
      dataComponent="features/chart/ScaleControl"
    />
  );
}
