// app/dashboard/vouchers/page.tsx  (or whatever your path is)
"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/contexts/AuthContext";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  LayoutList,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Table as TableIcon,
  Tag,
  TicketPercent,
  XCircle,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import useSWR from "swr";

/* ---------------------------- Types ---------------------------- */

type Voucher = {
  id: number;
  code: string;
  price: number | null;
  createdAt: string | null;
  expiresAt: string | null;
  usedBy: number | null;
  usedAt: string | null;
  status: number; // 1 active, 0 inactive
  editable: boolean;
  usedByUser: { id: number; fullName: string; profile: string | null } | null;
};

type Meta = {
  page: number;
  size: number;
  total: number;
  pageCount: number;
  q: string;
  pageSizes: number[];
};

const fetcher = (url: string) => fetch(url).then((r) => r.json());

/* ---------------------------- Utils ---------------------------- */

function initials(name?: string | null) {
  if (!name) return "U";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("");
}

function isExpired(iso?: string | null) {
  if (!iso) return false;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return false;
  d.setHours(23, 59, 59, 999); // end-of-day expiry
  return d < new Date();
}

function statusBadge(v: Voucher) {
  if (v.usedByUser) {
    return {
      color: "bg-red-50 text-red-700 border-red-200",
      icon: XCircle,
      label: "Used",
    };
  }
  if (isExpired(v.expiresAt)) {
    return {
      color: "bg-red-50 text-red-700 border-red-200",
      icon: AlertCircle,
      label: "Expired",
    };
  }
  if (v.status === 1) {
    return {
      color: "bg-green-50 text-green-700 border-green-200",
      icon: CheckCircle2,
      label: "Active",
    };
  }
  return {
    color: "bg-slate-100 text-slate-700 border-slate-200",
    icon: XCircle,
    label: "Inactive",
  };
}

/* ---------------------------- Page ---------------------------- */

