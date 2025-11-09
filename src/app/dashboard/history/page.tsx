// app/dashboard/history/page.tsx
"use client";

import { NumberedPagination } from "@/components/pagination/numbered";
import { TableCardToggle } from "@/components/table-card-toggle";
import { Badge } from "@/components/ui/badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/contexts/AuthContext";
import { useViewParam } from "@/lib/useViewParam";
import { History, Receipt as ReceiptIcon, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type ApiRow = {
  /** NEW: differentiate identical orderIds coming from different sources */
  kind: "payment" | "receipt";
  orderId: string;
  createdAt: string;
  status: string;
  currency: string;
  amount: number;
  applicationId?: number | null;
  voucherCode?: string | null;
  captureId?: string | null; // may be absent for receipts or if API doesn’t send it
  certificate?: { id: number; name: string; type: string | null } | null;
  institute?: { id: number; name: string; company: string | null } | null;
  payer?: { id: number; name: string; email: string } | null; // admin only
};

type Meta = {
  page: number;
  size: number;
  total: number;
  pageCount: number;
  pageSizes: number[];
};

const STATUS_OPTS = [
  { key: "all", label: "All" },
  { key: "captured", label: "Captured" },
  { key: "approved", label: "Approved" },
  { key: "created", label: "Created" },
  { key: "failed", label: "Failed" },
  // NEW: receipts from free flows
  { key: "recorded", label: "Recorded (Receipts)" },
] as const;

const PAGE_SIZES = [10, 20, 50] as const;

/* -------------------------- Helpers -------------------------- */
function money(n: number, c = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: c,
  }).format(n);
}
function shortDate(iso?: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime())
    ? iso
    : d.toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
}
function statusBadgeClasses(s: string) {
  const k = s.toLowerCase();
  if (k === "captured")
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (k === "approved") return "bg-sky-50 text-sky-700 border-sky-200";
  if (k === "created") return "bg-indigo-50 text-indigo-700 border-indigo-200";
  if (k === "failed") return "bg-rose-50 text-rose-700 border-rose-200";
  if (k === "recorded") return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-amber-50 text-amber-700 border-amber-200";
}
function certTypePill(typeRaw?: string | null) {
  const t = (typeRaw || "").trim().toLowerCase();
  if (!t) return { label: "Others", cls: "bg-blue-600 text-white" };
  if (t.includes("trainer"))
    return { label: "Trainer", cls: "bg-red-600 text-white" };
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
  return { label: "Others", cls: "bg-blue-600 text-white" };
}

