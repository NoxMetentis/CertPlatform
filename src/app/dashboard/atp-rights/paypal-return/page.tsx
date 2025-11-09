"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

export default function AtpPaypalReturn() {
  const sp = useSearchParams();
  const router = useRouter();
  const fired = useRef(false);

  useEffect(() => {
    const token = sp.get("token"); // PayPal order ID
    if (!token) {
      router.replace("/dashboard/atp-rights");
      return;
    }
    if (fired.current) return;
    fired.current = true;

    (async () => {
      await fetch("/api/paypal/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: token }),
      }).catch(() => {});
      router.replace(
        `/dashboard/atp-rights/success?mode=paid&orderId=${token}`
      );
    })();
  }, [sp, router]);

  return null;
}
