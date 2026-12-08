import type { CSSProperties } from 'react';
import type { IndicatorDefinition } from '../../core/models/indicator';
import { hasStateSlot } from './indicator-groups';

export type InfoAlign = 'row-top' | 'row-bottom';

export interface InfoAnchor {
  readonly rowTop: number;
  readonly rowBottom: number;
  readonly controlLeft: number;
  readonly listLeft: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly edgeInset: number;
}

export function infoAlign(definition: IndicatorDefinition): InfoAlign {
  return hasStateSlot(definition) ? 'row-top' : 'row-bottom';
}

export function measureInfoAnchor(control: HTMLElement | null): InfoAnchor | null {
  const row = control?.closest('[data-indicator]');
  const list = control?.closest('[data-indicator-list]');
  if (!control || !row || !list) return null;
  const rowRect = row.getBoundingClientRect();
  const viewport = document.documentElement;
  const edgeInset = Number.parseFloat(getComputedStyle(viewport).getPropertyValue('--space-2'));
  return {
    rowTop: rowRect.top,
    rowBottom: rowRect.bottom,
    controlLeft: control.getBoundingClientRect().left,
    listLeft: list.getBoundingClientRect().left,
    viewportWidth: viewport.clientWidth,
    viewportHeight: viewport.clientHeight,
    edgeInset: Number.isFinite(edgeInset) ? edgeInset : 0,
  };
}

export function hintLayerStyle(anchor: InfoAnchor): CSSProperties {
  return { right: `calc(${anchor.viewportWidth - anchor.listLeft}px + var(--space-2))` };
}

export function noteLayerStyle(anchor: InfoAnchor): CSSProperties {
  return { right: `calc(${anchor.viewportWidth - anchor.listLeft}px + var(--space-2) + var(--space-half))` };
}

export function layerSpacerStyle(anchor: InfoAnchor, align: InfoAlign): CSSProperties {
  const offset = align === 'row-top' ? anchor.rowTop : anchor.viewportHeight - anchor.rowBottom;
  return { flexBasis: `max(0px, calc(${offset}px - var(--space-2)))` };
}

function bubbleSpan(anchor: InfoAnchor, align: InfoAlign, height: number | null): { top: number; bottom: number } {
  if (height === null) return { top: anchor.rowTop, bottom: anchor.rowBottom };
  const min = anchor.edgeInset;
  const max = anchor.viewportHeight - anchor.edgeInset;
  const preferred = align === 'row-top' ? anchor.rowTop : anchor.rowBottom - height;
  const top = Math.max(min, Math.min(preferred, max - height));
  return { top, bottom: Math.min(top + height, max) };
}

export function hintBridgeStyle(anchor: InfoAnchor, align: InfoAlign, bubbleHeight: number | null): CSSProperties {
  const bubble = bubbleSpan(anchor, align, bubbleHeight);
  const top = Math.min(bubble.top, anchor.rowTop);
  const bottom = Math.max(bubble.bottom, anchor.rowBottom);
  const at = (y: number) => `${y - top}px`;
  return {
    top,
    left: `calc(${anchor.listLeft}px - var(--space-2) - var(--space-1))`,
    width: `calc(${anchor.controlLeft - anchor.listLeft}px + var(--space-2) + var(--space-1))`,
    height: bottom - top,
    clipPath: `polygon(0 ${at(bubble.top)}, 100% ${at(anchor.rowTop)}, 100% ${at(anchor.rowBottom)}, 0 ${at(bubble.bottom)})`,
  };
}
