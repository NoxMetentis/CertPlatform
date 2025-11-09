"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useCountUp } from "@/hooks/useCountUp";

type Stat = { number: string | number; label: string };

function useInView<T extends HTMLElement>(threshold = 0.2) {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true);
      },
      { threshold }
    );

    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  return { ref, visible };
}

function parseStat(raw: string | number) {
  const s = String(raw).trim();
  const m = s.match(/^([\d,\.]+)(.*)$/);
  const num = m ? Number(m[1].replace(/,/g, "")) : Number(s);
  const suffix = m ? m[2] : "";
  return { end: isNaN(num) ? 0 : num, suffix };
}

export function StatsGrid({ stats }: { stats: Stat[] }) {
  const { ref, visible } = useInView<HTMLDivElement>(0.2);

  return (
    <div ref={ref} className="grid grid-cols-2 gap-6 lg:grid-cols-4 lg:gap-8">
      {stats.map(({ number, label }) => {
        const { end, suffix } = useMemo(() => parseStat(number), [number]);
        const value = useCountUp({ end, startWhen: visible, duration: 1500 });
        const formatted = useMemo(
          () => new Intl.NumberFormat().format(value),
          [value]
        );

        return (
          <div key={label} className="text-center">
            <div className="text-3xl lg:text-4xl font-bold text-primary mb-2">
              {formatted}
              {suffix}
            </div>
            <div className="text-sm text-muted-foreground">{label}</div>
          </div>
        );
      })}
    </div>
  );
}
