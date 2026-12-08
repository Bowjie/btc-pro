import { useCallback, useId, useRef, useState, type FocusEvent, type PointerEvent } from 'react';
import type { IndicatorDefinition } from '../../core/models/indicator';
import { HintTooltip } from '../../shared/components/HintTooltip';
import {
  InfoPopover,
  InfoPopoverSection,
  InfoPopoverSource,
  type InfoPopoverCloseOptions,
} from '../../shared/components/InfoPopover';
import { useEscapeKey } from '../../shared/hooks/useEscapeKey';
import { useWindowLayoutChange } from '../../shared/hooks/useWindowLayoutChange';
import {
  hintBridgeStyle,
  hintLayerStyle,
  infoAlign,
  layerSpacerStyle,
  measureInfoAnchor,
  noteLayerStyle,
} from './info-anchor';
import { decidedHeading, INDICATOR_NOTES, NOTE_HEADINGS } from './indicator-notes';
import styles from './IndicatorInfo.module.css';
import { useInfoLayer } from './useInfoLayer';

export interface IndicatorInfoProps {
  definition: IndicatorDefinition;
}

export function IndicatorInfo({ definition }: IndicatorInfoProps) {
  const { id } = definition;
  const note = INDICATOR_NOTES[id];
  const align = infoAlign(definition);
  const descriptionId = useId();
  const noteId = useId();
  const controlRef = useRef<HTMLButtonElement>(null);
  const hoveredRef = useRef(false);
  const focusedRef = useRef(false);
  const skipFocusHintRef = useRef(false);
  const [bubbleHeight, setBubbleHeight] = useState<number | null>(null);
  const { layer, layers } = useInfoLayer(id);
  const hintOpen = layer?.kind === 'hint';
  const noteOpen = layer?.kind === 'note';

  const observeBubble = useCallback((node: HTMLDivElement) => {
    const observer = new ResizeObserver(() => setBubbleHeight(node.offsetHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const showHint = () => {
    const anchor = measureInfoAnchor(controlRef.current);
    if (anchor) layers.showHint(id, anchor);
  };

  const hideHintUnlessHeld = () => {
    if (!hoveredRef.current && !focusedRef.current) layers.close(id, 'hint');
  };

  const openNote = () => {
    hoveredRef.current = false;
    const anchor = measureInfoAnchor(controlRef.current);
    if (anchor) layers.openNote(id, anchor);
  };

  const closeNote = ({ returnFocus }: InfoPopoverCloseOptions) => {
    hoveredRef.current = false;
    layers.close(id, 'note');
    const control = controlRef.current;
    if (!returnFocus || control === null || document.activeElement === control) return;
    skipFocusHintRef.current = true;
    control.focus({ preventScroll: true });
    skipFocusHintRef.current = false;
  };

  useEscapeKey(hintOpen, () => {
    hoveredRef.current = false;
    layers.close(id, 'hint');
  });

  useWindowLayoutChange(layer !== null, () => {
    const anchor = measureInfoAnchor(controlRef.current);
    if (anchor) layers.relayout(id, anchor);
  });

  const enter = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    hoveredRef.current = true;
    showHint();
  };

  const leave = () => {
    hoveredRef.current = false;
    hideHintUnlessHeld();
  };

  const focus = (event: FocusEvent<HTMLButtonElement>) => {
    if (skipFocusHintRef.current || !event.currentTarget.matches(':focus-visible')) return;
    focusedRef.current = true;
    showHint();
  };

  const blur = () => {
    focusedRef.current = false;
    hideHintUnlessHeld();
  };

  const toggleNote = () => {
    if (noteOpen) closeNote({ returnFocus: false });
    else openNote();
  };

  return (
    <div
      className={styles.root}
      data-info-active={layer !== null ? '' : undefined}
      onPointerEnter={enter}
      onPointerLeave={leave}
    >
      <button
        ref={controlRef}
        type="button"
        className={styles.control}
        aria-label={`About ${definition.name}`}
        aria-haspopup="dialog"
        aria-expanded={noteOpen}
        aria-controls={noteOpen ? noteId : undefined}
        aria-describedby={descriptionId}
        data-component="features/indicators/IndicatorInfo"
        onClick={toggleNote}
        onFocus={focus}
        onBlur={blur}
      >
        <svg className={styles.icon} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
          <circle className={styles.ring} cx="6" cy="6" r="4.9" />
          <path className={styles.stem} d="M6 5.6V8.4" />
          <circle className={styles.dot} cx="6" cy="3.6" r=".85" />
        </svg>
      </button>
      <span id={descriptionId} hidden>
        What it does: {note.hint.whatItDoes} Purpose: {note.hint.purpose}
      </span>
      {hintOpen ? (
        <>
          <div aria-hidden="true" className={styles.bridge} style={hintBridgeStyle(layer.anchor, align, bubbleHeight)} />
          <div
            className={`${styles.layer} ${styles.hintLayer} ${align === 'row-bottom' ? styles.fromBottom : ''}`}
            style={hintLayerStyle(layer.anchor)}
          >
            <div aria-hidden="true" className={styles.spacer} style={layerSpacerStyle(layer.anchor, align)} />
            <div ref={observeBubble} className={styles.bubble} onClick={openNote}>
              <HintTooltip whatItDoes={note.hint.whatItDoes} purpose={note.hint.purpose} />
            </div>
          </div>
        </>
      ) : null}
      {noteOpen ? (
        <div
          className={`${styles.layer} ${styles.noteLayer} ${align === 'row-bottom' ? styles.fromBottom : ''}`}
          style={noteLayerStyle(layer.anchor)}
        >
          <div aria-hidden="true" className={styles.spacer} style={layerSpacerStyle(layer.anchor, align)} />
          <InfoPopover id={noteId} title={definition.name} anchorRef={controlRef} onClose={closeNote}>
            <InfoPopoverSection heading={NOTE_HEADINGS.measures}>{note.measures}</InfoPopoverSection>
            <InfoPopoverSection heading={decidedHeading(definition.group)}>{note.decided}</InfoPopoverSection>
            <InfoPopoverSection heading={NOTE_HEADINGS.weakness}>{note.weakness}</InfoPopoverSection>
            <InfoPopoverSource heading={NOTE_HEADINGS.source} href={note.source.href} label={note.source.label} />
          </InfoPopover>
        </div>
      ) : null}
    </div>
  );
}
