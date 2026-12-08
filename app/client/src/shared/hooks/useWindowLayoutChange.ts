import { useEffect, useEffectEvent } from 'react';

export function useWindowLayoutChange(active: boolean, onChange: () => void): void {
  const handleChange = useEffectEvent(() => onChange());
  useEffect(() => {
    if (!active) return;
    const onLayoutChange = () => handleChange();
    window.addEventListener('resize', onLayoutChange);
    window.addEventListener('scroll', onLayoutChange, { capture: true, passive: true });
    return () => {
      window.removeEventListener('resize', onLayoutChange);
      window.removeEventListener('scroll', onLayoutChange, { capture: true });
    };
  }, [active]);
}
