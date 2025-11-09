"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Award,
  Building2,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

/* ------------------------------------------------------------------ */
const PAGE_SIZES = [6, 8, 12, 16] as const;
type PageSize = (typeof PAGE_SIZES)[number];

// ✅ Your catalog endpoint
const CATALOG_API = "/api/atp-rights/catalog";
/* ------------------------------------------------------------------ */

type Institute = {
  id: number;
  name: string;
  company: string | null;
  country: string | null;
  status: number;
};

type CertRow = {
  id: number;
  name: string;
  type: string | null;
  price?: string | null;
  status?: number;
};

type CertMeta = {
  page: number;
  size: number;
  total: number;
  pageCount: number;
  pageSizes: number[];
};

function toPage(n: string | number | null | undefined, def = 1) {
  const v = Number(n ?? def);
  return Number.isFinite(v) && v > 0 ? v : def;
}
function toPageSize(n: string | number | null | undefined, def: PageSize = 8) {
  const v = Number(n ?? def);
  return (PAGE_SIZES as readonly number[]).includes(v) ? (v as PageSize) : def;
}
function typePill(typeRaw?: string | null) {
  const t = (typeRaw || "").trim().toLowerCase();
  if (t.includes("gold"))
    return {
      label: "Gold",
      cls: "bg-yellow-100 text-yellow-800 border border-yellow-300",
    };
  if (t.includes("silver"))
    return {
      label: "Silver",
      cls: "bg-gray-100 text-gray-800 border border-gray-300",
    };
  if (t.includes("trainer"))
    return { label: "Trainer", cls: "bg-rose-600 text-white" };
  if (t.includes("platinum"))
    return {
      label: "Platinum",
      cls: "bg-slate-200 text-slate-900 border border-slate-300",
    };
  return { label: "Others", cls: "bg-indigo-600 text-white" };
}

