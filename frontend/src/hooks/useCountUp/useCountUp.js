import { useEffect, useState } from 'react';

const easeOutCubic = (t) => 1 - (1 - t) ** 3;

/** Anima um número de 0 até "target" (em centavos, para não perder precisão). */
export function useCountUp(targetCents, { duration = 1600, delay = 0 } = {}) {
  const [reduce] = useState(() => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
  const [value, setValue] = useState(() => (reduce ? targetCents : 0));

  useEffect(() => {
    if (reduce) return undefined;

    let frame;
    let start;
    const timer = setTimeout(() => {
      const tick = (now) => {
        start ??= now;
        const progress = Math.min((now - start) / duration, 1);
        setValue(Math.round(targetCents * easeOutCubic(progress)));
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, delay);

    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [targetCents, duration, delay, reduce]);

  return reduce ? targetCents : value;
}
