import { useEffect, useEffectEvent, type RefObject } from 'react';

export function useOutsideClick(
  active: boolean,
  insideRefs: readonly RefObject<Element | null>[],
  onOutsideClick: () => void,
): void {
  const isInside = useEffectEvent(
    (target: EventTarget | null) =>
      target instanceof Node && insideRefs.some((ref) => ref.current?.contains(target) ?? false),
  );
  const handleOutsideClick = useEffectEvent(() => onOutsideClick());
  useEffect(() => {
    if (!active) return;
    let pressStartedOutside = false;
    const onPointerDown = (event: PointerEvent) => {
      pressStartedOutside = !isInside(event.target);
    };
    const onClick = (event: MouseEvent) => {
      const outside = pressStartedOutside && !isInside(event.target);
      pressStartedOutside = false;
      if (outside) handleOutsideClick();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('click', onClick, true);
    };
  }, [active]);
}
