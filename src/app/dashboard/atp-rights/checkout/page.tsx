"use client";

import { useAuth } from "@/contexts/AuthContext";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import {
  ArrowLeft,
  Building2,
  CreditCard,
  Loader2,
  Percent,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";

type Inst = {
  id: number;
  name: string;
  company: string | null;
  country: string | null;
  status?: number;
};

type Status = {
  active: boolean;
  windowStart: string | null;
  windowEnd: string | null;
  daysLeft: number | null;
  firstActivationRequired: boolean; // true => $1500; false => renewal (0)
  priceUsd: number; // 1500 or 0 (server-decided)
};

export default function AtpRightsCheckout() {
  const sp = useSearchParams();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const userId = Number(user?.id || 0);

  // Resolve instituteId: QS takes priority, else API lookup by userId
  const instituteIdFromQS = useMemo(
    () => Number(sp.get("instituteId") || 0),
    [sp]
  );
  const certIdFromQS = Number(sp.get("certificateId") || 0);

  const [instituteId, setInstituteId] = useState<number>(0);
  const [inst, setInst] = useState<Inst | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [loading, setLoading] = useState(true);

  // voucher UI
  const [voucher, setVoucher] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<string | null>(null);
  const [discount, setDiscount] = useState<number>(0);
  const [voucherLoading, setVoucherLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const validatingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const basePrice = status?.priceUsd ?? 0;
  const total = Math.max(0, basePrice - discount);

  const normalizeCode = (raw: string) =>
    raw.trim().replace(/\s+/g, "").toUpperCase();

  // Step 1: wait for auth; then pick institute id (QS or API)
  useEffect(() => {
    if (authLoading) return;

    if (instituteIdFromQS > 0) {
      setInstituteId(instituteIdFromQS);
      return;
    }

    (async () => {
      if (!userId) {
        toast.error("Missing user");
        router.replace("/dashboard");
        return;
      }
      try {
        const res = await fetch(`/api/my-institute?userId=${userId}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok || json?.ok === false || !json?.data?.id) {
          toast.error("No institute found", {
            description:
              "Your account has no institute record. Please create one or pass instituteId in the URL.",
          });
          router.replace("/dashboard");
          return;
        }
        setInstituteId(Number(json.data.id));
      } catch (e: any) {
        toast.error("Failed to load your institute", {
          description: e?.message || "Try again later.",
        });
        router.replace("/dashboard");
      }
    })();
  }, [authLoading, userId, instituteIdFromQS, router]);

  // Step 2: load institute + rights status once we have instituteId
  useEffect(() => {
    if (authLoading) return;
    if (!userId || !instituteId) return;

    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const instRes = await fetch(`/api/my-institute?userId=${userId}`, {
          cache: "no-store",
        });
        const instJson = await instRes.json();
        const instRow: Inst | null =
          instRes.ok && instJson?.ok ? instJson.data : null;

        const stRes = await fetch(
          `/api/atp-rights/status?instituteId=${instituteId}`,
          { cache: "no-store" }
        );
        const stJson = await stRes.json();

        if (!mounted) return;

        setInst(instRow || null);

        if (!stRes.ok || stJson?.ok === false) {
          toast.error("Failed to load rights status", {
            description: stJson?.error || "",
          });
          router.replace("/dashboard/atp-rights");
          return;
        }
        setStatus(stJson.data);
      } catch (e: any) {
        if (!mounted) return;
        toast.error("Error", {
          description: e?.message || "Failed to load data.",
        });
        router.replace("/dashboard/atp-rights");
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [authLoading, userId, instituteId, router]);

  const onApplyVoucher = async () => {
    const code = normalizeCode(voucher);
    if (!code || voucherLoading || creating || validatingRef.current) return;

    validatingRef.current = true;
    setVoucherLoading(true);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      console.log("[checkout] voucher: validating", { code });
      const res = await fetch(
        `/api/vouchers/validate?code=${encodeURIComponent(code)}&t=${Date.now()}`,
        { cache: "no-store", signal: ctrl.signal }
      );
      const json = await res.json();
      console.log("[checkout] voucher: validate result", json);

      if (!res.ok || json?.ok === false) {
        toast.error("Voucher error", {
          description: json?.error || "Could not validate voucher.",
        });
        return;
      }
      if (!json.valid) {
        setAppliedVoucher(null);
        setDiscount(0);
        toast.error("Voucher", { description: json?.message || "Invalid." });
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
    if (!userId || !instituteId) {
      toast.error("Missing info", {
        description: "User or institute is not set.",
      });
      return;
    }
    if (creating) return;
    setCreating(true);

    // Free path (renewal or first activation after full voucher)
    if (total <= 0) {
      try {
        console.log("[checkout] free path: activating rights…", {
          userId,
          instituteId,
          voucherCode: appliedVoucher ?? null,
        });
        // 1) activate rights (and consume voucher if present)
        const res = await fetch("/api/atp-rights/activate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            instituteId,
            amount: 0,
            currency: "USD",
            voucherCode: appliedVoucher ?? null, // consume
          }),
        });
        const json = await res.json();
        console.log("[checkout] free path: activate result", json);
        if (!res.ok || json?.ok === false) {
          throw new Error(json?.error || "Activation failed");
        }

        const activationOrderId: string | null = json?.orderId || null;

        // 2) if a certificate was chosen in the URL, link it (disabled by default) + create free receipt
        let applicationOrderId: string | null = null;
        if (certIdFromQS > 0) {
          console.log("[checkout] free path: apply-link…", {
            userId,
            instituteId,
            certificateId: certIdFromQS,
          });
          const r2 = await fetch("/api/atp-rights/apply-link", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              userId,
              instituteId,
              certificateId: certIdFromQS,
            }),
          });
          const j2 = await r2.json().catch(() => ({}));
          console.log("[checkout] free path: apply-link result", j2);
          if (r2.ok && j2?.ok) {
            applicationOrderId = j2?.orderId || null; // always present with new code
          }
        }

        const qs = new URLSearchParams();
        qs.set("mode", "free");
        if (activationOrderId) qs.set("actOid", activationOrderId);
        if (applicationOrderId) qs.set("appOid", applicationOrderId);

        router.push(`/dashboard/atp-rights/success?${qs.toString()}`);
      } catch (e: any) {
        toast.error("Activation error", {
          description: e?.message || "Try again later.",
        });
        setCreating(false);
      }
      return;
    }

    // Paid path (first activation with partial/no voucher)
    try {
      console.log("[checkout] paid path: create-order…", {
        userId,
        instituteId,
        certificateId: certIdFromQS || 0,
        amount: Number(total.toFixed(2)),
        voucherCode: appliedVoucher ?? null,
      });
      const res = await fetch("/api/paypal/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          instituteId,
          certificateId: certIdFromQS || 0, // carry chosen certificate so capture can auto-link it
          amount: Number(total.toFixed(2)),
          currency: "USD",
          voucherCode: appliedVoucher || null,
          purpose: "ATP_RIGHTS",
          returnUrl: `${window.location.origin}/dashboard/atp-rights/paypal-return`,
          cancelUrl: `${window.location.origin}/dashboard/atp-rights/checkout?instituteId=${instituteId}`,
        }),
      });
      const json = await res.json();
      console.log("[checkout] paid path: create-order result", json);
      if (!res.ok || !json?.ok)
        throw new Error(json?.error || "Create order failed");

      const approvalUrl: string | undefined = json?.approvalUrl;
      if (!approvalUrl) throw new Error("Missing approvalUrl");

      toast("Redirecting to PayPal…");
      window.location.href = approvalUrl;
    } catch (e: any) {
      toast.error("Payment error", {
        description: e?.message || "Try again later.",
      });
      setCreating(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen pt-6 pb-12">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <Card className="shadow-sm">
              <CardContent className="p-8 flex items-center gap-3">
                <Loader2 className="h-5 w-5 animate-spin" />
                <div>Loading session…</div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (loading || !instituteId) {
    return (
      <div className="min-h-screen pt-6 pb-12">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <Card className="shadow-sm">
              <CardContent className="p-8 flex items-center gap-3">
                <Loader2 className="h-5 w-5 animate-spin" />
                <div>Preparing ATP checkout…</div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  const windowBadge = !status ? null : status.active ? (
    <Badge className="bg-emerald-600 text-white">Window Active</Badge>
  ) : (
    <Badge variant="secondary">Window Inactive</Badge>
  );

  return (
    <div className="min-h-screen pt-6 pb-12">
      {/* Hero band */}
      <div className="mx-auto mb-6 max-w-5xl rounded-3xl bg-gradient-to-r from-sky-600 via-blue-700 to-indigo-700 p-[2px] shadow-[0_10px_25px_rgba(0,0,0,0.15)]">
        <div className="rounded-3xl bg-background px-5 py-6 sm:px-8 relative overflow-hidden">
          <Sparkles className="absolute right-4 top-4 h-6 w-6 text-primary/60" />
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                ATP Rights — Billing
              </h1>
              <p className="text-sm text-muted-foreground">
                {status?.firstActivationRequired
                  ? "First-time activation requires payment."
                  : "Renewal is free."}
              </p>
            </div>
            <Button asChild variant="secondary">
              <Link
                href={`/dashboard/atp-rights/upload?instituteId=${instituteId}`}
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
                <Building2 className="h-5 w-5 text-primary" />
                Institute
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border p-4 bg-primary/5">
                <div className="text-base font-semibold">
                  {inst?.name || "—"}
                </div>
                {inst?.company && (
                  <div className="text-xs text-muted-foreground">
                    {inst.company}
                  </div>
                )}
                <div className="mt-2 flex items-center gap-2">
                  {windowBadge}
                  {!!status?.daysLeft && status.active && (
                    <span className="text-xs text-emerald-700">
                      {status.daysLeft} days left
                    </span>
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
                      disabled={creating || basePrice <= 0}
                    />
                    <Button
                      size="sm"
                      onClick={onApplyVoucher}
                      disabled={
                        voucherLoading ||
                        !voucher.trim() ||
                        creating ||
                        basePrice <= 0
                      }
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
                {basePrice <= 0 && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Renewal is free; vouchers aren’t needed.
                  </p>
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
                  <span>Activation price</span>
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
                      {total <= 0 ? "Activating…" : "Redirecting to PayPal…"}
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
                  <Link href="/dashboard/atp-rights">Cancel</Link>
                </Button>
              </div>

              <p className="text-xs text-muted-foreground">
                Your rights window extends 1 year from activation. After expiry,
                issuing is still allowed temporarily; we’ll notify via email to
                renew.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
