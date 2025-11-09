// src/lib/useViewParam.ts
"use client";

import { useRouter, useSearchParams } from "next/navigation";

export function useViewParam(defaultView: "table" | "cards" = "table") {
  const sp = useSearchParams();
  const router = useRouter();
  const view = (sp.get("view") as "table" | "cards") || defaultView;
  const setView = (next: "table" | "cards") => {
    const p = new URLSearchParams(sp.toString());
    if (next === defaultView) p.delete("view");
    else p.set("view", next);
    router.replace(`?${p.toString()}`);
  };
  return [view, setView] as const;
}
