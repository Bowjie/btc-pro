import styles from './ToggleSwitch.module.css';

export interface ToggleSwitchProps {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
  blocked?: boolean;
  describedBy?: string;
}

export function ToggleSwitch({ checked, label, onChange, blocked = false, describedBy }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-disabled={blocked || undefined}
      aria-describedby={describedBy}
      className={styles.switch}
      onClick={() => {
        if (!blocked) onChange(!checked);
      }}
    >
      <span className={`${styles.track} ${checked ? styles.on : ''} ${blocked ? styles.blocked : ''}`}>
        <span className={styles.knob} />
      </span>
    </button>
  );
}