export default function CouponsPage() {
  const { user } = useAuth();
  const role = user?.role?.toLowerCase?.() || "user";
  const isAdmin = role === "admin";

  const router = useRouter();
  const sp = useSearchParams();

  const page = Number(sp.get("page") || 1);
  const size = Number(sp.get("size") || 10);
  const qFromUrl = sp.get("q") || "";
  const view = (sp.get("view") as "table" | "cards") || "table";

  const [q, setQ] = useState(qFromUrl);
  useEffect(() => setQ(qFromUrl), [qFromUrl]);

  const params = new URLSearchParams(sp.toString());
  const apiUrl = `/api/vouchers?${params.toString()}`;
  const { data, isLoading, mutate } = useSWR<{ data: Voucher[]; meta: Meta }>(
    apiUrl,
    fetcher
  );

  const setParam = (k: string, v: string) => {
    const u = new URLSearchParams(sp.toString());
    if (!v || (k === "view" && v === "table")) u.delete(k);
    else u.set(k, v);
    if (k !== "page") u.set("page", "1");
    router.replace(`?${u.toString()}`);
  };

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

  /* ------------------------ Create modal ------------------------ */

  const [createOpen, setCreateOpen] = useState(false);
  const [createSaving, setCreateSaving] = useState(false);
  const [price, setPrice] = useState<number | string>(25);
  const [expiry, setExpiry] = useState<string>("");

  const onCreate = async () => {
    if (!isAdmin) return alert("Admins only.");
    if (!expiry) return alert("Please set an expiry date (YYYY-MM-DD).");
    setCreateSaving(true);
    try {
      const res = await fetch("/api/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          price: Number(price) || 25,
          expire_date: expiry,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        alert(json?.error || "Failed to create voucher.");
      } else {
        setCreateOpen(false);
        setPrice(25);
        setExpiry("");
        mutate();
      }
    } finally {
      setCreateSaving(false);
    }
  };

  /* ------------------------ Detail modal ------------------------ */

  const [detailOpen, setDetailOpen] = useState(false);
  const [activeVoucher, setActiveVoucher] = useState<Voucher | null>(null);
  const [editPrice, setEditPrice] = useState<number | string>("");
  const [editExpiry, setEditExpiry] = useState<string>("");

  const openDetail = async (id: number) => {
    const res = await fetch(`/api/vouchers/${id}`);
    const json = (await res.json()) as Voucher;
    setActiveVoucher(json);
    setEditPrice((json?.price ?? 25) as number);
    setEditExpiry(json?.expiresAt ? json.expiresAt.slice(0, 10) : "");
    setDetailOpen(true);
  };

  const onSaveDetail = async () => {
    if (!activeVoucher) return;
    if (!isAdmin) return alert("Admins only.");
    const payload: any = {};
    if (activeVoucher.editable) {
      payload.price = Number(editPrice) || 25;
      if (!editExpiry) return alert("Expiry date is required.");
      payload.expire_date = editExpiry;
    }
    const res = await fetch(`/api/vouchers/${activeVoucher.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.ok) {
      alert(json?.error || "Update failed.");
    } else {
      setDetailOpen(false);
      setActiveVoucher(null);
      mutate();
    }
  };

  /* ------------------------ Render ------------------------ */

  return (
    <div className="min-h-screen pt-4">
      <div className="container mx-auto px-4 sm:px-6">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight">Vouchers</h1>
            <p className="text-sm text-muted-foreground">
              Generate and manage voucher codes. Unused vouchers allow editing
              of price & expiry.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* View toggle */}
            <div className="hidden sm:flex rounded-lg border bg-background p-1">
              <Button
                variant={view === "table" ? "default" : "ghost"}
                size="sm"
                className="gap-1"
                onClick={() => setParam("view", "table")}
              >
                <TableIcon className="h-4 w-4" />
                Table
              </Button>
              <Button
                variant={view === "cards" ? "default" : "ghost"}
                size="sm"
                className="gap-1"
                onClick={() => setParam("view", "cards")}
              >
                <LayoutList className="h-4 w-4" />
                Cards
              </Button>
            </div>

            {isAdmin && (
              <Button onClick={() => setCreateOpen(true)} className="shadow-sm">
                <Plus className="w-4 h-4 mr-2" />
                New Voucher
              </Button>
            )}
          </div>
        </div>

        {/* Filters */}
        <Card className="shadow-sm mb-5">
          <CardContent className="p-3 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-10 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search code…"
                className="pl-9 h-9 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <select
                value={String(size)}
                onChange={(e) => setParam("size", e.target.value)}
                className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-background"
              >
                {(data?.meta.pageSizes ?? [10, 20, 50, 100]).map((s) => (
                  <option key={s} value={s}>
                    {s} / page
                  </option>
                ))}
              </select>
            </div>

            {/* Mobile toggle */}
            <div className="md:col-span-12 sm:hidden">
              <div className="flex w-full items-center justify-between gap-2">
                <Button
                  variant={view === "table" ? "default" : "outline"}
                  size="sm"
                  className="w-1/2 gap-1"
                  onClick={() => setParam("view", "table")}
                >
                  <TableIcon className="h-4 w-4" />
                  Table
                </Button>
                <Button
                  variant={view === "cards" ? "default" : "outline"}
                  size="sm"
                  className="w-1/2 gap-1"
                  onClick={() => setParam("view", "cards")}
                >
                  <LayoutList className="h-4 w-4" />
                  Cards
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* TABLE VIEW */}
        {!isLoading && (data?.data.length ?? 0) > 0 && view === "table" && (
          <Card className="overflow-hidden border shadow-sm">
            <CardContent className="p-0">
              {/* No horizontal scroll; cells wrap + we surface hidden info on small */}
              <Table className="w-full">
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead className="w-[340px]">
                      Code / Price / Expiry
                    </TableHead>
                    <TableHead className="hidden md:table-cell">
                      Status / Created
                    </TableHead>
                    <TableHead className="hidden lg:table-cell">
                      Used By
                    </TableHead>
                    <TableHead className="w-[120px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.data ?? []).map((v, idx) => {
                    const stat = statusBadge(v);
                    return (
                      <TableRow
                        key={v.id}
                        className={
                          idx % 2 === 0 ? "bg-background" : "bg-muted/10"
                        }
                      >
                        {/* CODE / PRICE / EXPIRY (always visible, wraps) */}
                        <TableCell className="align-top py-4">
                          <div className="min-w-0">
                            <div className="font-mono text-sm px-1.5 py-0.5 rounded bg-slate-100 border inline-block break-all">
                              {v.code}
                            </div>

                            <div className="mt-2 text-xs text-muted-foreground space-y-1">
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span className="inline-flex items-center gap-1">
                                  <Tag className="w-3.5 h-3.5" />
                                  <span>
                                    {v.price != null
                                      ? `$${v.price}`
                                      : "No price"}
                                  </span>
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>
                                    Expires:{" "}
                                    {v.expiresAt
                                      ? new Date(
                                          v.expiresAt
                                        ).toLocaleDateString()
                                      : "—"}
                                  </span>
                                </span>
                              </div>

                              {/* On small screens show Status/Created here (since that col hides) */}
                              <div className="md:hidden flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span
                                  className={[
                                    "inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border",
                                    stat.color,
                                  ].join(" ")}
                                >
                                  <stat.icon className="w-3.5 h-3.5" />
                                  {stat.label}
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border bg-slate-50">
                                  <CalendarDays className="w-3.5 h-3.5" />
                                  {v.createdAt
                                    ? new Date(v.createdAt).toLocaleDateString()
                                    : "—"}
                                </span>
                              </div>

                              {/* On small/medium show Used By here (since that col hides <lg) */}
                              <div className="lg:hidden flex items-center gap-2 pt-1">
                                {v.usedByUser ? (
                                  <>
                                    <Avatar className="h-6 w-6">
                                      {v.usedByUser.profile ? (
                                        <AvatarImage
                                          src={
                                            v.usedByUser.profile.startsWith(
                                              "http"
                                            )
                                              ? v.usedByUser.profile
                                              : `/${v.usedByUser.profile}`
                                          }
                                          alt={v.usedByUser.fullName}
                                        />
                                      ) : (
                                        <AvatarImage
                                          src=""
                                          alt={v.usedByUser.fullName}
                                        />
                                      )}
                                      <AvatarFallback className="text-[10px]">
                                        {initials(v.usedByUser.fullName)}
                                      </AvatarFallback>
                                    </Avatar>
                                    <span className="text-xs break-words">
                                      {v.usedByUser.fullName}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-xs text-muted-foreground">
                                    Unused
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </TableCell>

                        {/* STATUS / CREATED (md+) */}
                        <TableCell className="hidden md:table-cell align-top py-4">
                          <div className="flex flex-col gap-1">
                            <span
                              className={[
                                "inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs border w-fit",
                                stat.color,
                              ].join(" ")}
                            >
                              <stat.icon className="w-3.5 h-3.5" />
                              {stat.label}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs border bg-slate-50 w-fit">
                              <CalendarDays className="w-3.5 h-3.5" />
                              {v.createdAt
                                ? new Date(v.createdAt).toLocaleDateString()
                                : "—"}
                            </span>
                          </div>
                        </TableCell>

                        {/* USED BY (lg+) */}
                        <TableCell className="hidden lg:table-cell align-top py-4">
                          <div className="flex items-center gap-2">
                            {v.usedByUser ? (
                              <>
                                <Avatar className="h-8 w-8">
                                  {v.usedByUser.profile ? (
                                    <AvatarImage
                                      src={
                                        v.usedByUser.profile.startsWith("http")
                                          ? v.usedByUser.profile
                                          : `/${v.usedByUser.profile}`
                                      }
                                      alt={v.usedByUser.fullName}
                                    />
                                  ) : (
                                    <AvatarImage
                                      src=""
                                      alt={v.usedByUser.fullName}
                                    />
                                  )}
                                  <AvatarFallback>
                                    {initials(v.usedByUser.fullName)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="text-sm break-words">
                                  {v.usedByUser.fullName}
                                  <div className="text-xs text-muted-foreground">
                                    {v.usedAt
                                      ? new Date(v.usedAt).toLocaleString()
                                      : "—"}
                                  </div>
                                </div>
                              </>
                            ) : (
                              <span className="text-sm text-muted-foreground">
                                Unused
                              </span>
                            )}
                          </div>
                        </TableCell>

                        {/* ACTIONS */}
                        <TableCell className="align-top py-4">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openDetail(v.id)}
                              className="border-2"
                            >
                              View <ExternalLink className="w-3.5 h-3.5 ml-2" />
                            </Button>
                            {isAdmin && v.editable && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openDetail(v.id)}
                                className="border-2"
                              >
                                <Pencil className="w-4 h-4 mr-2" />
                                Edit
                              </Button>
                            )}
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

        {/* CARDS VIEW */}
        {!isLoading && (data?.data.length ?? 0) > 0 && view === "cards" && (
          <div className="space-y-3">
            {(data?.data ?? []).map((v) => {
              const stat = statusBadge(v);
              return (
                <Card
                  key={v.id}
                  className="border bg-gradient-to-br from-slate-100 to-sky-50/30 dark:bg-slate-950/70 backdrop-blur-sm hover:shadow-lg transition"
                >
                  <CardContent className="p-4">
                    <div className="flex flex-col gap-3">
                      {/* Top: Code + pills */}
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                            <TicketPercent className="w-5 h-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-lg">
                              <span className="font-mono px-1.5 py-0.5 rounded bg-slate-50 border text-slate-800 break-all">
                                {v.code}
                              </span>
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground flex flex-wrap items-center gap-3">
                              <span className="inline-flex items-center gap-1">
                                <Tag className="w-3.5 h-3.5" />
                                {v.price != null ? `$${v.price}` : "No price"}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                Expires:{" "}
                                {v.expiresAt
                                  ? new Date(v.expiresAt).toLocaleDateString()
                                  : "—"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs border bg-slate-50">
                            <CalendarDays className="w-3.5 h-3.5" />
                            {v.createdAt
                              ? new Date(v.createdAt).toLocaleDateString()
                              : "—"}
                          </span>
                          <span
                            className={[
                              "inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs border",
                              stat.color,
                            ].join(" ")}
                            title={stat.label}
                          >
                            <stat.icon className="w-3.5 h-3.5" />
                            {stat.label}
                          </span>
                        </div>
                      </div>

                      {/* Bottom: Usage + actions */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {v.usedByUser ? (
                            <>
                              <Avatar className="h-7 w-7">
                                {v.usedByUser.profile ? (
                                  <AvatarImage
                                    src={
                                      v.usedByUser.profile.startsWith("http")
                                        ? v.usedByUser.profile
                                        : `/${v.usedByUser.profile}`
                                    }
                                    alt={v.usedByUser.fullName}
                                  />
                                ) : (
                                  <AvatarImage
                                    src=""
                                    alt={v.usedByUser.fullName}
                                  />
                                )}
                                <AvatarFallback>
                                  {initials(v.usedByUser.fullName)}
                                </AvatarFallback>
                              </Avatar>
                              <span className="text-sm text-slate-700 break-words">
                                {v.usedByUser.fullName}
                              </span>
                            </>
                          ) : (
                            <span className="text-sm text-muted-foreground">
                              Unused
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openDetail(v.id)}
                            className="border-2"
                          >
                            View <ExternalLink className="w-3.5 h-3.5 ml-2" />
                          </Button>
                          {isAdmin && v.editable && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openDetail(v.id)}
                              className="border-2"
                            >
                              <Pencil className="w-4 h-4 mr-2" />
                              Edit
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Empty / Loading states */}
        {isLoading && (
          <Card className="border">
            <CardContent className="p-4">
              <div className="animate-pulse space-y-2">
                <div className="h-5 w-40 rounded bg-muted" />
                <div className="h-4 w-3/4 rounded bg-muted" />
              </div>
            </CardContent>
          </Card>
        )}
        {!isLoading && (data?.data.length ?? 0) === 0 && (
          <Card className="border">
            <CardContent className="p-6 text-center text-muted-foreground">
              No vouchers found.
            </CardContent>
          </Card>
        )}

        {/* Pagination */}
        {!!data?.meta && data.meta.pageCount > 1 && (
          <div className="mt-2 flex flex-col items-center gap-3">
            <div className="flex flex-wrap items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setParam("page", String(Math.max(1, page - 1)))}
                disabled={isLoading || page <= 1}
                className="h-9"
              >
                <ChevronLeft className="w-4 h-4 mr-1" /> Prev
              </Button>

              {Array.from({ length: data.meta.pageCount })
                .map((_, i) => i + 1)
                .filter(
                  (p) =>
                    p === 1 ||
                    p === data.meta.pageCount ||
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
                      onClick={() => setParam("page", String(p))}
                      disabled={isLoading}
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
                  setParam(
                    "page",
                    String(Math.min(data.meta.pageCount, page + 1))
                  )
                }
                disabled={isLoading || page >= data.meta.pageCount}
                className="h-9"
              >
                Next <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
            <div className="text-xs text-muted-foreground">
              {data.meta.total} total • Page {data.meta.page} of{" "}
              {data.meta.pageCount}
            </div>
          </div>
        )}
      </div>

      {/* Create modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <div className="rounded-md bg-primary/10 p-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
              </div>
              <div>
                <DialogTitle>Create Voucher</DialogTitle>
                <DialogDescription>
                  The code will be generated automatically. Set the price and
                  expiry date below.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="rounded-lg border bg-slate-50 p-3 text-sm">
              <div className="text-slate-700">
                Default price set as <strong>$25</strong>.
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label>Price (USD)</Label>
                <Input
                  type="number"
                  min={0}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Expiry Date</Label>
                <Input
                  type="date"
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={onCreate} disabled={createSaving}>
              {createSaving ? "Creating…" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail/Edit modal */}
      <Dialog
        open={detailOpen}
        onOpenChange={(o) => {
          setDetailOpen(o);
          if (!o) setActiveVoucher(null);
        }}
      >
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <div className="rounded-md bg-primary/10 p-2">
                <TicketPercent className="w-5 h-5 text-primary" />
              </div>
              <div>
                <DialogTitle>Voucher Details</DialogTitle>
                <DialogDescription>
                  View details and, if unused, update price & expiry.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {activeVoucher ? (
            <div className="grid gap-5">
              <div className="rounded-lg border p-3 bg-gradient-to-br from-white to-slate-50">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="font-mono text-sm px-2 py-1 rounded bg-slate-100 border break-all">
                    {activeVoucher.code}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(() => {
                      const s = statusBadge(activeVoucher);
                      const Icon = s.icon;
                      return (
                        <span
                          className={[
                            "inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs border",
                            s.color,
                          ].join(" ")}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {s.label}
                        </span>
                      );
                    })()}
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs border bg-slate-50">
                      <CalendarDays className="w-3.5 h-3.5" />
                      {activeVoucher.createdAt
                        ? new Date(activeVoucher.createdAt).toLocaleString()
                        : "—"}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs border bg-slate-50">
                      <Clock className="w-3.5 h-3.5" />
                      {activeVoucher.expiresAt
                        ? new Date(activeVoucher.expiresAt).toLocaleDateString()
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border p-3">
                <div className="text-xs text-muted-foreground mb-1">Usage</div>
                {activeVoucher.usedByUser ? (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar className="h-8 w-8 shrink-0">
                        {activeVoucher.usedByUser.profile ? (
                          <AvatarImage
                            src={
                              activeVoucher.usedByUser.profile.startsWith(
                                "http"
                              )
                                ? activeVoucher.usedByUser.profile
                                : `/${activeVoucher.usedByUser.profile}`
                            }
                            alt={activeVoucher.usedByUser.fullName}
                          />
                        ) : (
                          <AvatarImage
                            src=""
                            alt={activeVoucher.usedByUser.fullName}
                          />
                        )}
                        <AvatarFallback>
                          {initials(activeVoucher.usedByUser.fullName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="text-sm font-medium break-words">
                          {activeVoucher.usedByUser.fullName}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Used at:{" "}
                          {activeVoucher.usedAt
                            ? new Date(activeVoucher.usedAt).toLocaleString()
                            : "—"}
                        </div>
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className="bg-red-50 text-red-700 border-red-200"
                    >
                      Used
                    </Badge>
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground">Unused</div>
                )}
              </div>

              {activeVoucher.editable ? (
                <div className="rounded-lg border p-3 bg-slate-50/60">
                  <div className="flex items-center gap-2 mb-3">
                    <Pencil className="w-4 h-4 text-slate-700" />
                    <div className="text-sm font-medium">
                      Edit (unused only)
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="grid gap-1.5">
                      <Label>Price (USD)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Expiry Date</Label>
                      <Input
                        type="date"
                        value={editExpiry}
                        onChange={(e) => setEditExpiry(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border p-3 bg-amber-50/70 text-amber-800 text-sm">
                  This voucher has been used and can no longer be edited.
                </div>
              )}
            </div>
          ) : (
            <div className="py-6 text-center text-muted-foreground">
              Loading…
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailOpen(false)}>
              Close
            </Button>
            {isAdmin && activeVoucher?.editable && (
              <Button onClick={onSaveDetail}>Save</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
