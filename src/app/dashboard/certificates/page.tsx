// app/dashboard/certificates/page.tsx
"use client";

import { useAuth } from "@/contexts/AuthContext";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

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
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Landmark,
  LayoutList,
  Mail,
  Search,
  ShieldCheck,
  Table as TableIcon,
  Ticket,
  User2,
} from "lucide-react";

// ✅ shadcn Table (for the receipts-style table UI)
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Item = {
  applyId: number;
  certificateId: number;
  name: string;
  type: string | null;
  institute: string | null;
  applyDate: string | null; // YYYY-MM-DD
  issueDate: string | null; // YYYY-MM-DD
  expiryDate: string | null; // YYYY-MM-DD
  serial: string | null;
  fileUrl: string | null;
  status: string; // the ONLY status that matters
  isExpired: boolean;
  isActive: boolean;
  applicant?: {
    name: string | null;
    company: string | null;
    email: string | null;
  };
  price?: string | null;
  eligibility?: string | null;
  voucherCode?: string | null;
  leftDays?: number | null; // DB-computed days remaining (can be negative)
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

/** Normalize certificate type into a clean label */
function normalizedType(raw?: string | null) {
  const t = (raw || "").trim().toLowerCase();
  if (!t) return "Others";
  if (t.includes("gold")) return "Gold";
  if (t.includes("silver")) return "Silver";
  if (t.includes("trainer")) return "Trainer";
  return "Others";
}

/** Prominent tone for Type block */
function typeTone(label: string) {
  const t = label.toLowerCase();
  if (t === "gold")
    return "bg-yellow-50 text-yellow-900 border border-yellow-300";
  if (t === "silver") return "bg-zinc-50 text-zinc-900 border border-zinc-300";
  if (t === "trainer") return "bg-rose-600 text-white border border-rose-700";
  return "bg-indigo-600 text-white border border-indigo-700";
}

/** Map raw DB status -> colors for rail + heading text */
function statusStyle(raw?: string | null) {
  const s = (raw || "").toLowerCase();

  if (s.includes("expired"))
    return {
      rail: "bg-red-600",
      text: "text-red-700 dark:text-red-400",
      chip: "bg-red-50 text-red-900 border border-red-200 dark:bg-red-900/30 dark:text-red-50 dark:border-red-800",
      title: raw || "Expired",
      desc: "No longer valid",
    };

  if (s.includes("pending") || s.includes("review"))
    return {
      rail: "bg-sky-600",
      text: "text-sky-700 dark:text-sky-400",
      chip: "bg-sky-50 text-sky-900 border border-sky-200 dark:bg-sky-900/30 dark:text-sky-50 dark:border-sky-800",
      title: raw || "Pending",
      desc: "Awaiting processing",
    };

  if (s.includes("revoked") || s.includes("rejected"))
    return {
      rail: "bg-zinc-700",
      text: "text-zinc-700 dark:text-zinc-300",
      chip: "bg-zinc-100 text-zinc-900 border border-zinc-300 dark:bg-zinc-900/40 dark:text-zinc-50 dark:border-zinc-700",
      title: raw || "Revoked",
      desc: "Access removed",
    };

  if (s.includes("issued") || s.includes("active") || s.includes("approved"))
    return {
      rail: "bg-emerald-600",
      text: "text-emerald-700 dark:text-emerald-400",
      chip: "bg-emerald-50 text-emerald-900 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-50 dark:border-emerald-800",
      title: raw || "Issued",
      desc: "Currently valid",
    };

  // default / unknown
  return {
    rail: "bg-amber-500",
    text: "text-amber-700 dark:text-amber-400",
    chip: "bg-amber-50 text-amber-900 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-50 dark:border-amber-800",
    title: raw || "Status",
    desc: "",
  };
}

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

type Decorated = Item & { typeLabel: string; safeLeftDays: number | null };

export default function MyCertificatesPage() {
  const { user } = useAuth();
  const userId = user?.id;

  const router = useRouter();
  const sp = useSearchParams();

  const page = Number(sp.get("page") || 1);
  const size = Number(sp.get("size") || 10);
  const qFromUrl = sp.get("q") || "";
  const statusFromUrl = (sp.get("status") || "all").toLowerCase();

  // ✅ Default view is TABLE. Keep URL clean by omitting `view` when it's the default.
  const view = (sp.get("view") as "table" | "cards") || "table";
  const setView = (v: "table" | "cards") => {
    const u = new URLSearchParams(sp.toString());
    if (v === "table")
      u.delete("view"); // default -> no param
    else u.set("view", v);
    router.replace(`?${u.toString()}`);
  };

  const [q, setQ] = useState(qFromUrl);
  const [list, setList] = useState<Item[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => setQ(qFromUrl), [qFromUrl]);

  const buildApiUrl = () => {
    const p = new URLSearchParams(sp.toString());
    if (userId) p.set("userId", String(userId));
    return `/api/my-certificates?${p.toString()}`;
  };

  const fetchData = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await fetch(buildApiUrl(), { cache: "no-store" });
      const json = await res.json();
      setList(json?.data ?? []);
      setMeta(json?.meta ?? null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks-exhaustive-deps
  }, [userId, page, size, statusFromUrl, qFromUrl, view]);

  // Debounced search -> URL
  useEffect(() => {
    const t = setTimeout(() => {
      const u = new URLSearchParams(window.location.search);
      if (q.trim()) u.set("q", q.trim());
      else u.delete("q");
      u.set("page", "1");
      router.replace(`?${u.toString()}`);
    }, 300);
    return () => clearTimeout(t);
  }, [q, router]);

  const setParam = (k: string, v: string) => {
    const u = new URLSearchParams(sp.toString());
    if (!v || v === "all") u.delete(k);
    else u.set(k, v);
    if (k !== "page") u.set("page", "1");
    router.replace(`?${u.toString()}`);
  };

  const decorated: Decorated[] = useMemo(() => {
    if (loading) return [];
    return (list || []).map((c) => {
      let safeLeftDays = c.leftDays ?? null;
      if (safeLeftDays === null && c.expiryDate) {
        const dt = parseYMD(c.expiryDate);
        if (dt) {
          const today = new Date();
          const start = new Date(
            today.getFullYear(),
            today.getMonth(),
            today.getDate()
          );
          safeLeftDays = Math.ceil(
            (dt.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)
          );
        }
      }
      return { ...c, typeLabel: normalizedType(c.type), safeLeftDays };
    });
  }, [list, loading]);

  return (
    <div className="min-h-screen pt-6 pb-12">
      {/* Header */}
      <div className="container mx-auto px-4 sm:px-6 mb-4">
        <div className="mx-auto w-full max-w-6xl flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
              My Certificates
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Default view is a concise table. Switch to cards for more detail.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex rounded-lg border bg-background p-1">
              <Button
                variant={view === "table" ? "default" : "ghost"}
                size="sm"
                className="gap-1"
                onClick={() => setView("table")}
                title="Table view"
              >
                <TableIcon className="h-4 w-4" />
                Table
              </Button>
              <Button
                variant={view === "cards" ? "default" : "ghost"}
                size="sm"
                className="gap-1"
                onClick={() => setView("cards")}
                title="Cards view"
              >
                <LayoutList className="h-4 w-4" />
                Cards
              </Button>
            </div>
            <Button asChild className="self-start sm:self-auto">
              <Link href="/dashboard/certificates/apply">
                Apply for new certificate
              </Link>
            </Button>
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
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search by certificate, type, institute, serial, applicant, or company…"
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
                        Active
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

              {/* Mobile view toggle */}
              <div className="md:col-span-12 sm:hidden">
                <div className="flex w-full items-center justify-between gap-2">
                  <Button
                    variant={view === "table" ? "default" : "outline"}
                    size="sm"
                    className="w-1/2 gap-1"
                    onClick={() => setView("table")}
                  >
                    <TableIcon className="h-4 w-4" />
                    Table
                  </Button>
                  <Button
                    variant={view === "cards" ? "default" : "outline"}
                    size="sm"
                    className="w-1/2 gap-1"
                    onClick={() => setView("cards")}
                  >
                    <LayoutList className="h-4 w-4" />
                    Cards
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Loading */}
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
          {!loading && decorated.length === 0 && (
            <Card className="border">
              <CardContent className="p-10 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                  <Award className="h-6 w-6 text-primary" />
                </div>
                <div className="text-lg font-semibold">No certificates yet</div>
                <p className="mt-1 text-sm text-muted-foreground">
                  When you’re issued certificates, they’ll appear here.
                </p>
                <div className="mt-4">
                  <Button asChild>
                    <Link href="/dashboard/certificates/apply">
                      Apply for a certificate
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Table View (default) */}
          {!loading && decorated.length > 0 && view === "table" && (
            <Card className="overflow-hidden border shadow-sm">
              <CardContent className="p-0">
                <div className="relative overflow-auto">
                  <Table className="min-w-[980px]">
                    <TableHeader className="sticky top-0 z-10 bg-muted/40 backdrop-blur">
                      <TableRow>
                        <TableHead className="w-[260px]">Certificate</TableHead>
                        <TableHead className="w-[150px]">Type</TableHead>
                        <TableHead className="w-[160px]">Status</TableHead>
                        <TableHead className="hidden md:table-cell">
                          Institute
                        </TableHead>
                        <TableHead className="w-[120px]">Applied</TableHead>
                        <TableHead className="w-[120px]">Issued</TableHead>
                        <TableHead className="w-[160px]">Expires</TableHead>
                        <TableHead className="w-[120px]" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {decorated.map((c, idx) => {
                        const st = statusStyle(c.status);
                        const typeCls = typeTone(c.typeLabel);
                        return (
                          <TableRow
                            key={c.applyId}
                            className={
                              idx % 2 === 0 ? "bg-background" : "bg-muted/10"
                            }
                          >
                            <TableCell className="align-middle">
                              <div className="flex items-center gap-2">
                                <span className="rounded-md bg-primary/10 p-2">
                                  <Award className="h-4 w-4 text-primary" />
                                </span>
                                <div className="min-w-0">
                                  <div className="font-medium truncate">
                                    {c.name}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground">
                                    App ID: {c.applyId}
                                  </div>
                                </div>
                              </div>
                            </TableCell>

                            <TableCell className="align-middle">
                              <span
                                className={[
                                  "inline-flex items-center gap-2 rounded-lg px-2.5 py-1 text-xs font-semibold",
                                  typeCls,
                                ].join(" ")}
                                title="Certificate Type"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                {c.typeLabel}
                              </span>
                            </TableCell>

                            <TableCell className="align-middle">
                              <span
                                className={[
                                  "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold uppercase tracking-wide",
                                  st.chip,
                                ].join(" ")}
                              >
                                <span className="h-1.5 w-1.5 rounded-full bg-current/80" />
                                {st.title}
                              </span>
                            </TableCell>

                            <TableCell className="hidden md:table-cell align-middle">
                              {c.institute ? (
                                <div className="text-sm flex items-center gap-1.5 text-muted-foreground">
                                  <Building2 className="w-4 h-4" />
                                  {c.institute}
                                </div>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>

                            <TableCell className="align-middle text-sm">
                              {formatYMD(c.applyDate)}
                            </TableCell>

                            <TableCell className="align-middle text-sm">
                              {formatYMD(c.issueDate)}
                            </TableCell>

                            <TableCell className="align-middle text-sm">
                              <div className="flex items-center gap-2">
                                {formatYMD(c.expiryDate)}
                                {typeof c.safeLeftDays === "number" &&
                                  c.safeLeftDays >= 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                      <Clock className="h-3 w-3" />
                                      {c.safeLeftDays} day
                                      {c.safeLeftDays === 1 ? "" : "s"} left
                                    </span>
                                  )}
                              </div>
                            </TableCell>

                            <TableCell className="align-middle text-right">
                              {c.fileUrl && (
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

          {/* Cards View — one per row */}
          {!loading && decorated.length > 0 && view === "cards" && (
            <>
              {decorated.map((c) => {
                const st = statusStyle(c.status);
                const typeCls = typeTone(c.typeLabel);

                const fallback = user
                  ? {
                      name: user.full_name ?? (user as any).name ?? null,
                      company: (user as any).company ?? null,
                      email: (user as any).email ?? null,
                    }
                  : null;
                const applicant = c.applicant || fallback;

                return (
                  <div
                    key={c.applyId}
                    className={[
                      "group relative mb-4 overflow-hidden rounded-2xl border bg-white/90 dark:bg-slate-950/70",
                      "backdrop-blur-sm shadow-sm ring-1 ring-transparent",
                      "transition-all duration-200 ease-out",
                      "hover:-translate-y-0.5 hover:shadow-lg hover:ring-2 hover:ring-primary/20",
                      "focus-within:ring-2 focus-within:ring-primary/30",
                    ].join(" ")}
                  >
                    {/* Status rail */}
                    <div
                      className={`absolute left-0 top-0 h-full w-1.5 ${st.rail}`}
                    />

                    {/* HEADER: Status + Type */}
                    <div className="px-5 py-3 border-b bg-gradient-to-br from-transparent to-slate-50/40 dark:to-slate-900/20">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-xs font-semibold ${st.chip}`}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current/80" />
                            <span className="uppercase tracking-wide">
                              Status
                            </span>
                          </span>
                          <div
                            className={`text-base sm:text-md font-bold ${st.text}`}
                          >
                            {st.title}
                          </div>
                        </div>

                        <div
                          className={[
                            "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold",
                            typeCls,
                            "transition-colors group-hover:brightness-105",
                          ].join(" ")}
                          title="Certificate Type"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          <span className="tracking-wide">
                            Certificate Type :
                          </span>
                          <span className="font-extrabold">{c.typeLabel}</span>
                        </div>
                      </div>
                    </div>

                    {/* BODY */}
                    <div className="p-5">
                      <div className="flex items-start gap-4">
                        <div className="rounded-xl bg-primary/10 p-3 shrink-0">
                          <Award className="h-6 w-6 text-primary" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-semibold tracking-tight">
                              {c.name}
                            </h3>
                            {c.institute && (
                              <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                                <Building2 className="w-4 h-4" />
                                {c.institute}
                              </span>
                            )}
                          </div>

                          {applicant &&
                            (applicant.name ||
                              applicant.company ||
                              applicant.email) && (
                              <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <User2 className="w-4 h-4" />
                                  <span>
                                    Applicant:{" "}
                                    <strong className="text-foreground">
                                      {applicant.name ?? "—"}
                                    </strong>
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <Landmark className="w-4 h-4" />
                                  <span>
                                    Company:{" "}
                                    <strong className="text-foreground">
                                      {applicant.company ?? "—"}
                                    </strong>
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <Mail className="w-4 h-4" />
                                  <span>
                                    Email:{" "}
                                    <strong className="text-foreground">
                                      {applicant.email ?? "—"}
                                    </strong>
                                  </span>
                                </div>
                              </div>
                            )}

                          <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <CalendarDays className="w-4 h-4" />
                              <span>
                                Applied:{" "}
                                <strong className="text-foreground">
                                  {formatYMD(c.applyDate)}
                                </strong>
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <CalendarDays className="w-4 h-4" />
                              <span>
                                Issued:{" "}
                                <strong className="text-foreground">
                                  {formatYMD(c.issueDate)}
                                </strong>
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <CalendarDays className="w-4 h-4" />
                              <span>
                                Expires:{" "}
                                <strong className="text-foreground">
                                  {formatYMD(c.expiryDate)}
                                </strong>
                              </span>
                              {typeof c.safeLeftDays === "number" &&
                                c.safeLeftDays >= 0 && (
                                  <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                    <Clock className="h-3 w-3" />
                                    {c.safeLeftDays} day
                                    {c.safeLeftDays === 1 ? "" : "s"} left
                                  </span>
                                )}
                            </div>
                          </div>

                          {c.voucherCode && (
                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                              <div className="flex items-center gap-2 text-muted-foreground">
                                <Ticket className="w-4 h-4" />
                                <span>
                                  Voucher:{" "}
                                  <strong className="text-foreground">
                                    {c.voucherCode}
                                  </strong>
                                </span>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex flex-col items-end gap-2 shrink-0">
                          {c.fileUrl && (
                            <Button
                              asChild
                              size="sm"
                              variant="outline"
                              className="border-sky-700 text-sky-700 hover:text-sky-800 hover:bg-sky-50 transition-colors"
                              title="Download certificate file"
                            >
                              <a
                                href={c.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Download className="w-4 h-4 mr-1" />
                                Download
                              </a>
                            </Button>
                          )}
                          <div className="text-[11px] text-muted-foreground">
                            App ID: {c.applyId}
                          </div>
                        </div>
                      </div>

                      {/* Micro divider */}
                      <div className="mt-5">
                        <div className="h-0.5 bg-slate-200" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {/* Pagination */}
          {meta && meta.pageCount > 1 && (
            <div className="mt-6 flex flex-col items-center gap-3">
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setParam("page", String(Math.max(1, page - 1)))
                  }
                  disabled={loading || page <= 1}
                  className="h-9"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Prev
                </Button>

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
                        onClick={() => setParam("page", String(p))}
                        disabled={loading}
                        className="h-9"
                      >
                        {p}
                      </Button>
                    );
                  })}

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setParam("page", String(Math.min(meta.pageCount, page + 1)))
                  }
                  disabled={loading || page >= meta.pageCount}
                  className="h-9"
                >
                  Next
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
              <div className="text-xs text-muted-foreground">
                {meta.total} {meta.total === 1 ? "certificate" : "certificates"}{" "}
                • Page {meta.page} of {meta.pageCount}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
