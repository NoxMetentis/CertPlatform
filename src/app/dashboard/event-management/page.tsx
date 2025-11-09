// app/dashboard/event-management/page.tsx
"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";

import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";

import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  ListTree,
  MapPin,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Ticket,
  Trash2,
  XCircle,
} from "lucide-react";

/* ----------------------------- Types ----------------------------- */
type Scope = "upcoming" | "past";
type Format = "ONSITE" | "ONLINE" | "HYBRID" | null;

type EventRow = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  summary: string | null;
  description: string | null;
  startsAt: string | null;
  endsAt: string | null;
  timezone: string | null;
  format: Format;
  imageUrl: string | null;
  venueName: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  isPublished?: boolean;
  tickets?: Array<{
    id: string;
    name: string | null;
    price: string | null;
    currency: string | null;
    includes: string | null;
    capacity: number | null;
    salesUrl: string | null;
    isActive: boolean;
  }>;
  miscSections?: Array<{
    id: string;
    title: string;
    body: string;
    order: number;
  }>;
};

type Meta = {
  scope: Scope;
  q: string;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

type ApiListResp = {
  meta: Meta;
  items: EventRow[];
};

const fetcher = (u: string) =>
  fetch(u, { cache: "no-store" }).then((r) => r.json());

/* ----------------------------- Helpers ----------------------------- */
function formatBadge(format: Format) {
  if (!format) return null;
  if (format === "ONSITE") return "Onsite";
  if (format === "ONLINE") return "Online";
  return "Hybrid";
}

function formatPill(f: Format) {
  const label = formatBadge(f);
  if (!label) return null;
  const cls =
    f === "ONLINE"
      ? "bg-sky-50 text-sky-800 border-sky-200"
      : f === "ONSITE"
        ? "bg-violet-50 text-violet-800 border-violet-200"
        : "bg-amber-50 text-amber-800 border-amber-200";
  return (
    <Badge variant="outline" className={`text-xs ${cls}`}>
      {label}
    </Badge>
  );
}

function composeLocation(ev: EventRow) {
  if (ev.format === "ONLINE") return "Online / Virtual";
  const parts = [ev.venueName, ev.city, ev.state, ev.country].filter(Boolean);
  return parts.join(", ");
}

function fmtDateRange(
  startISO?: string | null,
  endISO?: string | null,
  tz?: string | null
) {
  if (!startISO) return "TBD";
  const start = new Date(startISO);
  const end = endISO ? new Date(endISO) : undefined;

  const optsDate: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: tz || undefined,
  };
  const optsTime: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: tz || undefined,
  };

  const dateStr = new Intl.DateTimeFormat(undefined, optsDate).format(start);
  const timeStr = new Intl.DateTimeFormat(undefined, optsTime).format(start);
  if (!end) return `${dateStr} • ${timeStr}`;

  const sameDay = start.toDateString() === end.toDateString();
  const endTime = new Intl.DateTimeFormat(undefined, optsTime).format(end);
  const endDate = new Intl.DateTimeFormat(undefined, optsDate).format(end);
  return sameDay
    ? `${dateStr} • ${timeStr} – ${endTime}`
    : `${dateStr} • ${timeStr} → ${endDate} • ${endTime}`;
}

/* ----------------------------- Page ----------------------------- */
export default function EventManagementIndex() {
  return (
    <ProtectedRoute requiredRole="admin">
      <PageInner />
    </ProtectedRoute>
  );
}

