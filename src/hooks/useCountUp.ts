"use client";

import { useEffect, useRef, useState } from "react";

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export function useCountUp({
  end,
  startWhen = false,
  duration = 1500,          // a little quicker feels nicer from halfway
  startFraction = 0.6,      // start at 50% of the end value
  minEndForFraction = 10,   // small numbers start from 0 to avoid odd jumps
}: {
  end: number;
  startWhen?: boolean;
  duration?: number;
  startFraction?: number;
  minEndForFraction?: number;
}) {
  const [val, setVal] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startedAt = useRef<number | null>(null);

  useEffect(() => {
    if (!startWhen) return;

    const startValue =
      end >= minEndForFraction
        ? Math.max(0, Math.floor(end * startFraction))
        : 0;

    // Respect reduced motion
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVal(end);
      return;
    }

    setVal(startValue);
    const delta = Math.max(0, end - startValue);

    const step = (ts: number) => {
      if (startedAt.current == null) startedAt.current = ts;
      const p = Math.min(1, (ts - startedAt.current) / duration);
      const next = startValue + Math.round(delta * easeOutCubic(p));
      setVal(next);
      if (p < 1) rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      startedAt.current = null;
    };
  }, [end, duration, startWhen, startFraction, minEndForFraction]);

  return val;
}
