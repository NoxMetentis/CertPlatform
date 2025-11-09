"use client";

import { useAuth } from "@/contexts/AuthContext";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  Award,
  Building2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Download,
  Mail,
  Search,
  ShieldCheck,
  User2,
} from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/** ---- Types from API ---- */
type Row = {
  applyId: number;
  certificateId: number;
  name: string;
  type: string | null;

  instituteId: number | null;
  institute: string | null;

  applyDate: string | null;
  issueDate: string | null;
  expiryDate: string | null;

  serial: string | null;
  fileUrl: string | null;
  status: string;

  applicant: {
    id: number;
    name: string | null;
    company: string | null;
    email: string | null;
  };

  price?: string | null;
  eligibility?: string | null;
  voucherCode?: string | null;

  leftDays?: number | null;
  isExpired?: boolean;
  isActive?: boolean;
};

type Meta = {
  page: number;
  size: number;
  total: number;
  pageCount: number;
  q: string;
  status: string; // all | active | expired
  pageSizes: number[];
};

const PAGE_SIZES = [5, 10, 20, 50] as const;

/** ---- utils ---- */
function parseYMD(d?: string | null) {
  if (!d) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.trim());
  if (!m) return null;
  const [, y, mo, da] = m;
  const date = new Date(Number(y), Number(mo) - 1, Number(da));
  return isNaN(date.getTime()) ? null : date;
}
function formatYMD(d?: string | null) {
  if (!d) return "—";
  const dt = parseYMD(d);
  if (!dt) return d;
  return dt.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}
function normalizedType(raw?: string | null) {
  const t = (raw || "").trim().toLowerCase();
  if (!t) return "Others";
  if (t.includes("gold")) return "Gold";
  if (t.includes("silver")) return "Silver";
  if (t.includes("trainer")) return "Trainer";
  return "Others";
}
function typeTone(label: string) {
  const t = label.toLowerCase();
  if (t === "gold")
    return "bg-yellow-50 text-yellow-900 border border-yellow-300";
  if (t === "silver") return "bg-zinc-50 text-zinc-900 border border-zinc-300";
  if (t === "trainer") return "bg-rose-600 text-white border border-rose-700";
  return "bg-indigo-600 text-white border border-indigo-700";
}

/** Normalize status for logic (also map legacy HOLD to Pending Documents for display) */
function displayStatus(raw?: string | null) {
  if (!raw) return "—";
  const s = raw.trim();
  if (s.toUpperCase() === "HOLD") return "Pending Documents";
  return s;
}
function statusFlags(status: string) {
  const s = status.toLowerCase();
  return {
    isIssued: s === "issued",
    isRenewed: s === "renewed",
    isPendingDocs: s === "pending documents" || s === "hold",
    isCompleted: s === "completed",
    isApplied: s === "applied",
    isRejected: s === "rejected",
    isExpired: s === "expired",
    isExpiringSoon: s === "expiring within a month",
  };
}