function PageInner() {
  const router = useRouter();
  const sp = useSearchParams();

  const scope = ((sp.get("scope") as Scope) || "upcoming") as Scope;
  const page = Math.max(1, Number(sp.get("page") || 1));
  const pageSize = Math.min(100, Math.max(5, Number(sp.get("pageSize") || 20)));
  const qFromUrl = sp.get("q") || "";

  const [q, setQ] = useState(qFromUrl);
  useEffect(() => setQ(qFromUrl), [qFromUrl]);

  const buildUrl = (
    scope: Scope,
    page: number,
    pageSize: number,
    q: string
  ) => {
    const u = new URLSearchParams();
    u.set("scope", scope);
    u.set("page", String(page));
    u.set("pageSize", String(pageSize));
    if (q.trim()) u.set("q", q.trim());
    u.set("include", "tickets,misc");
    return `/api/events?${u.toString()}`;
  };

  const apiUrl = useMemo(
    () => buildUrl(scope, page, pageSize, qFromUrl),
    [scope, page, pageSize, qFromUrl]
  );
  const { data, isLoading, mutate } = useSWR<ApiListResp>(apiUrl, fetcher);

  // Debounced q -> URL
  useEffect(() => {
    const t = setTimeout(() => {
      const u = new URLSearchParams(window.location.search);
      if (q.trim()) u.set("q", q.trim());
      else u.delete("q");
      u.set("page", "1");
      router.replace(`?${u.toString()}`, { scroll: false });
    }, 300);
    return () => clearTimeout(t);
  }, [q, router]);

  const setParam = (k: string, v: string) => {
    const u = new URLSearchParams(sp.toString());
    if (!v) u.delete(k);
    else u.set(k, v);
    if (k !== "page") u.set("page", "1");
    router.replace(`?${u.toString()}`);
  };

  const rows = data?.items ?? [];
  const meta = data?.meta;

  /* ---------- AlertDialog state ---------- */
  const [pendingDelete, setPendingDelete] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const requestDelete = (id: string, title: string) =>
    setPendingDelete({ id, title });

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/events/admin/${pendingDelete.id}`, {
        method: "DELETE",
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(j?.error || "Delete failed.");
        return;
      }
      await mutate();
      toast.success("Event deleted.");
      setPendingDelete(null);
    } catch (e: any) {
      toast.error(e?.message || "Delete failed.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      {/* Centered confirmation modal (no toast prompts here) */}
      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete “{pendingDelete?.title ?? ""}”?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The event and its related tickets
              and sections will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
            >
              {isDeleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="min-h-screen pt-4">
        <div className="container mx-auto px-4 sm:px-6">
          {/* Header */}
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                Event Management
              </h1>
              <p className="text-sm text-muted-foreground">
                Admin-only. Create, filter, and manage events by ID.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => mutate()}>
                <RefreshCw className="w-4 h-4 mr-2" /> Refresh
              </Button>
              <Button asChild>
                <Link href="/dashboard/event-management/new">
                  <Plus className="w-4 h-4 mr-2" />
                  New Event
                </Link>
              </Button>
            </div>
          </div>

          {/* Filters */}
          <Card className="shadow-sm mb-4 p-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search by title, summary, description…"
                  className="pl-9 h-9 text-sm"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  className="w-full h-9 rounded-md border px-3 text-sm bg-background"
                  value={scope}
                  onChange={(e) => setParam("scope", e.target.value)}
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="past">Past</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <select
                  className="w-full h-9 rounded-md border px-3 text-sm bg-background"
                  value={String(pageSize)}
                  onChange={(e) => setParam("pageSize", e.target.value)}
                >
                  {[10, 20, 50, 100].map((n) => (
                    <option value={n} key={n}>
                      {n} / page
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </Card>

          {/* ---------- Table on md+, Cards on mobile ---------- */}
          <div className="rounded-lg border overflow-hidden">
            {/* Sticky header (md+) */}
            <div className="hidden md:grid sticky top-0 z-10 border-b bg-slate-50/80 backdrop-blur md:grid-cols-[1.6fr_2.2fr_1fr_0.9fr] gap-2 px-3 py-2 text-[12px] font-medium text-muted-foreground">
              <div className="text-left">Event</div>
              <div className="text-left">When &amp; Where</div>
              <div className="text-left">Counts</div>
              <div className="text-right">Actions</div>
            </div>

            {/* Loading */}
            {isLoading && (
              <div className="px-3 py-6 text-sm text-muted-foreground flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin" /> Loading…
              </div>
            )}

            {/* Empty */}
            {!isLoading && rows.length === 0 && (
              <div className="px-3 py-6 text-sm text-muted-foreground">
                No events found.
              </div>
            )}

            {/* Rows */}
            {!isLoading &&
              rows.map((ev, i) => {
                const when = fmtDateRange(ev.startsAt, ev.endsAt, ev.timezone);
                const where = composeLocation(ev);
                const ticketsCount = ev.tickets?.length ?? 0;
                const miscCount = ev.miscSections?.length ?? 0;

                const zebra =
                  i % 2 === 0
                    ? "md:bg-white md:dark:bg-slate-950/60"
                    : "md:bg-slate-50/60 md:dark:bg-slate-900/50";

                return (
                  <div key={ev.id}>
                    {/* md+ TABLE ROW */}
                    <div
                      className={[
                        "hidden md:grid md:grid-cols-[1.6fr_2.2fr_1fr_0.9fr] gap-3 px-3 py-3 border-b last:border-b-0",
                        zebra,
                      ].join(" ")}
                    >
                      {/* Event */}
                      <div className="min-w-0">
                        <div className="flex items-start gap-3">
                          <div className="h-9 w-9 rounded border bg-slate-50 flex items-center justify-center shrink-0">
                            <CalendarDays className="w-4 h-4 text-muted-foreground" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium break-words">
                              {ev.title}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              {scopeChip(scope)}
                              {formatPill(ev.format)}
                              {typeof ev.isPublished === "boolean" && (
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] ${
                                    ev.isPublished
                                      ? "border-emerald-300 text-emerald-700 bg-emerald-50"
                                      : "border-amber-300 text-amber-700 bg-amber-50"
                                  }`}
                                >
                                  {ev.isPublished ? "Published" : "Draft"}
                                </Badge>
                              )}
                            </div>
                            {ev.subtitle && (
                              <div className="text-xs text-muted-foreground mt-1 break-words leading-snug">
                                {ev.subtitle}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* When & Where */}
                      <div className="text-sm min-w-0">
                        <div className="flex items-start gap-2 text-muted-foreground leading-snug">
                          <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                          <span className="break-words whitespace-normal">
                            {when}
                          </span>
                        </div>
                        {where && (
                          <div className="flex items-start gap-2 text-muted-foreground mt-1 leading-snug">
                            <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                            <span className="break-words whitespace-normal">
                              {where}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Counts */}
                      <div className="text-sm flex items-center gap-4 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-muted-foreground leading-snug">
                          <Ticket className="w-4 h-4" />
                          {ticketsCount} tickets
                        </span>
                        <span className="inline-flex items-center gap-1 text-muted-foreground leading-snug">
                          <ListTree className="w-4 h-4" />
                          {miscCount} sections
                        </span>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          title="View public page"
                        >
                          <Link href={`/events/${ev.slug}`}>
                            <Eye className="w-4 h-4 mr-1" />
                            View
                          </Link>
                        </Button>
                        <Button asChild size="sm" title="Edit event">
                          <Link href={`/dashboard/event-management/${ev.id}`}>
                            <Edit3 className="w-4 h-4 mr-1" />
                            Edit
                          </Link>
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          title="Delete event"
                          onClick={() => requestDelete(ev.id, ev.title)}
                        >
                          <Trash2 className="w-4 h-4 mr-1" />
                          Delete
                        </Button>
                      </div>
                    </div>

                    {/* MOBILE CARD (sm) */}
                    <div className="md:hidden">
                      <div
                        className={[
                          "border-b last:border-b-0",
                          i % 2 === 0 ? "bg-white" : "bg-slate-50/60",
                        ].join(" ")}
                      >
                        <div className="px-3 py-3">
                          {/* Title + format pills */}
                          <div className="flex items-start gap-3">
                            <div className="h-9 w-9 rounded border bg-slate-50 flex items-center justify-center shrink-0">
                              <CalendarDays className="w-4 h-4 text-muted-foreground" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium break-words">
                                {ev.title}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                {scopeChip(scope)}
                                {formatPill(ev.format)}
                              </div>
                              {ev.subtitle && (
                                <div className="text-xs text-muted-foreground mt-1 break-words leading-snug">
                                  {ev.subtitle}
                                </div>
                              )}
                            </div>

                            {/* Mobile actions menu */}
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="shrink-0"
                                  aria-label="Actions"
                                >
                                  <MoreHorizontal className="w-5 h-5" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-40">
                                <DropdownMenuItem asChild>
                                  <Link href={`/events/${ev.slug}`}>
                                    <Eye className="w-4 h-4 mr-2" />
                                    View
                                  </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                  <Link
                                    href={`/dashboard/event-management/${ev.id}`}
                                  >
                                    <Edit3 className="w-4 h-4 mr-2" />
                                    Edit
                                  </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-red-600 focus:text-red-600"
                                  onClick={() => requestDelete(ev.id, ev.title)}
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>

                          {/* When & Where */}
                          <div className="mt-3 space-y-1.5">
                            <div className="flex items-start gap-2 text-sm text-muted-foreground leading-snug">
                              <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                              <span className="break-words whitespace-normal">
                                {when}
                              </span>
                            </div>
                            {composeLocation(ev) && (
                              <div className="flex items-start gap-2 text-sm text-muted-foreground leading-snug">
                                <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                                <span className="break-words whitespace-normal">
                                  {composeLocation(ev)}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Counts */}
                          <div className="mt-3 flex items-center gap-4 flex-wrap text-sm">
                            <span className="inline-flex items-center gap-1 text-muted-foreground">
                              <Ticket className="w-4 h-4" />
                              {ev.tickets?.length ?? 0} tickets
                            </span>
                            <span className="inline-flex items-center gap-1 text-muted-foreground">
                              <ListTree className="w-4 h-4" />
                              {ev.miscSections?.length ?? 0} sections
                            </span>
                          </div>

                          {/* Quick actions (inline buttons) */}
                          <div className="mt-3 flex items-center gap-2">
                            <Button asChild size="sm" variant="outline">
                              <Link href={`/events/${ev.slug}`}>
                                <Eye className="w-4 h-4 mr-1" />
                                View
                              </Link>
                            </Button>
                            <Button asChild size="sm">
                              <Link
                                href={`/dashboard/event-management/${ev.id}`}
                              >
                                <Edit3 className="w-4 h-4 mr-1" />
                                Edit
                              </Link>
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => requestDelete(ev.id, ev.title)}
                            >
                              <Trash2 className="w-4 h-4 mr-1" />
                              Delete
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Pagination */}
          {meta && meta.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={isLoading || meta.page <= 1}
                onClick={() =>
                  setParam("page", String(Math.max(1, meta.page - 1)))
                }
              >
                ← Prev
              </Button>
              <span className="text-xs text-muted-foreground">
                Page {meta.page} / {meta.totalPages} • {meta.total} total
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={isLoading || meta.page >= meta.totalPages}
                onClick={() =>
                  setParam(
                    "page",
                    String(Math.min(meta.totalPages, meta.page + 1))
                  )
                }
              >
                Next →
              </Button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* -------------------------- Small bits --------------------------- */
function scopeChip(scope: Scope) {
  return (
    <Badge
      variant="outline"
      className={
        scope === "upcoming"
          ? "border-emerald-300 text-emerald-700 bg-emerald-50"
          : "border-slate-300 text-slate-700 bg-slate-50"
      }
    >
      {scope === "upcoming" ? (
        <>
          <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Upcoming
        </>
      ) : (
        <>
          <XCircle className="w-3.5 h-3.5 mr-1" /> Past
        </>
      )}
    </Badge>
  );
}