export default function MyHistoryPage() {
  const { user } = useAuth();
  const userId = user?.id ? Number(user.id) : 0;
  const isAdmin = (user?.role || "").toLowerCase() === "admin";

  const sp = useSearchParams();
  const router = useRouter();

  const page = Number(sp.get("page") || 1);
  const size = Number(sp.get("size") || 10);
  const status = (sp.get("status") || "all").toLowerCase();
  const qParam = sp.get("q") || "";

  const [rows, setRows] = useState<ApiRow[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [q, setQ] = useState(qParam);
  const [loading, setLoading] = useState(true);

  const [view, setView] = useViewParam("table");

  useEffect(() => setQ(qParam), [qParam]);

  const setParam = (k: string, v: string) => {
    const p = new URLSearchParams(sp.toString());
    if (!v || (k === "status" && v === "all")) p.delete(k);
    else p.set(k, v);
    if (k !== "page") p.set("page", "1");
    router.replace(`?${p.toString()}`);
  };

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      const p = new URLSearchParams(sp.toString());
      if (q.trim()) p.set("q", q.trim());
      else p.delete("q");
      p.set("page", "1");
      router.replace(`?${p.toString()}`);
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const buildUrl = useMemo(() => {
    const p = new URLSearchParams();
    // Non-admins: server already enforces cookie identity, but this narrows UI requests
    if (!isAdmin && userId) p.set("userId", String(userId));
    if (status && status !== "all") p.set("status", status);
    if (qParam) p.set("q", qParam);
    p.set("page", String(page));
    p.set("size", String(size));
    return `/api/my-history?${p.toString()}`;
  }, [isAdmin, userId, status, qParam, page, size]);

  const fetchData = async () => {
    if (!isAdmin && !userId) return;
    setLoading(true);
    try {
      const res = await fetch(buildUrl, { cache: "no-store" });
      const json = await res.json();
      // Expect the API to include `kind`. If not, default to "payment" to avoid crash.
      const data = (json?.data || []).map((r: any) => ({
        kind: r.kind === "receipt" ? "receipt" : "payment",
        ...r,
      })) as ApiRow[];
      setRows(data);
      setMeta(json?.meta || null);
    } catch {
      setRows([]);
      setMeta(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildUrl]);

  return (
    <div className="min-h-screen pt-6 pb-12">
      {/* Header */}
      <div className="mx-auto mb-6 max-w-6xl rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-700 to-sky-700 p-[1px] shadow">
        <div className="rounded-2xl bg-background px-5 py-6 sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-primary/10 p-2">
                <History className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
                  Purchase & Application History
                </h1>
                <p className="text-sm text-muted-foreground">
                  {isAdmin
                    ? "All payments and free receipts. Use search and filters to narrow down."
                    : "Your payments, vouchers, and free-application receipts."}
                </p>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-2">
              <TableCardToggle value={view} onChange={setView} compact />
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6">
        <div className="mx-auto w-full max-w-6xl">
          {/* Controls */}
          <Card className="shadow-sm mb-4">
            <CardContent className="p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={
                    isAdmin
                      ? "Search order, user, certificate, institute, voucher…"
                      : "Search order, certificate, institute, voucher…"
                  }
                  className="pl-9 h-9 text-sm"
                />
              </div>

              <div className="md:col-span-3">
                <Select
                  value={status || "all"}
                  onValueChange={(v) => setParam("status", v)}
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-md shadow-md p-0 overflow-hidden border">
                    <div className="divide-y divide-gray-100">
                      {STATUS_OPTS.map((t) => (
                        <SelectItem
                          key={t.key}
                          value={t.key}
                          className="px-3 py-2 text-sm pl-8 pr-2"
                        >
                          {t.label}
                        </SelectItem>
                      ))}
                    </div>
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-3">
                <Select
                  value={String(size)}
                  onValueChange={(v) => setParam("size", v)}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Page size" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border rounded-md">
                    {PAGE_SIZES.map((s) => (
                      <SelectItem key={s} value={String(s)}>
                        {s} / page
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Mobile view toggle */}
              <div className="md:col-span-12 sm:hidden">
                <TableCardToggle
                  value={view}
                  onChange={setView}
                  className="flex w-full justify-between"
                  compact
                />
              </div>
            </CardContent>
          </Card>

          {/* Loading skeleton */}
          {loading && (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="animate-pulse rounded-xl border bg-white/80 p-4"
                >
                  <div className="h-4 w-1/3 rounded bg-muted mb-2" />
                  <div className="h-4 w-2/3 rounded bg-muted" />
                </div>
              ))}
            </div>
          )}

          {/* Empty */}
          {!loading && rows.length === 0 && (
            <Card className="border">
              <CardContent className="p-10 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                  <History className="h-6 w-6 text-primary" />
                </div>
                <div className="text-lg font-semibold">No history found</div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isAdmin
                    ? "No payments or receipts match your filters."
                    : "Purchases and applications will appear here after checkout."}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Table View */}
          {!loading && rows.length > 0 && view === "table" && (
            <Card className="overflow-hidden border shadow-sm">
              <CardHeader className="p-4 sm:p-6">
                <CardTitle className="text-base sm:text-lg">Receipts</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="relative overflow-auto">
                  <Table className="min-w-[980px]">
                    <TableHeader className="sticky top-0 z-10 bg-muted/40 backdrop-blur">
                      <TableRow>
                        {isAdmin && (
                          <TableHead className="w-[220px]">User</TableHead>
                        )}
                        <TableHead className="w-[220px]">Order ID</TableHead>
                        <TableHead className="w-[180px]">Date</TableHead>
                        <TableHead>Certificate</TableHead>
                        <TableHead className="hidden md:table-cell">
                          Institute
                        </TableHead>
                        <TableHead className="w-[140px]">Status</TableHead>
                        <TableHead className="w-[140px] text-right">
                          Amount
                        </TableHead>
                        <TableHead className="w-[120px]" />
                      </TableRow>
                    </TableHeader>

                    <TableBody>
                      {rows.map((r, idx) => {
                        const certName = r.certificate?.name ?? "Certificate";
                        const certTypeRaw = r.certificate?.type ?? null;
                        const { label: certTypeLabel, cls: certTypeCls } =
                          certTypePill(certTypeRaw);
                        const instName = r.institute?.name ?? "";
                        const company = r.institute?.company ?? null;

                        return (
                          // KEY FIX: include kind to avoid collisions on identical orderIds
                          <TableRow
                            key={`${r.kind}:${r.orderId}`}
                            className={
                              idx % 2 === 0 ? "bg-background" : "bg-muted/10"
                            }
                          >
                            {isAdmin && (
                              <TableCell className="align-middle">
                                {r.payer?.name || r.payer?.email ? (
                                  <div className="text-sm leading-tight">
                                    <div className="font-medium">
                                      {r.payer?.name || "—"}
                                    </div>
                                    <div className="text-xs text-muted-foreground">
                                      {r.payer?.email || "—"}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-muted-foreground">
                                    —
                                  </span>
                                )}
                              </TableCell>
                            )}

                            <TableCell className="font-mono text-xs sm:text-sm">
                              {r.orderId}
                              <div className="mt-1 text-[11px] text-muted-foreground sm:hidden">
                                {shortDate(r.createdAt)}
                              </div>
                            </TableCell>

                            <TableCell className="text-xs sm:text-sm">
                              {shortDate(r.createdAt)}
                              <div className="mt-1 text-[11px] text-muted-foreground">
                                {r.voucherCode ? (
                                  <>
                                    Voucher{" "}
                                    <span className="font-mono">
                                      {r.voucherCode}
                                    </span>
                                  </>
                                ) : r.captureId ? (
                                  <>
                                    Capture{" "}
                                    <span className="font-mono">
                                      {r.captureId}
                                    </span>
                                  </>
                                ) : (
                                  <span className="opacity-60">—</span>
                                )}
                              </div>
                            </TableCell>

                            <TableCell className="align-middle">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-sm">
                                  {certName}
                                </span>
                                <span
                                  className={`inline-flex h-5 items-center rounded-md px-2 text-[11px] font-semibold ${certTypeCls}`}
                                  title={`Type: ${certTypeLabel}`}
                                >
                                  {certTypeLabel}
                                </span>
                              </div>
                            </TableCell>

                            <TableCell className="hidden md:table-cell align-middle">
                              {instName || company ? (
                                <div className="text-sm">
                                  {instName}
                                  {company ? (
                                    <span className="text-muted-foreground">
                                      {" "}
                                      • {company}
                                    </span>
                                  ) : null}
                                </div>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>

                            <TableCell className="align-middle">
                              <Badge
                                variant="outline"
                                className={statusBadgeClasses(r.status)}
                              >
                                {r.status.toUpperCase()}
                              </Badge>
                            </TableCell>

                            <TableCell className="text-right align-middle font-semibold">
                              {money(r.amount, r.currency || "USD")}
                            </TableCell>

                            <TableCell className="text-right align-middle">
                              <Button
                                asChild
                                size="sm"
                                variant="outline"
                                title="Download receipt (PDF)"
                                className="gap-1"
                              >
                                <a
                                  href={`/api/payments/invoice?orderId=${encodeURIComponent(r.orderId)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <ReceiptIcon className="w-4 h-4" />
                                  Receipt
                                </a>
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Cards View */}
          {!loading && rows.length > 0 && view === "cards" && (
            <div className="space-y-3">
              {rows.map((r) => {
                const certName = r.certificate?.name ?? "Certificate";
                const certTypeRaw = r.certificate?.type ?? null;
                const { label: certTypeLabel, cls: certTypeCls } =
                  certTypePill(certTypeRaw);
                const instName = r.institute?.name ?? "";
                const company = r.institute?.company ?? null;

                const initials =
                  (r.payer?.name || "")
                    .split(" ")
                    .map((s) => s[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase() || (r.payer?.email?.[0] || "").toUpperCase();

                return (
                  // KEY FIX: include kind here too
                  <div
                    key={`${r.kind}:${r.orderId}`}
                    className={[
                      "group relative overflow-hidden rounded-2xl border bg-white/95 dark:bg-slate-950/95 shadow-sm",
                      "ring-1 ring-transparent transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:ring-primary/20",
                    ].join(" ")}
                  >
                    <div className="flex items-start justify-between gap-3 border-b bg-gradient-to-br from-transparent to-slate-50/60 dark:to-slate-900/20 px-5 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          Order
                        </span>
                        <span className="font-semibold font-mono text-sm">
                          {r.orderId}
                        </span>
                        <Badge
                          variant="outline"
                          className={statusBadgeClasses(r.status)}
                        >
                          {r.status.toUpperCase()}
                        </Badge>
                        {r.voucherCode && (
                          <span className="rounded-md border bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                            Voucher:{" "}
                            <span className="font-mono">{r.voucherCode}</span>
                          </span>
                        )}
                        {!r.voucherCode && r.captureId && (
                          <span className="rounded-md border bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                            Capture:{" "}
                            <span className="font-mono">{r.captureId}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        {isAdmin && (
                          <div className="hidden sm:flex items-center gap-2 rounded-full border bg-white/70 px-2.5 py-1 text-xs shadow-sm">
                            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold">
                              {initials || "U"}
                            </div>
                            <div className="leading-tight">
                              <div className="font-medium">
                                {r.payer?.name || "—"}
                              </div>
                              <div className="text-[10px] text-muted-foreground">
                                {r.payer?.email || "—"}
                              </div>
                            </div>
                          </div>
                        )}
                        <div className="rounded-full border bg-white/80 px-3 py-1 text-sm font-semibold shadow-sm">
                          {money(r.amount, r.currency || "USD")}
                        </div>
                      </div>
                    </div>

                    <div className="px-5 py-4">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="rounded-lg bg-primary/10 p-2">
                              <History className="h-4 w-4 text-primary" />
                            </div>
                            <h3 className="truncate text-base font-semibold tracking-tight">
                              {certName}
                            </h3>
                            <span
                              className={`inline-flex h-5 items-center rounded-md px-2 text-[11px] font-semibold ${certTypeCls}`}
                            >
                              {certTypeLabel}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                            <span>{shortDate(r.createdAt)}</span>
                            {(instName || company) && (
                              <>
                                <span className="opacity-50">•</span>
                                <span>
                                  {instName}
                                  {company ? (
                                    <span className="opacity-70">
                                      {" "}
                                      • {company}
                                    </span>
                                  ) : null}
                                </span>
                              </>
                            )}
                          </div>

                          {isAdmin && (
                            <div className="mt-1 text-xs sm:hidden">
                              <span className="text-muted-foreground">
                                User:{" "}
                              </span>
                              <span className="font-medium">
                                {r.payer?.name || "—"}
                              </span>
                              {r.payer?.email ? (
                                <span className="text-muted-foreground">
                                  {" "}
                                  ({r.payer.email})
                                </span>
                              ) : null}
                            </div>
                          )}
                        </div>

                        <div className="shrink-0 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              asChild
                              size="sm"
                              variant="outline"
                              title="Download receipt (PDF)"
                              className="gap-1"
                            >
                              <a
                                href={`/api/payments/invoice?orderId=${encodeURIComponent(r.orderId)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <ReceiptIcon className="w-4 h-4" />
                                Receipt
                              </a>
                            </Button>
                          </div>
                          <div className="mt-2 text-[11px] text-muted-foreground text-right">
                            &nbsp;
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent dark:via-slate-800" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {meta && (
            <NumberedPagination
              page={meta.page}
              pageCount={meta.pageCount}
              total={meta.total}
              disabled={loading}
              onGo={(p) => setParam("page", String(p))}
            />
          )}
        </div>
      </div>
    </div>
  );
}
