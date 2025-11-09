"use client";
import { useEffect, useRef, useState } from "react";

/** Ensures a spinner is visible for at least `minMs` even if loading flips fast. */
export function useMinSpinner(isLoading: boolean, minMs = 700) {
  const [show, setShow] = useState(false);
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    if (isLoading) {
      if (!startRef.current) startRef.current = performance.now();
      setShow(true);
      return;
    }
    if (startRef.current !== null) {
      const elapsed = performance.now() - startRef.current;
      const remaining = minMs - elapsed;
      if (remaining > 0) {
        const t = setTimeout(() => {
          setShow(false);
          startRef.current = null;
        }, remaining);
        return () => clearTimeout(t);
      }
      setShow(false);
      startRef.current = null;
    } else {
      setShow(false);
    }
  }, [isLoading, minMs]);

  return show;
}
