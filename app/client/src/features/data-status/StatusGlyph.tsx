import type { JSX } from 'react';
import styles from './StatusGlyph.module.css';

export type StatusGlyphKind = 'live' | 'polling' | 'reconnecting' | 'stale';

const TONE: Record<StatusGlyphKind, string> = {
  live: styles.live,
  polling: styles.warning,
  reconnecting: styles.warning,
  stale: styles.stale,
};

function Shape({ kind }: { kind: StatusGlyphKind }): JSX.Element {
  switch (kind) {
    case 'live':
      return <circle cx="6" cy="6" r="4.2" fill="currentColor" />;
    case 'polling':
      return (
        <>
          <circle cx="6" cy="6" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="6" cy="6" r="1.8" fill="currentColor" />
        </>
      );
    case 'reconnecting':
      return (
        <circle
          cx="6"
          cy="6"
          r="4.2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeDasharray="0.1 3.3"
          strokeLinecap="round"
        />
      );
    case 'stale':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M6 1.8 10.6 10H1.4Z" />
          <path d="M6 5V7.2M6 8.6V8.7" />
        </g>
      );
  }
}

export function StatusGlyph({ kind }: { kind: StatusGlyphKind }): JSX.Element {
  return (
    <svg className={`${styles.glyph} ${TONE[kind]}`} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <Shape kind={kind} />
    </svg>
  );
}
