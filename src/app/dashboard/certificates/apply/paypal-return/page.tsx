// app/dashboard/certificates/apply/paypal-return/page.tsx
"use client";
import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function PayPalReturn() {
  const sp = useSearchParams();
  const router = useRouter();
  const fired = useRef(false);

  useEffect(() => {
    const token = sp.get("token"); // PayPal order ID
    if (!token) {
      router.replace("/dashboard/certificates");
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
      // send user to success screen that will poll until webhook finishes
      router.replace(
        `/dashboard/certificates/apply/success?mode=paid&orderId=${token}`
      );
    })();
  }, [sp, router]);

  return null;
}
