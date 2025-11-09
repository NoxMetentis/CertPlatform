"use client";

import { NumberedPagination } from "@/components/pagination/numbered";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Ban,
  Building2,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Globe2,
  IdCard,
  LayoutList,
  Mail,
  Pencil,
  Phone,
  Search,
  Shield,
  Table as TableIcon,
  UserPlus,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { startTransition, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";

/* ---------------------------- Types ---------------------------- */

type Row = {
  id: number;
  user_type: number;
  username: string;
  full_name: string;
  email: string;
  company: string;
  country: string;
  mobile: string;
  role: string;
  profile: string | null;
  status: number;
  date: string | null;
};
type Meta = {
  page: number;
  size: number;
  total: number;
  pageCount: number;
  q: string;
  pageSizes: number[];
};
type ListResponse = { data: Row[]; meta: Meta };

type Full = {
  id: number;
  user_type: number;
  salutation: string | null;
  username: string;
  full_name: string;
  mobile: string;
  email: string;
  company: string;
  country: string;
  department: string;
  designation: string;
  telephone: string | null;
  address: string;
  zip: string | null;
  role: string;
  scale: string | null;
  prodexp: string | null;
  email_code: string | null;
  type: number;
  type_2: string;
  profile: string;
  date: string | null;
  status: number;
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
function resolveProfileSrc(path?: string | null) {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return path.startsWith("/") ? path : `/${path}`;
}
function statusBadge(status?: number | null) {
  if (status === 1) {
    return {
      label: "Active",
      className: "bg-green-50 text-green-700 border-green-200",
      Icon: CheckCircle2,
    };
  }
  return {
    label: "Inactive",
    className: "bg-red-50 text-red-700 border-red-200",
    Icon: XCircle,
  };
}
function fmtDate(d?: string | null) {
  if (!d) return "—";
  const dd = new Date(d);
  if (Number.isNaN(dd.getTime())) return "—";
  return dd.toLocaleString();
}

/* ---------------------------- Page ---------------------------- */

export default function UsersPage() {
  const router = useRouter();
  const sp = useSearchParams();

  const page = Number(sp.get("page") || 1);
  const size = Number(sp.get("size") || 10);
  const view: "table" | "cards" =
    (sp.get("view") as "table" | "cards") || "cards";

  const setParam = (k: string, v: string) => {
    const u = new URLSearchParams(sp.toString());
    if (!v || (k === "view" && v === "cards")) u.delete(k);
    else u.set(k, v);
    if (k !== "page") u.set("page", "1");
    router.replace(`?${u.toString()}`);
  };
  const setView = (next: "table" | "cards") => setParam("view", next);

  // Search
  const [q, setQ] = useState(() => sp.get("q") || "");
  const qInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const urlQ = sp.get("q") || "";
    if (document.activeElement !== qInputRef.current && urlQ !== q) {
      setQ(urlQ);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp]);
  useEffect(() => {
    const tmr = setTimeout(() => {
      const u = new URLSearchParams(window.location.search);
      if (q) u.set("q", q);
      else u.delete("q");
      u.set("page", "1");
      startTransition(() => {
        router.replace(`?${u.toString()}`, { scroll: false });
      });
    }, 300);
    return () => clearTimeout(tmr);
  }, [q, router]);

  const params = new URLSearchParams(sp.toString());
  const apiUrl = `/api/users?${params.toString()}`;
  const { data, isLoading, mutate } = useSWR<ListResponse>(apiUrl, fetcher);
  const rows = data?.data ?? [];

  /* ------------------------ View modal ------------------------ */

  const [viewOpen, setViewOpen] = useState(false);
  const [activeView, setActiveView] = useState<Full | null>(null);

  const openView = async (id: number) => {
    setActiveView(null);
    setViewOpen(true);
    try {
      const res = await fetch(`/api/users/${id}`);
      const json = await res.json();
      if (!res.ok || !json?.ok || !json?.user) {
        toast.error(json?.error || "Failed to fetch user.");
        setViewOpen(false);
        return;
      }
      setActiveView({ ...json.user, date: json.user.date ?? null });
    } catch (e: any) {
      toast.error(e?.message || "Failed to fetch user.");
      setViewOpen(false);
    }
  };

  /* ------------------------ Status toggle ------------------------ */

  const onToggleStatus = async (u: Row) => {
    const newStatus = u.status === 1 ? 0 : 1;
    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        toast.error(json?.error || "Failed to change status.");
      } else {
        toast.success(newStatus === 1 ? "User enabled." : "User disabled.");
        mutate();
      }
    } catch (e: any) {
      toast.error(e?.message || "Failed to change status.");
    }
  };

  /* ------------------------ Render ------------------------ */

  return (
    <div className="min-h-screen pt-4">
      <div className="container mx-auto px-4 sm:px-6">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-2xl font-bold tracking-tight">Users</h1>
            <div className="hidden sm:flex rounded-lg border bg-background p-1 ml-3">
              <Button
                variant={view === "table" ? "default" : "ghost"}
                size="sm"
                className="gap-1"
                onClick={() => setView("table")}
              >
                <TableIcon className="h-4 w-4" />
                Table
              </Button>
              <Button
                variant={view === "cards" ? "default" : "ghost"}
                size="sm"
                className="gap-1"
                onClick={() => setView("cards")}
              >
                <LayoutList className="h-4 w-4" />
                Cards
              </Button>
            </div>
          </div>

          <Button asChild>
            <Link href="/dashboard/users/new">
              <UserPlus className="w-4 h-4 mr-2" />
              Add User
            </Link>
          </Button>
        </div>

        {/* Controls */}
        <Card className="shadow-sm mb-5">
          <CardContent className="p-3 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-10 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                ref={qInputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search name, email, username, company, country…"
                className="pl-9 h-9 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <select
                value={String(size)}
                onChange={(e) => setParam("size", e.target.value)}
                className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-background"
              >
                {(data?.meta?.pageSizes ?? [10, 20, 50, 100]).map((s) => (
                  <option key={s} value={s}>
                    {s} / page
                  </option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Loading */}
        {isLoading && (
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
        {!isLoading && rows.length === 0 && (
          <Card className="border">
            <CardContent className="p-6 text-center text-muted-foreground">
              No users found.
            </CardContent>
          </Card>
        )}

        {/* TABLE VIEW */}
        {!isLoading && rows.length > 0 && view === "table" && (
          <Card className="overflow-hidden border shadow-sm">
            <CardContent className="p-0">
              <div className="relative overflow-auto">
                <Table className="min-w-[980px]">
                  <TableHeader className="sticky top-0 z-10 bg-muted/40 backdrop-blur">
                    <TableRow>
                      <TableHead className="w-[240px]">User</TableHead>
                      <TableHead className="w-[200px]">
                        Username / Email
                      </TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Country</TableHead>
                      <TableHead className="w-[180px]">Joined</TableHead>
                      <TableHead className="w-[120px]">Status</TableHead>
                      <TableHead className="w-[240px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((u, idx) => {
                      const s = statusBadge(u.status);
                      const src = resolveProfileSrc(u.profile);
                      return (
                        <TableRow
                          key={u.id}
                          className={
                            idx % 2 === 0 ? "bg-background" : "bg-muted/10"
                          }
                        >
                          <TableCell className="align-middle">
                            <div className="flex items-center gap-3 min-w-0">
                              <Avatar className="h-9 w-9">
                                {src ? (
                                  <AvatarImage src={src} alt={u.full_name} />
                                ) : (
                                  <AvatarImage src="" alt={u.full_name} />
                                )}
                                <AvatarFallback>
                                  {initials(u.full_name)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <div className="font-medium truncate">
                                  {u.full_name}
                                </div>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="align-middle">
                            <div className="text-sm">
                              <div className="font-mono text-xs">
                                {u.username}
                              </div>
                              <div className="text-xs text-muted-foreground truncate">
                                {u.email}
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="align-middle">
                            {u.company || "—"}
                          </TableCell>

                          <TableCell className="align-middle">
                            {u.country || "—"}
                          </TableCell>

                          <TableCell className="align-middle">
                            {fmtDate(u.date)}
                          </TableCell>

                          <TableCell className="align-middle">
                            <Badge
                              variant="outline"
                              className={s.className}
                              title={s.label}
                            >
                              {s.label}
                            </Badge>
                          </TableCell>

                          <TableCell className="align-middle text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openView(u.id)}
                                className="gap-1"
                              >
                                View <ExternalLink className="w-3.5 h-3.5" />
                              </Button>

                              <Button asChild variant="outline" size="sm">
                                <Link
                                  className="gap-1 inline-flex"
                                  href={`/dashboard/users/${u.id}/edit`}
                                >
                                  <Pencil className="w-4 h-4" />
                                  Edit
                                </Link>
                              </Button>

                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant={
                                      u.status === 1 ? "destructive" : "outline"
                                    }
                                    size="sm"
                                  >
                                    {u.status === 1 ? (
                                      <>
                                        <Ban className="w-4 h-4 mr-1" />
                                        Disable
                                      </>
                                    ) : (
                                      <>
                                        <CheckCircle2 className="w-4 h-4 mr-1" />
                                        Enable
                                      </>
                                    )}
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>
                                      {u.status === 1
                                        ? "Disable user?"
                                        : "Enable user?"}
                                    </AlertDialogTitle>
                                    <AlertDialogDescription>
                                      {u.status === 1
                                        ? "The user will be unable to sign in until re-enabled."
                                        : "The user will be able to sign in again."}
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>
                                      Cancel
                                    </AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => onToggleStatus(u)}
                                    >
                                      Confirm
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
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

        {/* CARDS VIEW */}
        {!isLoading && rows.length > 0 && view === "cards" && (
          <div className="space-y-3">
            {rows.map((u) => {
              const s = statusBadge(u.status);
              const src = resolveProfileSrc(u.profile);
              return (
                <Card
                  key={u.id}
                  className="border bg-white/80 dark:bg-slate-950/70 backdrop-blur-sm hover:shadow-lg transition"
                >
                  <CardContent className="p-4">
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="h-10 w-10">
                            {src ? (
                              <AvatarImage src={src} alt={u.full_name} />
                            ) : (
                              <AvatarImage src="" alt={u.full_name} />
                            )}
                            <AvatarFallback>
                              {initials(u.full_name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="font-semibold text-lg">
                              {u.full_name}
                            </div>
                            <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-3">
                              <span className="inline-flex items-center gap-1">
                                <IdCard className="w-3.5 h-3.5" /> {u.username}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Mail className="w-3.5 h-3.5" /> {u.email}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs border bg-slate-50">
                            <Shield className="w-3.5 h-3.5" />
                            {u.role || "user"}
                          </span>
                          <span
                            className={[
                              "inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs border",
                              s.className,
                            ].join(" ")}
                            title={s.label}
                          >
                            <s.Icon className="w-3.5 h-3.5" />
                            {s.label}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs border bg-slate-50">
                            <CalendarClock className="w-3.5 h-3.5" />
                            Joined {fmtDate(u.date)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="text-sm text-muted-foreground flex flex-wrap items-center gap-4">
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-4 h-4" />
                            {u.company || "—"}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Globe2 className="w-4 h-4" />
                            {u.country || "—"}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-4 h-4" />
                            {u.mobile || "—"}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openView(u.id)}
                            className="border-2"
                          >
                            View <ExternalLink className="w-3.5 h-3.5 ml-2" />
                          </Button>

                          <Button asChild variant="outline" size="sm">
                            <Link
                              className="border-2 inline-flex gap-1"
                              href={`/dashboard/users/${u.id}/edit`}
                            >
                              <Pencil className="w-4 h-4" />
                              Edit
                            </Link>
                          </Button>

                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant={
                                  u.status === 1 ? "destructive" : "outline"
                                }
                                size="sm"
                              >
                                {u.status === 1 ? (
                                  <>
                                    <Ban className="w-4 h-4 mr-2" />
                                    Disable
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-4 h-4 mr-2" />
                                    Enable
                                  </>
                                )}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>
                                  {u.status === 1
                                    ? "Disable user?"
                                    : "Enable user?"}
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  {u.status === 1
                                    ? "The user will be unable to sign in until re-enabled."
                                    : "The user will be able to sign in again."}
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => onToggleStatus(u)}
                                >
                                  Confirm
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!!data?.meta && (
          <NumberedPagination
            page={data.meta.page}
            pageCount={data.meta.pageCount}
            total={data.meta.total}
            disabled={isLoading}
            onGo={(p) => setParam("page", String(p))}
          />
        )}
      </div>

      {/* View Dialog (pretty) */}
      <Dialog
        open={viewOpen}
        onOpenChange={(o) => {
          setViewOpen(o);
          if (!o) setActiveView(null);
        }}
      >
        <DialogTitle className="hidden">View User</DialogTitle>
        <DialogContent className="w-[95vw] max-w-[720px] max-h-[85vh] p-0 overflow-hidden flex flex-col">
          {/* hero */}
          <div className="relative bg-gradient-to-r from-sky-200 via-blue-100 to-indigo-200 h-24 shrink-0">
            <div className="absolute -bottom-7 left-5 flex items-end gap-3">
              <Avatar className="h-14 w-14 ring-4 ring-background shadow-lg">
                {activeView?.profile ? (
                  <AvatarImage
                    src={resolveProfileSrc(activeView.profile)}
                    alt={activeView.full_name}
                  />
                ) : null}
                <AvatarFallback className="text-base">
                  {initials(activeView?.full_name)}
                </AvatarFallback>
              </Avatar>

              <div className="pb-1.5">
                <div className="text-black font-semibold leading-tight break-words">
                  {activeView?.full_name || "—"}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge
                    variant="secondary"
                    className="bg-white/90 text-slate-900 shadow-sm"
                  >
                    {(activeView?.role || "user").toUpperCase()}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={`backdrop-blur border-white/40 text-white/95 ${
                      (activeView?.status ?? 1) === 1
                        ? "bg-emerald-500/90"
                        : "bg-rose-500/90"
                    }`}
                  >
                    {(activeView?.status ?? 1) === 1 ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </div>
            </div>
          </div>

          {/* body */}
          <div className="pt-10 flex-1 overflow-auto">
            {!activeView ? (
              <div className="py-10 text-center text-muted-foreground">
                Loading…
              </div>
            ) : (
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <InfoCard title="Personal">
                  <DetailsRow
                    label="Salutation"
                    value={activeView.salutation || "—"}
                  />
                  <DetailsRow label="Mobile" value={activeView.mobile || "—"} />
                  <DetailsRow
                    label="Telephone"
                    value={activeView.telephone || "—"}
                  />
                  <DetailsRow
                    label="Status"
                    value={
                      (activeView.status ?? 1) === 1 ? "Active" : "Inactive"
                    }
                  />
                </InfoCard>

                <InfoCard title="Account">
                  <DetailsRow label="Email" value={activeView.email || "—"} />
                  <DetailsRow
                    label="Username"
                    value={activeView.username || "—"}
                  />
                  <DetailsRow label="Joined" value={fmtDate(activeView.date)} />
                  <DetailsRow
                    label="App Role"
                    value={activeView.role || "user"}
                  />
                </InfoCard>

                <InfoCard title="Organization" className="md:col-span-2">
                  <DetailsRow
                    label="ATP/ATeP Name"
                    value={activeView.company || "—"}
                  />
                  <DetailsRow
                    label="Department"
                    value={activeView.department || "—"}
                  />
                  <DetailsRow
                    label="Designation"
                    value={activeView.designation || "—"}
                  />
                  <DetailsRow
                    label="Country"
                    value={activeView.country || "—"}
                  />
                  <DetailsRow
                    label="Org Strength"
                    value={activeView.scale || "—"}
                  />
                  <DetailsRow
                    label="Role in Org"
                    value={activeView.type_2 || "—"}
                  />
                  <DetailsRow
                    label="IPv6 Experience"
                    value={activeView.prodexp || "—"}
                  />
                  <DetailsRow
                    label="Address"
                    value={activeView.address || "—"}
                  />
                  <DetailsRow label="Zip" value={activeView.zip || "—"} />
                </InfoCard>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3 border-t flex items-center justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setViewOpen(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* -------------- Small helpers --------------- */

function InfoCard({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={`shadow-sm ${className || ""}`}>
      <CardContent className="p-4">
        <div className="mb-2 font-medium">{title}</div>
        {children}
      </CardContent>
    </Card>
  );
}
function DetailsRow({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-sm font-medium text-right break-words max-w-[70%]">
        {String(value)}
      </span>
    </div>
  );
}