export default function AtpApplyPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const { user } = useAuth();
  const userId = user?.id;

  // If you pass certificateId in URL, it will preselect
  const preselectCertificateId = sp.get("certificateId") || "";

  const [institute, setInstitute] = useState<Institute | null>(null);
  const [resolvingInst, setResolvingInst] = useState(false);

  const [certs, setCerts] = useState<CertRow[]>([]);
  const [meta, setMeta] = useState<CertMeta | null>(null);
  const [loading, setLoading] = useState(false);

  const [q, setQ] = useState(sp.get("q") || "");
  const page = toPage(sp.get("page"), 1);
  const size = toPageSize(sp.get("size"), 8);

  const [selectedCertId, setSelectedCertId] = useState<string>(
    preselectCertificateId || ""
  );

  // NEW: Track already-linked certificate IDs for this institute to prevent re-apply
  const [linkedCertIds, setLinkedCertIds] = useState<Set<number>>(new Set());
  const [loadingLinked, setLoadingLinked] = useState(false);

  // Resolve locked institute for this user
  useEffect(() => {
    if (!userId) return;
    let mounted = true;
    setResolvingInst(true);
    (async () => {
      try {
        const res = await fetch(`/api/my-institute?userId=${userId}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!mounted) return;
        if (res.ok && json?.ok && json?.data?.id) {
          setInstitute(json.data);
        } else {
          setInstitute(null);
        }
      } finally {
        if (mounted) setResolvingInst(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [userId]);

  // NEW: Load currently linked cert IDs for this institute
  useEffect(() => {
    if (!institute?.id) return;
    let mounted = true;
    setLoadingLinked(true);
    (async () => {
      try {
        // Pull enough rows to cover typical cases; adjust if you expect more.
        const res = await fetch(
          `/api/atp-rights/list?instituteId=${institute.id}&status=all&size=50`,
          { cache: "no-store" }
        );
        const json = await res.json();
        if (!mounted) return;
        if (res.ok && json?.ok) {
          const ids = new Set<number>(
            (json.data || []).map((r: any) => Number(r.certificateId))
          );
          setLinkedCertIds(ids);
        } else {
          setLinkedCertIds(new Set());
        }
      } finally {
        if (mounted) setLoadingLinked(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [institute?.id]);

  // Build catalog URL (always read fresh params)
  const buildCatalogUrl = () => {
    const p = new URLSearchParams();
    p.set("page", String(page));
    p.set("size", String(size));
    p.set("status", "1"); // enabled only
    const qs = (sp.get("q") || "").trim();
    if (qs) p.set("q", qs);
    return `${CATALOG_API}?${p.toString()}`;
  };

  const fetchCerts = async () => {
    setLoading(true);
    try {
      const url = buildCatalogUrl();
      const res = await fetch(url, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || json?.ok === false) {
        setCerts([]);
        setMeta(null);
      } else {
        const cleaned: CertRow[] = (json?.data || []).map((r: any) => ({
          id: Number(r.id),
          name: String(r.name ?? ""),
          type: (r.type ?? r.domain ?? null) as string | null,
          price:
            r.price == null
              ? null
              : typeof r.price === "string"
                ? r.price
                : String(r.price),
          status: r.status ?? undefined,
        }));
        setCerts(cleaned);
        setMeta(
          json?.meta ?? {
            page,
            size,
            total: cleaned.length,
            pageCount: 1,
            pageSizes: Array.from(PAGE_SIZES),
          }
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // initial & on URL change
  useEffect(() => {
    fetchCerts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp]); // OK: fetches when ?page / ?size / ?q change

  // FIXED: debounce search → ONLY run when q changes (not when sp changes),
  // and only reset page when q actually changed, to stop jumping back to page 1.
  const prevQRef = useRef(q);
  useEffect(() => {
    const t = setTimeout(() => {
      const prevQ = (prevQRef.current || "").trim();
      const nextQ = (q || "").trim();
      if (prevQ === nextQ) return; // nothing changed — do nothing
      prevQRef.current = nextQ;

      const u = new URLSearchParams(Array.from(sp.entries()));
      if (nextQ) u.set("q", nextQ);
      else u.delete("q");
      // reset page only when q actually changed
      u.set("page", "1");
      router.replace(`?${u.toString()}`);
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]); // IMPORTANT: do NOT depend on `sp` here

  const instituteLockedDisplay = useMemo(() => {
    if (resolvingInst) return "…";
    if (!institute) return "—";
    const parts = [institute.name];
    if (institute.company) parts.push(institute.company);
    if (institute.country) parts.push(institute.country);
    return parts.join(" • ");
  }, [institute, resolvingInst]);

  const setParam = (k: string, v: string) => {
    const u = new URLSearchParams(Array.from(sp.entries()));
    if (!v) u.delete(k);
    else u.set(k, v);
    if (k === "size") u.set("page", "1");
    router.replace(`?${u.toString()}`);
  };

  const goPage = (p: number) => {
    const u = new URLSearchParams(Array.from(sp.entries()));
    u.set("page", String(p));
    router.replace(`?${u.toString()}`);
  };

  // Continue flow
  const onContinue = async () => {
    if (!institute?.id || !selectedCertId || !userId) return;

    const selId = Number(selectedCertId);
    if (linkedCertIds.has(selId)) {
      toast.error("Already applied", {
        description:
          "This certificate is already linked to your institute. Pick a different one.",
      });
      return;
    }

    try {
      const stRes = await fetch(
        `/api/atp-rights/status?instituteId=${institute.id}`,
        { cache: "no-store" }
      );
      const stJson = await stRes.json();
      if (!stRes.ok || stJson?.ok === false) {
        toast.error("Failed to check rights status");
        return;
      }
      const firstActivationRequired = !!stJson?.data?.firstActivationRequired;

      if (firstActivationRequired) {
        const params = new URLSearchParams({
          instituteId: String(institute.id),
          certificateId: selectedCertId,
          userId: String(userId),
        });
        router.push(`/dashboard/atp-rights/upload?${params.toString()}`);
        return;
      }

      const res = await fetch("/api/atp-rights/apply-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          instituteId: institute.id,
          certificateId: selId,
        }),
      });
      const json = await res.json();

      if (!res.ok || !json?.ok) {
        toast.error("Failed to link certificate", {
          description: json?.error || "Try again later.",
        });
        return;
      }

      // NEW: redirect to success with the FREE-APP orderId so a receipt is generated + downloadable
      const orderId: string | undefined = json?.orderId;
      if (orderId) {
        router.replace(
          `/dashboard/atp-rights/success?mode=free-app&orderId=${encodeURIComponent(orderId)}`
        );
      } else {
        // Fallback: still navigate back, but warn if orderId missing
        console.warn(
          "[apply] no orderId returned from /apply-link; receipt may be missing"
        );
        router.replace("/dashboard/atp-rights");
      }

      // Update local set to reflect the just-linked cert
      setLinkedCertIds((s) => new Set([...s, selId]));

      toast.success("Certificate linked", {
        description: "Applied; pending admin enablement.",
      });
      router.replace("/dashboard/atp-rights");
    } catch (e: any) {
      toast.error("Error", { description: e?.message || "Try again later." });
    }
  };

  return (
    <div className="min-h-screen pt-6 pb-12">
      {/* Header band */}
      <div className="mx-auto mb-6 max-w-6xl rounded-2xl bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-700 p-[1px]">
        <div className="rounded-2xl bg-background px-5 py-6 sm:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                Apply for Issuance Rights
              </h1>
              <p className="text-sm text-muted-foreground">
                Your institute is locked. Choose a certificate to proceed.
              </p>
            </div>
            <Button asChild variant="ghost">
              <Link href="/dashboard/atp-rights">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Issuance Rights
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6">
        <div className="mx-auto w-full max-w-6xl grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Locked Institute */}
          <Card className="lg:col-span-1 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                Your Institute (locked)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="rounded-md border bg-muted/40 p-3">
                {instituteLockedDisplay}
              </div>
              <div className="text-xs text-muted-foreground">
                Applications will be submitted under this institute.
              </div>
            </CardContent>
          </Card>

          {/* Certificates */}
          <Card className="lg:col-span-2 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-primary" />
                  Choose Certificate
                </CardTitle>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    Per page
                  </span>
                  <Select
                    value={String(size)}
                    onValueChange={(v) => setParam("size", v)}
                  >
                    <SelectTrigger className="h-8 w-[90px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-background border shadow-md">
                      {PAGE_SIZES.map((s) => (
                        <SelectItem key={s} value={String(s)}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="relative mt-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search certificates by name or type…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="h-9 pl-9"
                />
              </div>
            </CardHeader>

            <CardContent>
              {(loading || loadingLinked) && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="animate-pulse rounded-xl border p-4"
                    >
                      <div className="mb-2 h-5 w-40 rounded bg-muted" />
                      <div className="h-4 w-2/3 rounded bg-muted" />
                    </div>
                  ))}
                </div>
              )}

              {!loading && !loadingLinked && (certs?.length ?? 0) === 0 && (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
                  No certificates found.
                </div>
              )}

              {!loading && !loadingLinked && certs.length > 0 && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {certs.map((c) => {
                      const pill = typePill(c.type);
                      const selected = selectedCertId === String(c.id);
                      const alreadyLinked = linkedCertIds.has(Number(c.id));
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            !alreadyLinked && setSelectedCertId(String(c.id))
                          }
                          disabled={alreadyLinked}
                          className={cn(
                            "text-left rounded-2xl border bg-white/100 dark:bg-slate-950/100 p-4 shadow-sm transition-all hover:shadow-lg focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none",
                            alreadyLinked
                              ? "opacity-60 cursor-not-allowed"
                              : selected
                                ? "ring-2 ring-primary"
                                : "ring-1 ring-transparent"
                          )}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={cn(
                                "mt-0.5 h-4 w-4 rounded-full border",
                                selected && !alreadyLinked
                                  ? "bg-primary border-primary"
                                  : "bg-background"
                              )}
                              aria-hidden
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="font-semibold">{c.name}</h4>
                                <span
                                  className={cn(
                                    "inline-flex h-5 items-center rounded-md px-2 text-xs font-semibold",
                                    pill.cls
                                  )}
                                >
                                  {pill.label}
                                </span>
                                {alreadyLinked && (
                                  <span className="inline-flex h-5 items-center rounded-md px-2 text-xs font-semibold bg-emerald-600 text-white">
                                    Already applied
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-xs text-muted-foreground">
                                {c.price ? (
                                  <>Catalog Price: ${c.price}</>
                                ) : (
                                  <>—</>
                                )}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {meta && meta.pageCount > 1 && (
                    <div className="mt-4 flex flex-col items-center gap-2">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => goPage(Math.max(1, page - 1))}
                          disabled={page <= 1 || loading}
                          className="h-8"
                        >
                          <ChevronLeft className="mr-1 h-4 w-4" />
                          Prev
                        </Button>

                        {Array.from({ length: meta.pageCount })
                          .map((_, i) => i + 1)
                          .filter(
                            (p) =>
                              p === 1 ||
                              p === meta.pageCount ||
                              Math.abs(p - page) <= 2
                          )
                          .map((p, idx, arr) => {
                            const prev = arr[idx - 1];
                            if (prev && p - prev > 1) {
                              return (
                                <span
                                  key={`ellipsis-${p}`}
                                  className="px-2 text-muted-foreground"
                                >
                                  …
                                </span>
                              );
                            }
                            return (
                              <Button
                                key={p}
                                size="sm"
                                variant={p === page ? "default" : "outline"}
                                onClick={() => goPage(p)}
                                disabled={loading}
                                className="h-8"
                              >
                                {p}
                              </Button>
                            );
                          })}

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            goPage(Math.min(meta.pageCount, page + 1))
                          }
                          disabled={page >= meta.pageCount || loading}
                          className="h-8"
                        >
                          Next
                          <ChevronRight className="ml-1 h-4 w-4" />
                        </Button>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {meta.total}{" "}
                        {meta.total === 1 ? "certificate" : "certificates"} •
                        Page {meta.page} of {meta.pageCount}
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="mt-6 flex items-center justify-end gap-2">
                <Button variant="outline" asChild>
                  <Link href="/dashboard/atp-rights">Cancel</Link>
                </Button>
                <Button
                  onClick={onContinue}
                  disabled={
                    !institute?.id ||
                    !selectedCertId ||
                    linkedCertIds.has(Number(selectedCertId))
                  }
                >
                  Continue
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
