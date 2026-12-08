import { useId, useState, type ReactNode } from 'react';
import type { IndicatorDefinition, IndicatorGroupDefinition } from '../../core/models/indicator';
import { INDICATOR_DEFINITIONS, INDICATOR_GROUPS } from '../../core/models/indicator-definitions';
import { Button } from '../../shared/components/Button';
import { ResetIcon } from '../../shared/components/ResetIcon';
import { InfoLayerContext } from './info-layer-context';
import { createInfoLayerStore } from './info-layer-store';
import { IndicatorInfo } from './IndicatorInfo';
import styles from './IndicatorList.module.css';
import { IndicatorRow } from './IndicatorRow';
import { useIndicatorToggles } from './useIndicatorToggles';
import { isPaneBlocked } from './visibility';

export interface IndicatorListProps {
  renderState?: (definition: IndicatorDefinition) => ReactNode;
}

interface IndicatorGroupSectionProps extends IndicatorListProps {
  group: IndicatorGroupDefinition;
}

function IndicatorGroupSection({ group, renderState }: IndicatorGroupSectionProps) {
  const headingId = useId();
  const { visibility, setVisible } = useIndicatorToggles();
  const definitions = INDICATOR_DEFINITIONS.filter((definition) => definition.group === group.id);
  return (
    <section className={styles.group} style={{ flexGrow: definitions.length }} aria-labelledby={headingId}>
      <h3 id={headingId} className={styles.groupName}>
        {group.name}
      </h3>
      <ul className={styles.rows}>
        {definitions.map((definition) => (
          <IndicatorRow
            key={definition.id}
            definition={definition}
            on={visibility[definition.id]}
            blocked={isPaneBlocked(visibility, definition.id)}
            onToggle={(on) => setVisible(definition.id, on)}
            state={renderState?.(definition)}
            info={<IndicatorInfo definition={definition} />}
          />
        ))}
      </ul>
    </section>
  );
}

export function IndicatorList({ renderState }: IndicatorListProps) {
  const { resetToDefaults } = useIndicatorToggles();
  const [infoLayers] = useState(createInfoLayerStore);
  return (
    <InfoLayerContext value={infoLayers}>
      <aside
        className={styles.list}
        aria-label="Indicators"
        data-component="features/indicators/IndicatorList"
        data-indicator-list=""
      >
        <div className={styles.header}>
          <h2 className={styles.title}>Indicators</h2>
          <Button kind="ghost" size="sm" icon={<ResetIcon />} onClick={resetToDefaults}>
            Reset to defaults
          </Button>
        </div>
        {INDICATOR_GROUPS.map((group) => (
          <IndicatorGroupSection key={group.id} group={group} renderState={renderState} />
        ))}
      </aside>
    </InfoLayerContext>
  );
}
