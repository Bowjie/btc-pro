import { useId, type ReactNode } from 'react';
import type { IndicatorDefinition } from '../../core/models/indicator';
import { ToggleSwitch } from '../../shared/components/ToggleSwitch';
import { hasStateSlot } from './indicator-groups';
import styles from './IndicatorRow.module.css';

export interface IndicatorRowProps {
  definition: IndicatorDefinition;
  on: boolean;
  blocked: boolean;
  onToggle: (on: boolean) => void;
  state?: ReactNode;
  info?: ReactNode;
}

export function IndicatorRow({ definition, on, blocked, onToggle, state, info }: IndicatorRowProps) {
  const noteId = useId();
  const dotted = definition.markers.includes('halving');
  return (
    <li
      className={`${styles.row} ${blocked ? styles.blockedRow : ''}`}
      data-component="features/indicators/IndicatorRow"
      data-indicator={definition.id}
    >
      <span
        aria-hidden="true"
        className={`${styles.swatch} ${dotted ? styles.dotted : ''}`}
        style={{ borderTopColor: `var(${definition.swatch})` }}
      />
      <span className={styles.text}>
        <span className={`${styles.name} ${on ? styles.nameOn : ''}`}>{definition.name}</span>
        {blocked ? (
          <span id={noteId} className={styles.note}>
            Hide a pane first
          </span>
        ) : null}
      </span>
      {hasStateSlot(definition) ? (
        <span className={styles.stateSlot} data-slot="state">
          {state}
        </span>
      ) : null}
      <span className={styles.infoSlot} data-slot="info">
        {info}
      </span>
      <ToggleSwitch
        checked={on}
        label={`Show ${definition.name}`}
        blocked={blocked}
        describedBy={blocked ? noteId : undefined}
        onChange={onToggle}
      />
    </li>
  );
}
