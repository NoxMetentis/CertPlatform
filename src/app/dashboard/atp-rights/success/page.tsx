"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, Loader2, Receipt } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

export default function AtpSuccessPage() {
  const sp = useSearchParams();
  const router = useRouter();

  // Modes:
  // - "paid": came back from PayPal → expects ?orderId=<paypalOrderId>
  // - "free": zero-dollar flows → may carry ?actOid=<activationOrderId> and/or ?appOid=<applicationOrderId>
  // - (compat) "free-app": if you ever route like `?mode=free-app&orderId=...`, we’ll still show receipt
  const mode = (sp.get("mode") || "paid").toLowerCase();

  // Paid path (PayPal)
  const orderIdPaid = sp.get("orderId") || "";

  // Free paths (internal zero-dollar receipts)
  const activationOrderId = sp.get("actOid") || ""; // FREE-ATP-...
  const applicationOrderId = sp.get("appOid") || ""; // FREE-APP-...

  // Back-compat: if you ever used `mode=free-app&orderId=...`
  const orderIdFreeAppCompat =
    mode === "free-app" ? sp.get("orderId") || "" : "";

  const [checking, setChecking] = useState(mode === "paid");

  // "paid" shows a short spinner to feel like we're finalizing the capture.
  useEffect(() => {
    if (mode !== "paid") {
      setChecking(false);
      return;
    }
    const t = setTimeout(() => setChecking(false), 800);
    return () => clearTimeout(t);
  }, [mode]);

  const goManage = () => router.replace("/dashboard/atp-rights");

  // Build the header + subtext based on mode and available receipts
  const { titleText, subtitleText } = useMemo(() => {
    if (mode === "paid") {
      return {
        titleText: checking ? "Finalizing your payment…" : "Payment successful",
        subtitleText: checking
          ? "We’re confirming your payment and activating your issuance window."
          : "Your issuance window is now active.",
      };
    }

    // free / free-app
    const hasAct = !!activationOrderId;
    const hasApp = !!applicationOrderId || !!orderIdFreeAppCompat;

    if (hasAct && hasApp) {
      return {
        titleText: "Activation & application completed",
        subtitleText:
          "Your one-year issuance window is active and your application was submitted.",
      };
    }
    if (hasAct) {
      return {
        titleText: "Issuance rights activated",
        subtitleText: "Your one-year issuance window is now active.",
      };
    }
    if (hasApp) {
      return {
        titleText: "Application submitted",
        subtitleText: "Your certificate application has been recorded.",
      };
    }
    // No receipts present, but mode=free
    return {
      titleText: "Completed",
      subtitleText: "Your action has been recorded.",
    };
  }, [
    mode,
    checking,
    activationOrderId,
    applicationOrderId,
    orderIdFreeAppCompat,
  ]);

  const ReceiptButton = ({ oid, label }: { oid: string; label: string }) => {
    if (!oid) return null;
    return (
      <Button asChild variant="outline" className="w-full">
        <Link
          href={`/api/payments/invoice?orderId=${encodeURIComponent(oid)}`}
          prefetch={false}
        >
          <Receipt className="mr-2 h-4 w-4" />
          {label}
        </Link>
      </Button>
    );
  };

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

          <h1 className="text-2xl font-semibold">{titleText}</h1>

          <p className="text-sm text-muted-foreground">{subtitleText}</p>

          {/* Paid receipt */}
          {mode === "paid" && !checking && orderIdPaid && (
            <div className="pt-1 space-y-2">
              <ReceiptButton oid={orderIdPaid} label="Download Receipt" />
            </div>
          )}

          {/* Free receipts */}
          {mode === "free" && (
            <div className="pt-1 space-y-2">
              <ReceiptButton
                oid={activationOrderId}
                label="Download Activation Receipt"
              />
              <ReceiptButton
                oid={applicationOrderId}
                label="Download Application Receipt"
              />
            </div>
          )}

          {/* Back-compat: free-app mode with ?orderId=... */}
          {mode === "free-app" && orderIdFreeAppCompat && (
            <div className="pt-1 space-y-2">
              <ReceiptButton
                oid={orderIdFreeAppCompat}
                label="Download Application Receipt"
              />
            </div>
          )}

          <div className="pt-2">
            <Button onClick={goManage} className="w-full">
              Back to Manage Certificates
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
