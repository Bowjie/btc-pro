import { useEffect, useId, useRef, type FocusEvent, type ReactNode, type RefObject } from 'react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { useOutsideClick } from '../hooks/useOutsideClick';
import { Button } from './Button';
import styles from './InfoPopover.module.css';

export interface InfoPopoverCloseOptions {
  returnFocus: boolean;
}

export interface InfoPopoverProps {
  id: string;
  title: string;
  anchorRef: RefObject<HTMLElement | null>;
  onClose: (options: InfoPopoverCloseOptions) => void;
  children: ReactNode;
}

export interface InfoPopoverSectionProps {
  heading: string;
  children: ReactNode;
}

export interface InfoPopoverSourceProps {
  heading: string;
  href: string;
  label: string;
}

function isHttpsUrl(href: string): boolean {
  return URL.canParse(href) && new URL(href).protocol === 'https:';
}

export function InfoPopover({ id, title, anchorRef, onClose, children }: InfoPopoverProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogRef.current?.focus({ preventScroll: true });
  }, []);

  useEscapeKey(true, () => onClose({ returnFocus: true }));

  useOutsideClick(true, [dialogRef, anchorRef], () => onClose({ returnFocus: false }));

  const closeOnFocusLeave = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (!(next instanceof Node)) return;
    if (event.currentTarget.contains(next) || anchorRef.current?.contains(next)) return;
    onClose({ returnFocus: false });
  };

  return (
    <div
      ref={dialogRef}
      id={id}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      className={styles.popover}
      data-component="shared/components/InfoPopover"
      onBlur={closeOnFocusLeave}
    >
      <div className={styles.head}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <Button kind="ghost" size="sm" className={styles.close} onClick={() => onClose({ returnFocus: true })}>
          Close
        </Button>
      </div>
      {children}
    </div>
  );
}

export function InfoPopoverSection({ heading, children }: InfoPopoverSectionProps) {
  return (
    <section className={styles.section}>
      <h3 className={styles.heading}>{heading}</h3>
      <p className={styles.body}>{children}</p>
    </section>
  );
}

export function InfoPopoverSource({ heading, href, label }: InfoPopoverSourceProps) {
  return (
    <InfoPopoverSection heading={heading}>
      {isHttpsUrl(href) ? (
        <a href={href} target="_blank" rel="noopener noreferrer">
          {label}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      ) : (
        label
      )}
    </InfoPopoverSection>
  );
}