export default function AppliedCertificatesPage() {
  const { user } = useAuth();
  const role = user?.role?.toLowerCase?.() || "user";
  const isAdmin = role === "admin";
  const isATP =
    role === "atp" ||
    role === "atp-atep" ||
    String(user?.user_type ?? "") === "2";

  const router = useRouter();
  const sp = useSearchParams();

  const page = Number(sp.get("page") || 1);
  const size = Number(sp.get("size") || 10);
  const qFromUrl = sp.get("q") || "";
  const statusFromUrl = (sp.get("status") || "all").toLowerCase();

  // Smooth search input (decoupled from URL to avoid caret jumps)
  const [qDraft, setQDraft] = useState(qFromUrl);
  useEffect(() => {
    setQDraft(qFromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qFromUrl]);

  // Data state
  const [list, setList] = useState<Row[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [firstLoad, setFirstLoad] = useState(true);
  const [isRefetching, setIsRefetching] = useState(false);

  // Institute scoping for ATP
  const [instId, setInstId] = useState<number | null>(null);
  const [instLoading, setInstLoading] = useState<boolean>(isATP);

  // Go-to-page
  const [gotoVal, setGotoVal] = useState<string>("");

  const [isPending, startTransition] = useTransition();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Resolve institute (ATP only)
  useEffect(() => {
    const fetchInst = async () => {
      if (!isATP || !user?.id) {
        setInstLoading(false);
        return;
      }
      try {
        const res = await fetch(`/api/my-institute?userId=${user.id}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json?.ok && json?.data?.id) {
          setInstId(Number(json.data.id));
        } else {
          setInstId(null);
        }
      } catch {
        setInstId(null);
      } finally {
        setInstLoading(false);
      }
    };
    fetchInst();
  }, [isATP, user?.id]);

  // Build API URL
  const buildApiUrl = () => {
    const p = new URLSearchParams(sp.toString());
    if (!isAdmin && instId) p.set("instituteId", String(instId));
    return `/api/applications?${p.toString()}`;
  };

  // Fetch
  const fetchData = async () => {
    if (isATP && instLoading) return; // wait for institute
    if (!firstLoad) setIsRefetching(true);
    try {
      const res = await fetch(buildApiUrl(), { cache: "no-store" });
      const json = await res.json();
      setList(json?.data ?? []);
      setMeta(json?.meta ?? null);
    } finally {
      setIsRefetching(false);
      if (firstLoad) setFirstLoad(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, size, statusFromUrl, qFromUrl, instId, isAdmin, instLoading]);

  // Debounced commit of qDraft -> URL (no scroll, no caret jump)
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const u = new URLSearchParams(window.location.search);
      if (qDraft.trim()) u.set("q", qDraft.trim());
      else u.delete("q");
      u.set("page", "1");
      startTransition(() => {
        router.replace(`?${u.toString()}`, { scroll: false });
      });
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [qDraft, router, startTransition]);

  // URL param helper
  const setParam = (k: string, v: string) => {
    const u = new URLSearchParams(sp.toString());
    if (!v || v === "all") u.delete(k);
    else u.set(k, v);
    if (k !== "page") u.set("page", "1");
    router.replace(`?${u.toString()}`, { scroll: false });
  };

  // Decorate
  const decorated = useMemo(() => {
    return (list || []).map((c) => ({
      ...c,
      status: displayStatus(c.status),
      typeLabel: normalizedType(c.type),
    }));
  }, [list]);

  const goToPage = (p: number) => {
    if (!meta) return;
    const target = Math.min(Math.max(1, p), meta.pageCount || 1);
    setParam("page", String(target));
  };

  return (
    <div className="min-h-screen pt-6 pb-12">
      {/* Header */}
      <div className="container mx-auto px-4 sm:px-6 mb-4">
        <div className="mx-auto w-full max-w-6xl flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
              Applied Certificates
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {isAdmin
                ? "All applications across users (newest first)."
                : "Applications for your institute (newest first)."}
            </p>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6">
        <div className="mx-auto w-full max-w-6xl">
          {/* Controls */}
          <Card className="shadow-sm mb-5">
            <CardContent className="p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={qDraft}
                  onChange={(e) => setQDraft(e.target.value)}
                  placeholder="Search by certificate, applicant, company, institute, serial…"
                  className="pl-9 h-9 text-sm"
                />
              </div>

              <div className="md:col-span-3">
                <Select
                  value={statusFromUrl}
                  onValueChange={(v) => setParam("status", v)}
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent className="bg-white rounded-md shadow-md p-0 overflow-hidden border">
                    <div className="divide-y divide-gray-100">
                      <SelectItem
                        value="all"
                        className="px-3 py-2 text-sm pl-8 pr-2"
                      >
                        All
                      </SelectItem>
                      <SelectItem
                        value="active"
                        className="px-3 py-2 text-sm pl-8 pr-2"
                      >
                        Active (by expiry)
                      </SelectItem>
                      <SelectItem
                        value="expired"
                        className="px-3 py-2 text-sm pl-8 pr-2"
                      >
                        Expired
                      </SelectItem>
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
            </CardContent>
          </Card>

          {/* First load skeleton */}
          {(firstLoad || (isATP && instLoading)) && (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="animate-pulse rounded-2xl border bg-white/70 p-5"
                >
                  <div className="h-5 w-1/3 rounded bg-muted mb-4" />
                  <div className="h-4 w-2/3 rounded bg-muted mb-2" />
                  <div className="h-4 w-1/2 rounded bg-muted" />
                </div>
              ))}
            </div>
          )}

          {/* Empty */}
          {!firstLoad && !instLoading && decorated.length === 0 && (
            <Card className="border">
              <CardContent className="p-10 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                  <Award className="h-6 w-6 text-primary" />
                </div>
                <div className="text-lg font-semibold">No applications</div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try adjusting your search or filters.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Table */}
          {!firstLoad && !instLoading && decorated.length > 0 && (
            <Card className="overflow-hidden border shadow-sm">
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-muted/40 backdrop-blur">
                    <TableRow>
                      <TableHead className="align-top">Certificate</TableHead>
                      <TableHead className="align-top">Applicant</TableHead>
                      <TableHead className="align-top">Status</TableHead>
                      <TableHead className="align-top">Applied</TableHead>
                      <TableHead className="align-top">Issued</TableHead>
                      <TableHead className="align-top">Expiry</TableHead>
                      <TableHead className="align-top" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {decorated.map((c, idx) => {
                      const typeLabel = c.typeLabel as string;
                      const typeCls = typeTone(typeLabel);
                      const reviewHref = `/dashboard/applied-certificates/${c.applyId}`;
                      const flags = statusFlags(c.status);

                      return (
                        <TableRow
                          key={c.applyId}
                          className={
                            idx % 2 === 0 ? "bg-background" : "bg-muted/10"
                          }
                        >
                          {/* Certificate */}
                          <TableCell className="align-top whitespace-normal break-words">
                            <div className="flex items-start gap-2">
                              <span className="rounded-md bg-primary/10 p-2 shrink-0">
                                <Award className="h-4 w-4 text-primary" />
                              </span>
                              <div className="min-w-0">
                                <div className="font-medium">{c.name}</div>
                                <div className="mt-1 flex flex-wrap items-center gap-2">
                                  <span
                                    className={[
                                      "inline-flex items-center gap-2 rounded-lg px-2 py-0.5 text-[11px] font-semibold",
                                      typeCls,
                                    ].join(" ")}
                                    title="Certificate Type"
                                  >
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                    {typeLabel}
                                  </span>
                                  {c.institute && (
                                    <span className="text-xs text-muted-foreground inline-flex items-center gap-1.5 whitespace-normal break-words">
                                      <Building2 className="w-4 h-4" />
                                      {c.institute}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </TableCell>

                          {/* Applicant */}
                          <TableCell className="align-top whitespace-normal break-words">
                            <div className="text-sm">
                              <div className="font-medium flex items-center gap-1">
                                <User2 className="w-4 h-4 text-muted-foreground shrink-0" />
                                <span className="whitespace-normal break-words">
                                  {c.applicant?.name ?? "—"}
                                </span>
                              </div>
                              <div className="text-xs text-muted-foreground whitespace-normal break-words">
                                {c.applicant?.company ?? "—"}
                              </div>
                              <div className="text-xs text-muted-foreground flex items-start gap-1 whitespace-normal break-words">
                                <Mail className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>{c.applicant?.email ?? "—"}</span>
                              </div>
                            </div>
                          </TableCell>

                          {/* Status */}
                          <TableCell className="align-top whitespace-normal break-words">
                            <span className="text-sm font-medium">
                              {displayStatus(c.status)}
                            </span>
                          </TableCell>

                          {/* Dates */}
                          <TableCell className="align-top text-sm whitespace-normal break-words">
                            {formatYMD(c.applyDate)}
                          </TableCell>
                          <TableCell className="align-top text-sm whitespace-normal break-words">
                            {formatYMD(c.issueDate)}
                          </TableCell>
                          <TableCell className="align-top text-sm whitespace-normal break-words">
                            <div className="flex flex-wrap items-center gap-2">
                              {formatYMD(c.expiryDate)}
                              {typeof c.leftDays === "number" &&
                                c.leftDays >= 0 && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                    <Clock className="h-3 w-3" />
                                    {c.leftDays} day
                                    {c.leftDays === 1 ? "" : "s"} left
                                  </span>
                                )}
                            </div>
                          </TableCell>

                          {/* Actions — EXACT RULES */}
                          <TableCell className="align-top text-right">
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              {/* Issued: ONLY Download (if available) */}
                              {flags.isIssued && c.fileUrl && (
                                <Button
                                  asChild
                                  size="sm"
                                  variant="outline"
                                  className="gap-1"
                                  title="Download certificate file"
                                >
                                  <a
                                    href={c.fileUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <Download className="w-4 h-4" />
                                    Download
                                  </a>
                                </Button>
                              )}

                              {/* Pending Documents / Completed / Applied: show Review */}
                              {(flags.isPendingDocs ||
                                flags.isCompleted ||
                                flags.isApplied ||
                                flags.isRejected) && (
                                <Button asChild size="sm" className="gap-1">
                                  <Link href={reviewHref}>
                                    Review application
                                  </Link>
                                </Button>
                              )}

                              {/* Expired / Expiring Within A Month / Renewed: show NO buttons */}
                              {/* (Nothing rendered) */}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* Pagination */}
          {meta && meta.pageCount > 1 && (
            <div className="mt-6 flex flex-col items-center gap-3">
              <div className="flex flex-wrap items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(1)}
                  disabled={firstLoad || isRefetching || meta.page <= 1}
                  className="h-9"
                  title="First page"
                >
                  <ChevronsLeft className="w-4 h-4 mr-1" />
                  First
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(meta.page - 1)}
                  disabled={firstLoad || isRefetching || meta.page <= 1}
                  className="h-9"
                  title="Previous page"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Prev
                </Button>

                {Array.from({ length: meta.pageCount })
                  .map((_, i) => i + 1)
                  .filter(
                    (p) =>
                      p === 1 ||
                      p === meta.pageCount ||
                      Math.abs(p - meta.page) <= 2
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
                        variant={p === meta.page ? "default" : "outline"}
                        onClick={() => goToPage(p)}
                        disabled={firstLoad || isRefetching}
                        className="h-9"
                      >
                        {p}
                      </Button>
                    );
                  })}

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(meta.page + 1)}
                  disabled={
                    firstLoad || isRefetching || meta.page >= meta.pageCount
                  }
                  className="h-9"
                  title="Next page"
                >
                  Next
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(meta.pageCount)}
                  disabled={
                    firstLoad || isRefetching || meta.page >= meta.pageCount
                  }
                  className="h-9"
                  title="Last page"
                >
                  Last
                  <ChevronsRight className="w-4 h-4 ml-1" />
                </Button>
              </div>

              {/* Go to page */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  Go to page
                </span>
                <Input
                  type="number"
                  min={1}
                  max={meta.pageCount}
                  value={gotoVal}
                  onChange={(e) => setGotoVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const v = Number(gotoVal);
                      if (!Number.isNaN(v)) goToPage(v);
                    }
                  }}
                  className="h-8 w-20"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const v = Number(gotoVal);
                    if (!Number.isNaN(v)) goToPage(v);
                  }}
                >
                  Go
                </Button>
              </div>

              <div className="text-xs text-muted-foreground">
                {meta.total} {meta.total === 1 ? "application" : "applications"}{" "}
                • Page {meta.page} of {meta.pageCount}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
