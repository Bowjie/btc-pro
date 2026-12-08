const SECOND_MS = 1000;

export interface SecondClock {
  subscribe(listener: () => void): () => void;
  getSnapshot(): number;
}

function currentSecond(): number {
  return Math.floor(Date.now() / SECOND_MS) * SECOND_MS;
}

export function createSecondClock(): SecondClock {
  const listeners = new Set<() => void>();
  let now = currentSecond();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const schedule = (): void => {
    timer = setTimeout(tick, SECOND_MS - (Date.now() % SECOND_MS));
  };

  const tick = (): void => {
    schedule();
    const next = currentSecond();
    if (next === now) return;
    now = next;
    for (const listener of [...listeners]) listener();
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      if (timer === undefined) {
        now = currentSecond();
        schedule();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0 || timer === undefined) return;
        clearTimeout(timer);
        timer = undefined;
      };
    },
    getSnapshot: () => now,
  };
}

export const secondClock = createSecondClock();
