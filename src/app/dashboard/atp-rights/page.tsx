"use client";

import { useAuth } from "@/contexts/AuthContext";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowDownZA,
  ArrowUpZA,
  Award,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Filter,
  Search,
  SlidersHorizontal,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";

/* ----------------------------- Paging helpers ----------------------------- */
const PAGE_SIZES = [5, 10, 20, 50] as const;
type PageSize = (typeof PAGE_SIZES)[number];
function toPageSize(n: number | string | null | undefined): PageSize {
  const v = Number(n ?? 10);
  return (PAGE_SIZES as readonly number[]).includes(v) ? (v as PageSize) : 10;
}
function toPage(n: number | string | null | undefined) {
  const v = Number(n ?? 1);
  return Number.isFinite(v) && v > 0 ? v : 1;
}

/* -------------------------------- API Types -------------------------------- */
type Row = {
  id: number;
  certificateId: number;
  certificateName: string;
  certificateType: string | null;
  instituteId: number;
  instituteName: string;
  contactName: string | null;
  statusInt: 0 | 1; // 0/1
  statusLabel: "ENABLE" | "DISABLE";
  appliedAt: string | null;
  reviewedAt: string | null;
};
type Meta = {
  page: number;
  size: PageSize;
  total: number;
  pageCount: number;
  q: string;
  pageSizes: number[];
  sortBy:
    | "certificate"
    | "type"
    | "institute"
    | "contact"
    | "status"
    | "appliedAt"
    | "reviewedAt";
  order: "asc" | "desc";
  filters: { status: string; type: string };
};

/* --------------------------------- UI utils -------------------------------- */
function prettyType(t?: string | null) {
  const s = (t || "").toLowerCase();
  if (s.includes("gold")) return "GOLD";
  if (s.includes("silver")) return "SILVER";
  if (s.includes("trainer")) return "TRAINER";
  if (s.includes("platinum")) return "PLATINUM";
  if (!s) return "—";
  return t!;
}
function statusTone(enabled: boolean) {
  return enabled
    ? "inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200"
    : "inline-flex items-center rounded-md bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800 border border-rose-200";
}
function formatInt(n: number) {
  return new Intl.NumberFormat().format(n);
}
function fmt(dt: string | null) {
  if (!dt) return "—";
  try {
    return new Date(dt).toLocaleString();
  } catch {
    return dt;
  }
}

const SORT_FIELDS = [
  { key: "appliedAt", label: "Applied" },
  { key: "reviewedAt", label: "Reviewed" },
  { key: "institute", label: "Institute" },
  { key: "certificate", label: "Certificate" },
  { key: "type", label: "Type" },
  { key: "contact", label: "Contact" },
  { key: "status", label: "Status" },
] as const;

const TYPE_FILTERS = [
  { key: "all", label: "All Types" },
  { key: "gold", label: "Gold" },
  { key: "silver", label: "Silver" },
  { key: "trainer", label: "Trainer" },
  { key: "platinum", label: "Platinum" },
  { key: "others", label: "Others" },
] as const;

