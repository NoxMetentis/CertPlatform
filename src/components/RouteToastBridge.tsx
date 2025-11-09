// components/RouteToastBridge.tsx
"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";

type RouteToastPayload = {
  title?: string;
  description?: string;
  // map your old variants to sonner styles:
  variant?: "default" | "destructive" | "success" | "info";
  duration?: number;
};

const ROUTE_TOAST_KEY = "route_toast";

/** Call this before router.push/replace; the toast shows on the *next* page. */
export function setRouteToast(payload: RouteToastPayload) {
  try {
    sessionStorage.setItem(ROUTE_TOAST_KEY, JSON.stringify(payload));
  } catch {}
}

export default function RouteToastBridge() {
  const pathname = usePathname(); // re-check on each nav

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(ROUTE_TOAST_KEY);
      if (!raw) return;

      const data = JSON.parse(raw) as RouteToastPayload;

      // Map variant -> sonner function
      const show =
        data.variant === "destructive"
          ? toast.error
          : data.variant === "success"
          ? toast.success
          : data.variant === "info"
          ? toast.info
          : toast; // default

      show(data.title ?? "Notice", {
        description: data.description ?? "",
        duration: data.duration ?? 4500,
      });

      sessionStorage.removeItem(ROUTE_TOAST_KEY);
    } catch {}
  }, [pathname]);

  return null;
}
