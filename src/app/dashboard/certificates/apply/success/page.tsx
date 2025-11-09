// app/dashboard/certificates/apply/success/page.tsx
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { CheckCircle2, Loader2, Receipt } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

type Item = {
  applyId: number;
  certificateId: number;
  name: string;
  status: string;
};

export default function SuccessPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id;

  const mode = sp.get("mode") || "paid"; // "paid" | "free"
  const orderId = sp.get("orderId") || "";
  const applicationIdFromQS = sp.get("applicationId") || "";

  const [checking, setChecking] = useState(mode === "paid");
  const [foundAppId, setFoundAppId] = useState<number | null>(
    applicationIdFromQS ? Number(applicationIdFromQS) : null
  );

  // Poll for the new application so user doesn't need to refresh
  useEffect(() => {
    if (!userId || mode !== "paid" || foundAppId) return;

    let timer: any;
    let attempts = 0;

    const tick = async () => {
      attempts++;
      try {
        const res = await fetch(`/api/my-certificates?userId=${userId}`, {
          cache: "no-store",
        });
        const json = await res.json();
        const rows: Item[] = json?.data || [];

        // naive heuristic: pick the newest APPLIED row (your API can include createdAt to be precise)
        const applied = rows.find((r) =>
          String(r.status).toUpperCase().includes("APPLIED")
        );
        if (applied) {
          setFoundAppId(applied.applyId);
          setChecking(false);
          return;
        }
      } catch {
        // ignore and retry
      }
      if (attempts < 12) {
        timer = setTimeout(tick, 1000); // up to ~12s
      } else {
        setChecking(false); // stop after 12s; user can continue
      }
    };

    tick();
    return () => timer && clearTimeout(timer);
  }, [mode, userId, foundAppId]);

  const goNow = () => router.replace("/dashboard/certificates");

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <Card className="max-w-lg w-full shadow-lg">
        <CardContent className="p-8 text-center space-y-4">
          <div className="mx-auto h-14 w-14 rounded-full bg-emerald-100 flex items-center justify-center">
            {checking ? (
              <Loader2 className="h-7 w-7 animate-spin text-emerald-700" />
            ) : (
              <CheckCircle2 className="h-7 w-7 text-emerald-700" />
            )}
          </div>

          <h1 className="text-2xl font-semibold">
            {mode === "free"
              ? "Application submitted"
              : checking
                ? "Finalizing your payment…"
                : "Payment successful"}
          </h1>

          <p className="text-sm text-muted-foreground">
            {mode === "free"
              ? "Your application has been recorded."
              : checking
                ? "We’re confirming your payment and creating your application."
                : "Your application is ready."}
          </p>

          {/* Optional: invoice/receipt link once you implement it */}
          {mode === "paid" && !checking && orderId && (
            <div className="pt-1">
              <Button asChild variant="outline">
                <Link
                  href={`/api/payments/invoice?orderId=${orderId}`}
                  prefetch={false}
                >
                  <Receipt className="mr-2 h-4 w-4" />
                  Download Receipt
                </Link>
              </Button>
            </div>
          )}

          <div className="pt-2">
            <Button onClick={goNow} className="w-full">
              Go to My Certificates
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