export default function AtpRightsPage() {
  const { user } = useAuth();
  const userId = user?.id;
  const role = (user?.role || "").toLowerCase();
  const isAdmin = role.includes("admin");
  const router = useRouter();
  const sp = useSearchParams();

  const [list, setList] = useState<Row[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [instituteName, setInstituteName] = useState<string | null>(null);

  // Only needed for ATP/ATeP
  const [instituteId, setInstituteId] = useState<number>(
    Number(sp.get("instituteId") || 0)
  );
  const [resolvingInstitute, setResolvingInstitute] = useState(false);

  const page = toPage(sp.get("page"));
  const size = toPageSize(sp.get("size"));
  const qFromUrl = sp.get("q") || "";
  const [q, setQ] = useState(qFromUrl);
  const prevQRef = useRef(qFromUrl); // to detect *actual* query changes

  // Enforce default sort: latest applied first if missing
  const sortByParam = sp.get("sortBy");
  const orderParam = sp.get("order");
  useEffect(() => {
    if (!sortByParam || !orderParam) {
      const u = new URLSearchParams(sp.toString());
      if (!sortByParam) u.set("sortBy", "appliedAt");
      if (!orderParam) u.set("order", "desc");
      if (!sp.get("size")) u.set("size", String(size));
      router.replace(`?${u.toString()}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // run once

  const sortBy = ((sp.get("sortBy") as Meta["sortBy"]) ||
    "appliedAt") as Meta["sortBy"];
  const order = ((sp.get("order") as Meta["order"]) || "desc") as Meta["order"];
  const statusFilter = (sp.get("status") || "all").toLowerCase();
  const typeFilter = (sp.get("type") || "all").toLowerCase();

  useEffect(() => setQ(qFromUrl), [qFromUrl]);

  // Resolve institute for ATP/ATeP
  useEffect(() => {
    if (isAdmin || instituteId || !userId) return;
    let mounted = true;
    setResolvingInstitute(true);
    (async () => {
      try {
        const res = await fetch(`/api/my-institute?userId=${userId}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!mounted) return;
        if (res.ok && json?.ok && json?.data?.id) {
          setInstituteId(Number(json.data.id));
          setInstituteName(json.data.name ?? null);
          const u = new URLSearchParams(sp.toString());
          u.set("instituteId", String(json.data.id));
          router.replace(`?${u.toString()}`);
        }
      } finally {
        if (mounted) setResolvingInstitute(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [isAdmin, instituteId, userId, router, sp]);

  const buildApiUrl = () => {
    const p = new URLSearchParams();
    p.set("page", String(page));
    p.set("size", String(size));
    if (qFromUrl.trim()) p.set("q", qFromUrl.trim());
    p.set("sortBy", sortBy);
    p.set("order", order);
    p.set("status", statusFilter);
    p.set("type", typeFilter);
    if (!isAdmin && instituteId) p.set("instituteId", String(instituteId));
    return `/api/atp-rights/list?${p.toString()}`;
  };

  const fetchData = async () => {
    if (!userId) return;
    if (!isAdmin && !instituteId) return; // ATP needs institute resolved
    setLoading(true);
    try {
      const res = await fetch(buildApiUrl(), { cache: "no-store" });
      const json = await res.json();
      setList(json?.data ?? []);
      setMeta(json?.meta ?? null);
      if (!isAdmin && !instituteName && json?.institute?.name) {
        setInstituteName(json.institute.name);
      }
    } finally {
      setLoading(false);
    }
  };

  // Fire whenever URL-state changes that the API cares about
  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isAdmin,
    instituteId,
    page,
    size,
    qFromUrl,
    sortBy,
    order,
    statusFilter,
    typeFilter,
  ]);

  /* -------------------- Debounced search: only when q changes -------------------- */
  useEffect(() => {
    if (q.trim() === prevQRef.current.trim()) return;
    const t = setTimeout(() => {
      const u = new URLSearchParams(window.location.search);
      if (q.trim()) u.set("q", q.trim());
      else u.delete("q");
      u.set("page", "1"); // reset page only on query change
      prevQRef.current = q.trim();
      router.replace(`?${u.toString()}`);
    }, 300);
    return () => clearTimeout(t);
  }, [q, router]);

  const applyHref =
    !isAdmin && instituteId
      ? `/dashboard/atp-rights/apply?instituteId=${instituteId}`
      : "#";

  const onToggle = async (row: Row) => {
    if (!isAdmin) return;
    const enable = row.statusInt === 0;
    const res = await fetch("/api/atp-rights/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: row.id,
        enable,
        reviewerUserId: userId ?? undefined,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.ok === false) {
      alert(json?.error || "Failed to update status.");
      return;
    }
    fetchData();
  };

  // URL param setter; reset page for size/filters/sort (not for page itself)
  const setParam = (k: string, v: string) => {
    const u = new URLSearchParams(sp.toString());
    if (!v) u.delete(k);
    else u.set(k, v);
    if (["size", "status", "type", "sortBy", "order"].includes(k)) {
      u.set("page", "1");
    }
    router.replace(`?${u.toString()}`);
  };

  /* --------------------------- Jump-to-page controls --------------------------- */
  const [jumpPage, setJumpPage] = useState<number>(page);
  useEffect(() => setJumpPage(page), [page]); // keep in sync when URL changes

  const goToPage = (p: number) => {
    if (!meta) return;
    const clamped = Math.max(1, Math.min(meta.pageCount, Math.floor(p || 1)));
    const u = new URLSearchParams(sp.toString());
    u.set("page", String(clamped));
    router.replace(`?${u.toString()}`);
  };

  return (
    <div className="min-h-screen pt-6 pb-12">
      {/* Header band (same style) */}
      <div className="mx-auto mb-6 max-w-6xl rounded-2xl bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-700 p-[1px]">
        <div className="rounded-2xl bg-background px-5 py-6 sm:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                Manage Certificates — Issuance Rights
              </h1>
              <p className="text-sm text-muted-foreground">
                {isAdmin ? (
                  <>Viewing all institutes.</>
                ) : (
                  <>
                    Institute:&nbsp;
                    <span className="font-medium">
                      {resolvingInstitute
                        ? "…"
                        : instituteName ||
                          (instituteId ? `(ID ${instituteId})` : "—")}
                    </span>
                  </>
                )}
              </p>
            </div>
            {!isAdmin && (
              <Button asChild disabled={!instituteId}>
                <Link href={applyHref}>Apply For Certificate</Link>
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6">
        <div className="mx-auto w-full max-w-6xl">
          {/* Controls */}
          <Card className="shadow-sm mb-5">
            <CardContent className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-5 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search by certificate, type, institute or contact…"
                  className="pl-9 h-9 text-sm"
                />
              </div>

              {/* Filters */}
              <div className="lg:col-span-2 flex items-center gap-2">
                <Filter className="w-4 h-4 text-muted-foreground" />
                <Select
                  value={statusFilter}
                  onValueChange={(v) => setParam("status", v)}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="enabled">Enabled</SelectItem>
                    <SelectItem value="disabled">Disabled</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={typeFilter}
                  onValueChange={(v) => setParam("type", v)}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    {TYPE_FILTERS.map((t) => (
                      <SelectItem key={t.key} value={t.key}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Sort */}
              <div className="lg:col-span-3 flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-muted-foreground" />
                <Select
                  value={sortBy}
                  onValueChange={(v) => setParam("sortBy", v)}
                >
                  <SelectTrigger className="h-9 w-[160px]">
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent>
                    {SORT_FIELDS.map((s) => (
                      <SelectItem key={s.key} value={s.key}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  className="h-9"
                  onClick={() =>
                    setParam("order", order === "asc" ? "desc" : "asc")
                  }
                >
                  {order === "asc" ? (
                    <>
                      <ArrowDownZA className="mr-2 h-4 w-4" />
                      ASC
                    </>
                  ) : (
                    <>
                      <ArrowUpZA className="mr-2 h-4 w-4" />
                      DESC
                    </>
                  )}
                </Button>
              </div>

              {/* Page size */}
              <div className="lg:col-span-2">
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

          {/* Loading skeleton */}
          {loading && (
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
          {!loading && list.length === 0 && (
            <Card className="border">
              <CardContent className="p-10 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                  <Award className="h-6 w-6 text-primary" />
                </div>
                <div className="text-lg font-semibold">No entries</div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isAdmin
                    ? "No certificates found."
                    : "Apply for issuance rights to see items here."}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Table */}
          {!loading && list.length > 0 && (
            <Card className="overflow-hidden border shadow-sm">
              <CardContent className="p-0">
                <div className="relative overflow-auto">
                  <Table className="min-w-[1100px]">
                    <TableHeader className="sticky top-0 z-10 bg-muted/40 backdrop-blur">
                      <TableRow>
                        <TableHead>Certificate</TableHead>
                        <TableHead>Institute / Contact</TableHead>
                        <TableHead className="w-[220px]">Dates</TableHead>
                        <TableHead className="w-[120px] text-right">
                          Status
                        </TableHead>
                        {isAdmin && (
                          <TableHead className="w-[160px] text-right">
                            Action
                          </TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {list.map((r) => {
                        const enabled = r.statusInt === 1;
                        return (
                          <TableRow key={r.id} className="align-top">
                            {/* Certificate (2 lines: name; type+domain) */}
                            <TableCell className="font-medium whitespace-normal break-words">
                              <div className="font-semibold leading-snug">
                                {r.certificateName}
                              </div>
                              <div className="mt-1 text-xs text-muted-foreground flex flex-wrap gap-2">
                                <span className="inline-flex items-center rounded-md border px-2 py-0.5">
                                  {prettyType(r.certificateType)}
                                </span>
                                {/* domain comes from API; if you want it shown, add to list route & Row */}
                                {/* <span className="inline-flex items-center rounded-md border px-2 py-0.5">IPv6</span> */}
                              </div>
                            </TableCell>

                            {/* Institute / Contact (2 lines) */}
                            <TableCell className="whitespace-normal break-words">
                              <div className="leading-snug">
                                {r.instituteName}
                              </div>
                              <div className="mt-1 text-xs text-muted-foreground">
                                {r.contactName || "—"}
                              </div>
                            </TableCell>

                            {/* Dates (2 lines: applied; reviewed) */}
                            <TableCell className="whitespace-normal break-words">
                              <div className="leading-snug">
                                <span className="text-xs text-muted-foreground">
                                  Applied:&nbsp;
                                </span>
                                <span className="text-sm">
                                  {fmt(r.appliedAt)}
                                </span>
                              </div>
                              <div className="mt-1 leading-snug">
                                <span className="text-xs text-muted-foreground">
                                  Reviewed:&nbsp;
                                </span>
                                <span className="text-sm">
                                  {fmt(r.reviewedAt)}
                                </span>
                              </div>
                            </TableCell>

                            {/* Status */}
                            <TableCell className="text-right align-middle">
                              <span className={statusTone(enabled)}>
                                {enabled ? "ENABLE" : "DISABLE"}
                              </span>
                            </TableCell>

                            {/* Action */}
                            {isAdmin && (
                              <TableCell className="text-right align-middle">
                                <Button
                                  size="sm"
                                  variant={enabled ? "outline" : "default"}
                                  onClick={() => onToggle(r)}
                                  className="h-8"
                                  title={enabled ? "Disable" : "Enable"}
                                >
                                  {enabled ? (
                                    <>
                                      <ToggleLeft className="mr-2 h-4 w-4" />
                                      Disable
                                    </>
                                  ) : (
                                    <>
                                      <ToggleRight className="mr-2 h-4 w-4" />
                                      Enable
                                    </>
                                  )}
                                </Button>
                              </TableCell>
                            )}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Pagination */}
          {meta && meta.pageCount > 1 && (
            <div className="mt-6 flex flex-col items-center gap-3">
              <div className="flex flex-wrap items-center gap-1">
                {/* First */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(1)}
                  disabled={loading || page <= 1}
                  className="h-9"
                  title="First page"
                >
                  <ChevronsLeft className="w-4 h-4 mr-1" />
                  First
                </Button>
                {/* Prev */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(page - 1)}
                  disabled={loading || page <= 1}
                  className="h-9"
                  title="Previous page"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Prev
                </Button>

                {/* Compact numbered buttons with ellipses */}
                {Array.from({ length: meta.pageCount })
                  .map((_, i) => i + 1)
                  .filter(
                    (p) =>
                      p === 1 || p === meta.pageCount || Math.abs(p - page) <= 2
                  )
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    if (prev && p - prev > 1) {
                      return (
                        <span
                          key={`ellipsis-${p}`}
                          className="px-2 text-muted-foreground select-none"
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
                        onClick={() => goToPage(p)}
                        disabled={loading}
                        className="h-9"
                        title={`Go to page ${p}`}
                      >
                        {p}
                      </Button>
                    );
                  })}

                {/* Next */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(page + 1)}
                  disabled={loading || page >= meta.pageCount}
                  className="h-9"
                  title="Next page"
                >
                  Next <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
                {/* Last */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => goToPage(meta.pageCount)}
                  disabled={loading || page >= meta.pageCount}
                  className="h-9"
                  title="Last page"
                >
                  Last
                  <ChevronsRight className="w-4 h-4 ml-1" />
                </Button>
              </div>

              {/* Jump to specific page */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  Go to page
                </span>
                <Input
                  type="number"
                  value={jumpPage}
                  onChange={(e) => setJumpPage(Number(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") goToPage(jumpPage);
                  }}
                  min={1}
                  max={meta.pageCount}
                  className="h-9 w-20"
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9"
                  onClick={() => goToPage(jumpPage)}
                >
                  Go
                </Button>
              </div>

              <div className="text-xs text-muted-foreground">
                {formatInt(meta.total)} {meta.total === 1 ? "entry" : "entries"}{" "}
                • Page {meta.page} of {meta.pageCount}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
