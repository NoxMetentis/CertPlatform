// app/dashboard/certificates/apply/checkout/page.tsx
"use client";

import { setRouteToast } from "@/components/RouteToastBridge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import {
  ArrowLeft,
  Award,
  Building2,
  CreditCard,
  Loader2,
  Percent,
  Receipt,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

type Cert = {
  id: number;
  name: string;
  type: string | null;
  price?: string;
  eligibility?: string;
};

type Institute = {
  id: number;
  name: string;
  company: string | null;
  country: string | null;
};

export default function CheckoutPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();

  const userId = Number(sp.get("userId") || user?.id || 0);
  const instituteId = sp.get("instituteId") || "";
  const certificateId = sp.get("certificateId") || "";

  const [inst, setInst] = useState<Institute | null>(null);
  const [cert, setCert] = useState<Cert | null>(null);
  const [loading, setLoading] = useState(true);
  const [eligChecking, setEligChecking] = useState(true);

  const [voucher, setVoucher] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<string | null>(null);
  const [discount, setDiscount] = useState<number>(0);
  const [voucherLoading, setVoucherLoading] = useState(false);

  const [creating, setCreating] = useState(false);

  // guards for duplicate validations & in-flight cancellation
  const validatingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const displayName = user?.name ?? "—";
  const basePrice = useMemo(() => {
    const p = Number((cert?.price || "0").replace(/[^\d.]/g, ""));
    return isFinite(p) ? p : 0;
  }, [cert?.price]);
  const total = Math.max(0, basePrice - discount);

  // normalize voucher: trim, remove spaces, uppercase
  const normalizeCode = (raw: string) =>
    raw.trim().replace(/\s+/g, "").toUpperCase();

  // detailed error toasts based on API message
  const toastVoucherStatus = (message?: string) => {
    const m = (message || "").toLowerCase();

    if (m.includes("already been used")) {
      toast.error("Voucher already used", {
        description: "Please try a different code.",
      });
      return;
    }
    if (m.includes("expired")) {
      toast.error("Voucher expired", {
        description: "This code is no longer valid.",
      });
      return;
    }
    if (m.includes("inactive")) {
      toast.error("Voucher inactive", {
        description: "This voucher isn’t active.",
      });
      return;
    }
    if (m.includes("not found")) {
      toast.error("Voucher not found", {
        description: "Please check the code and try again.",
      });
      return;
    }
    toast.error("Voucher invalid", {
      description: message || "Please check the code.",
    });
  };

  // Load labels + check eligibility
  useEffect(() => {
    let mounted = true;

    // reset voucher state when context changes
    setAppliedVoucher(null);
    setDiscount(0);
    setVoucher("");
    abortRef.current?.abort();

    (async () => {
      if (!userId || !instituteId || !certificateId) {
        setRouteToast({
          title: "Missing info",
          description: "User, institute, or certificate is not set.",
          variant: "destructive",
        });
        router.replace("/dashboard");
        return;
      }

      try {
        const instRes = await fetch(`/api/institutes`, { cache: "no-store" });
        const instJson = await instRes.json();
        const instRow: Institute | undefined = instJson?.data?.find(
          (x: Institute) => String(x.id) === String(instituteId)
        );

        const certRes = await fetch(
          `/api/institute-certificates?instituteId=${encodeURIComponent(
            instituteId
          )}&certificateId=${encodeURIComponent(certificateId)}`,
          { cache: "no-store" }
        );
        const certJson = await certRes.json();
        const certRow: Cert | undefined = certJson?.data?.[0];

        if (!mounted) return;

        setInst(instRow || null);

        if (!certRow) {
          setRouteToast({
            title: "Not found",
            description: "That certificate isn’t enabled for this institute.",
            variant: "destructive",
          });
          router.replace("/dashboard");
          return;
        }
        setCert(certRow);

        setEligChecking(true);
        const eRes = await fetch(
          `/api/applications/eligibility?userId=${userId}&certificateId=${certificateId}`,
          { cache: "no-store" }
        );
        const eJson = await eRes.json();

        if (!eRes.ok || eJson?.ok === false) {
          setRouteToast({
            title: "Error",
            description: eJson?.error || "Eligibility check failed.",
            variant: "destructive",
          });
          router.replace("/dashboard");
          return;
        }
        if (!eJson.eligible) {
          setRouteToast({
            title: "Not eligible",
            description: eJson.reason || "You are not eligible to apply/renew.",
            variant: "destructive",
          });
          router.replace("/dashboard");
          return;
        }
      } catch (e: any) {
        setRouteToast({
          title: "Error",
          description: e?.message || "Failed to load data.",
          variant: "destructive",
        });
        router.replace("/dashboard");
        return;
      } finally {
        if (mounted) {
          setLoading(false);
          setEligChecking(false);
        }
      }
    })();

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, instituteId, certificateId, router]);

  // Voucher validate
  const onApplyVoucher = async () => {
    const raw = voucher;
    const code = normalizeCode(raw);
    if (!code || voucherLoading || creating || validatingRef.current) return;

    validatingRef.current = true;
    setVoucherLoading(true);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch(
        `/api/vouchers/validate?code=${encodeURIComponent(code)}&t=${Date.now()}`,
        { cache: "no-store", signal: ctrl.signal }
      );
      const json = await res.json();

      if (!res.ok || json?.ok === false) {
        toast.error("Voucher error", {
          description: json?.error || "Could not validate voucher.",
        });
        return;
      }

      if (!json.valid) {
        setAppliedVoucher(null);
        setDiscount(0);
        toastVoucherStatus(json?.message);
        return;
      }

      const off = Math.min(basePrice, Number(json.amountOff || 0));
      setAppliedVoucher(code);
      setDiscount(off);
      toast.success("Voucher applied", {
        description: `Discount: $${off.toFixed(2)}`,
      });
    } catch (e: any) {
      if (e?.name !== "AbortError") {
        toast.error("Voucher error", {
          description: e?.message || "Try again later.",
        });
      }
    } finally {
      validatingRef.current = false;
      setVoucherLoading(false);
    }
  };

  const onRemoveVoucher = () => {
    abortRef.current?.abort();
    setAppliedVoucher(null);
    setDiscount(0);
    setVoucher("");
    toast("Voucher removed");
  };

  const onCheckout = async () => {
    if (!userId || !instituteId || !certificateId) {
      toast.error("Missing info", {
        description: "User, institute, or certificate is not set.",
      });
      return;
    }
    if (creating) return;
    setCreating(true);

    if (total <= 0) {
      try {
        const res = await fetch("/api/applications/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            certificateId: Number(certificateId),
            instituteId: Number(instituteId),
            pricePaid: 0,
            voucherCode: appliedVoucher || null,
          }),
        });
        const json = await res.json();
        if (!res.ok || json?.ok === false) {
          setRouteToast({
            title: "Failed",
            description: json?.error || "Could not create application.",
            variant: "destructive",
          });
          router.replace("/dashboard/certificates");
          return;
        }

        router.push(
          `/dashboard/certificates/apply/success?mode=free&applicationId=${json.id}`
        );
      } catch (e: any) {
        toast.error("Error", { description: e?.message || "Try again later." });
        router.replace("/dashboard/certificates");
      } finally {
        setCreating(false);
      }
      return;
    }

    try {
      const res = await fetch("/api/paypal/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          instituteId: Number(instituteId),
          certificateId: Number(certificateId),
          amount: Number(total.toFixed(2)),
          currency: "USD",
          voucherCode: appliedVoucher || null,
          returnUrl: `${window.location.origin}/dashboard/certificates/apply/paypal-return`,
          cancelUrl: `${window.location.origin}/dashboard/certificates/apply/checkout?userId=${userId}&instituteId=${instituteId}&certificateId=${certificateId}`,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "Create order failed");
      }

      const approvalUrl: string | undefined = json?.approvalUrl;
      if (!approvalUrl) throw new Error("Missing approvalUrl");

      setRouteToast({
        title: "Redirecting to PayPal…",
        description: "Securely opening PayPal to complete your payment.",
      });

      window.location.href = approvalUrl;
    } catch (e: any) {
      toast.error("Payment error", { description: e.message });
      setCreating(false);
    }
  };

  if (loading || eligChecking) {
    return (
      <div className="min-h-screen pt-6 pb-12">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <Card className="shadow-sm">
              <CardContent className="p-8 flex items-center gap-3">
                <Loader2 className="h-5 w-5 animate-spin" />
                <div>Preparing checkout…</div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-6 pb-12">
      {/* Decorative hero band */}
      <div className="mx-auto mb-6 max-w-5xl rounded-3xl bg-gradient-to-r from-sky-600 via-blue-700 to-indigo-700 p-[2px] shadow-[0_10px_25px_rgba(0,0,0,0.15)]">
        <div className="rounded-3xl bg-background px-5 py-6 sm:px-8 relative overflow-hidden">
          <Sparkles className="absolute right-4 top-4 h-6 w-6 text-primary/60" />
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                Billing & Review
              </h1>
              <p className="text-sm text-muted-foreground">
                Confirm your details and complete payment.
              </p>
            </div>
            <Button asChild variant="secondary">
              <Link
                href={`/dashboard/certificates/apply/upload?userId=${userId}&instituteId=${instituteId}&certificateId=${certificateId}`}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6">
        <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Summary */}
          <Card className="lg:col-span-2 shadow-card border-primary/10">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-primary" />
                Order Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border p-4 bg-primary/5">
                  <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                    <UserIcon className="h-4 w-4" />
                    Applicant
                  </div>
                  <div className="text-base font-semibold">{displayName}</div>
                  <div className="text-xs text-muted-foreground">
                    {user?.email}
                  </div>
                </div>

                <div className="rounded-xl border p-4 bg-primary/5">
                  <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                    <Building2 className="h-4 w-4" />
                    ATP/ATeP
                  </div>
                  <div className="text-base font-semibold">
                    {inst?.name || "—"}
                  </div>
                  {!!inst?.company && (
                    <div className="text-xs text-muted-foreground">
                      {inst.company}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border p-4 sm:col-span-2">
                  <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                    <Award className="h-4 w-4" />
                    Certificate
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-based font-semibold">
                      {cert?.name || "—"}
                    </div>
                    {!!cert?.type && (
                      <Badge className="bg-indigo-600 text-white">
                        {cert.type}
                      </Badge>
                    )}
                  </div>

                  {!!cert?.eligibility && (
                    <div className="mt-3 rounded-md bg-muted/40 p-3 text-xs">
                      <div className="mb-1 font-semibold text-foreground/80">
                        Eligibility criteria
                      </div>
                      <div className="text-muted-foreground whitespace-pre-wrap">
                        {cert.eligibility}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Voucher */}
              <div className="rounded-2xl border p-4">
                <div className="mb-3 font-semibold">Voucher</div>
                {appliedVoucher ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="text-sm">
                      {appliedVoucher} <Percent className="ml-1 h-3.5 w-3.5" />
                    </Badge>
                    <span className="text-sm text-green-700">
                      Discount: ${discount.toFixed(2)}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={onRemoveVoucher}
                      disabled={creating}
                    >
                      <X className="mr-1 h-4 w-4" />
                      Remove
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      value={voucher}
                      onChange={(e) => setVoucher(e.target.value)}
                      placeholder="Enter voucher code"
                      className="h-9 w-64"
                      disabled={creating}
                    />
                    <Button
                      size="sm"
                      onClick={onApplyVoucher}
                      disabled={voucherLoading || !voucher.trim() || creating}
                    >
                      {voucherLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Applying…
                        </>
                      ) : (
                        <>
                          <Percent className="mr-1 h-4 w-4" />
                          Apply Voucher
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Totals / Pay */}
          <Card className="shadow-card border-emerald-300/30">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                Payment
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border p-4 bg-emerald-50/50 dark:bg-emerald-900/10">
                <div className="flex items-center justify-between py-1 text-sm">
                  <span>Certificate price</span>
                  <span>${basePrice.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between py-1 text-sm">
                  <span>Voucher</span>
                  <span
                    className={
                      discount > 0 ? "text-green-600" : "text-muted-foreground"
                    }
                  >
                    -${discount.toFixed(2)}
                  </span>
                </div>
                <div className="mt-2 border-t pt-2 text-base font-semibold flex items-center justify-between">
                  <span>Total</span>
                  <span>${total.toFixed(2)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Button
                  className="w-full"
                  onClick={onCheckout}
                  disabled={creating}
                >
                  {creating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {total <= 0 ? "Submitting…" : "Redirecting to PayPal…"}
                    </>
                  ) : total <= 0 ? (
                    <>
                      <Wallet className="mr-2 h-4 w-4" />
                      Complete (Total $0.00)
                    </>
                  ) : (
                    <>
                      <CreditCard className="mr-2 h-4 w-4" />
                      Pay with PayPal
                    </>
                  )}
                </Button>
                <Button variant="outline" className="w-full" asChild>
                  <Link href="/dashboard/certificates">Cancel</Link>
                </Button>
              </div>

              <p className="text-xs text-muted-foreground">
                Vouchers are only marked <strong>used</strong> after successful
                payment (via webhook).
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
