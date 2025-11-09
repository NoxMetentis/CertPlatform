"use client";

import { NumberedPagination } from "@/components/pagination/numbered";
import { TableCardToggle } from "@/components/table-card-toggle";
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
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Ban,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe2,
  IdCard,
  Mail,
  Pencil,
  Phone,
  Search,
  Shield,
  UserPlus,
  XCircle,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { startTransition, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/* ---------------------------- Types ---------------------------- */

type Row = {
  id: number;
  user_type: number;
  username: string;
  full_name: string;
  email: string;
  mobile: string;
  role: string;
  profile: string | null;
  company: string; // institute name lives here (users.company)
  country: string;
  status: number; // 1 active / 0 inactive
  // date is omitted by API on purpose
  // If/when you add the institutes join on backend, you can extend here.
};

type Meta = {
  page: number;
  size: number;
  total: number;
  pageCount: number;
  q: string;
  status?: string | null;
  pageSizes: number[];
};

type ListResponse = { ok: boolean; data: Row[]; meta: Meta };

type Full = Row & {
  department?: string;
  designation?: string;
  address?: string;
  zip?: string | null;
  salutation?: string | null;
  scale?: string | null;
  prodexp?: string | null;
  type?: number;
  type_2?: string;
  profile: string;
  date?: string | null;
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

/* ---------------------------- Page ---------------------------- */

export default function AtpAtepPage() {
  const router = useRouter();
  const sp = useSearchParams();

  // Default to CARDS view
  const view: "table" | "cards" =
    ((sp.get("view") as "table" | "cards") || "cards") ?? "cards";
  const page = Number(sp.get("page") || 1);
  const size = Number(sp.get("size") || 10);
  const status = sp.get("status") || "all";

  const setParam = (k: string, v: string) => {
    const u = new URLSearchParams(sp.toString());
    if (
      !v ||
      (k === "view" && v === "cards") ||
      (k === "status" && v === "all")
    )
      u.delete(k);
    else u.set(k, v);
    if (k !== "page") u.set("page", "1");
    router.replace(`?${u.toString()}`);
  };

  const setView = (next: "table" | "cards") => setParam("view", next);

  // search (debounced)
  const [q, setQ] = useState(() => sp.get("q") || "");
  const qInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const urlQ = sp.get("q") || "";
    if (document.activeElement !== qInputRef.current && urlQ !== q) setQ(urlQ);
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
  const apiUrl = `/api/atp-atep?${params.toString()}`;
  const { data, isLoading, mutate } = useSWR<ListResponse>(apiUrl, fetcher);
  const rows = data?.data ?? [];

  /* ------------------------ Create modal ------------------------ */

  const [createOpen, setCreateOpen] = useState(false);
  const [createSaving, setCreateSaving] = useState(false);
  const [create, setCreate] = useState({
    username: "",
    password: "",
    email: "",
    full_name: "",
    mobile: "",
    company: "",
    country: "",
    department: "",
    designation: "",
    telephone: "",
    address: "",
    zip: "",
    role: "atp",
    scale: "",
    prodexp: "",
    type: 0,
    type_2: "",
    profile: "images/profile/dpic.jpg",
    status: 1 as 0 | 1,
    salutation: "" as string | null,
  });

  const onCreate = async () => {
    if (
      !create.username ||
      !create.email ||
      !create.password ||
      !create.company
    ) {
      toast.error("Please fill username, email, password and institute name.");
      return;
    }
    if (create.password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }

    setCreateSaving(true);
    try {
      const payload = {
        username: create.username.trim(),
        password: create.password,
        email: create.email.trim(),
        full_name: create.full_name.trim(),
        mobile: create.mobile.trim(),
        company: create.company.trim(), // institute name
        country: create.country.trim(),
        department: create.department.trim(),
        designation: create.designation.trim(),
        telephone: create.telephone.trim() || null,
        address: create.address.trim(),
        zip: create.zip.trim() || null,
        role: create.role.trim() || "atp",
        scale: create.scale.trim() || null,
        prodexp: create.prodexp.trim() || null,
        type: Number(create.type || 0),
        type_2: create.type_2.trim(),
        profile: create.profile || "images/profile/dpic.jpg",
        status: Number(create.status || 1),
        salutation: create.salutation?.trim() || null,
      };

      const res = await fetch("/api/atp-atep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        toast.error(json?.error || "Failed to create ATP/ATeP.");
      } else {
        toast.success("ATP/ATeP created.");
        setCreateOpen(false);
        // reset some fields
        setCreate((v) => ({
          ...v,
          username: "",
          password: "",
          email: "",
          full_name: "",
          mobile: "",
          company: "",
          address: "",
          zip: "",
        }));
        mutate();
      }
    } catch (e: any) {
      toast.error(e?.message || "Failed to create ATP/ATeP.");
    } finally {
      setCreateSaving(false);
    }
  };

  /* ------------------------ View modal ------------------------ */

  const [viewOpen, setViewOpen] = useState(false);
  const [activeView, setActiveView] = useState<Full | null>(null);

  const openView = async (id: number) => {
    setActiveView(null);
    setViewOpen(true);
    try {
      const res = await fetch(`/api/atp-atep/${id}`);
      const json = await res.json();
      if (!res.ok || !json?.ok || !json?.user) {
        toast.error(json?.error || "Failed to fetch organization.");
        setViewOpen(false);
        return;
      }
      setActiveView(json.user as Full);
    } catch (e: any) {
      toast.error(e?.message || "Failed to fetch organization.");
      setViewOpen(false);
    }
  };

  /* ------------------------ Edit modal ------------------------ */

  const [editOpen, setEditOpen] = useState(false);
  const [activeEditId, setActiveEditId] = useState<number | null>(null);
  const [edit, setEdit] = useState({
    // institute-focused
    company: "",
    scale: "",
    status: 1 as 0 | 1,
    country: "",
    address: "",
    // contact bits
    username: "",
    email: "",
    full_name: "",
    mobile: "",
    salutation: "" as string | null,
    department: "",
    designation: "",
    zip: "",
    type_2: "",
    prodexp: "",
  });

  const openEdit = async (id: number) => {
    setActiveEditId(id);
    setEditOpen(true);
    try {
      const res = await fetch(`/api/atp-atep/${id}`);
      const json = await res.json();
      if (!res.ok || !json?.ok || !json?.user) {
        toast.error(json?.error || "Failed to fetch organization.");
        setEditOpen(false);
        return;
      }
      const u: Full = json.user;

      setEdit({
        company: u.company || "",
        scale: u.scale || "",
        status: (u.status as 0 | 1) ?? 1,
        country: u.country || "",
        address: u.address || "",
        username: u.username || "",
        email: u.email || "",
        full_name: u.full_name || "",
        mobile: u.mobile || "",
        salutation: u.salutation || "",
        department: u.department || "",
        designation: u.designation || "",
        zip: u.zip || "",
        type_2: u.type_2 || "",
        prodexp: u.prodexp || "",
      });
    } catch (e: any) {
      toast.error(e?.message || "Failed to fetch organization.");
      setEditOpen(false);
    }
  };

  const onSaveEdit = async () => {
    if (!activeEditId) return;

    const norm = (s?: string | null) => (s != null ? s.toString().trim() : s);

    const payload = {
      // users table (company-focused)
      company: norm(edit.company) || undefined,
      scale: norm(edit.scale) || null,
      status: edit.status,
      country: norm(edit.country) || undefined,
      address: norm(edit.address) || undefined,

      // contact/person bits
      username: norm(edit.username) || undefined,
      email: norm(edit.email) || undefined,
      full_name: norm(edit.full_name) || undefined,
      mobile: norm(edit.mobile) || undefined,
      salutation: norm(edit.salutation) || null,
      department: norm(edit.department) || undefined,
      designation: norm(edit.designation) || undefined,
      zip: norm(edit.zip) || null,
      type_2: norm(edit.type_2) || undefined,
      prodexp: norm(edit.prodexp) || null,
    };

    const clean = Object.fromEntries(
      Object.entries(payload).filter(([, v]) => v !== undefined)
    );

    try {
      const res = await fetch(`/api/atp-atep/${activeEditId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(clean),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        const details = (json?.details && JSON.stringify(json.details)) || "";
        toast.error(
          (json?.error || "Update failed.") + (details ? ` ${details}` : "")
        );
      } else {
        toast.success("ATP/ATeP updated.");
        setEditOpen(false);
        setActiveEditId(null);
        mutate();
      }
    } catch (e: any) {
      toast.error(e?.message || "Update failed.");
    }
  };

  const onToggleStatus = async (r: Row) => {
    const next = r.status === 1 ? 0 : 1;
    try {
      const res = await fetch(`/api/atp-atep/${r.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        toast.error(json?.error || "Failed to change status.");
      } else {
        toast.success(next === 1 ? "Enabled." : "Disabled.");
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
        <div className="mb-6 flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">ATP / ATeP</h1>

            {/* View Toggle (shared component) */}
            <TableCardToggle
              value={view}
              onChange={setView}
              className="hidden sm:flex"
              compact
            />
          </div>

          {/* Add new ATP/ATeP */}
          <Button onClick={() => setCreateOpen(true)}>
            <UserPlus className="w-4 h-4 mr-2" />
            Add ATP/ATeP
          </Button>
        </div>

        {/* Controls */}
        <Card className="shadow-sm mb-5">
          <CardContent className="p-3 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                ref={qInputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search institute, contact, email, username, country…"
                className="pl-9 h-9 text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <select
                className="w-full h-9 rounded-md border px-3 text-sm bg-background"
                value={status}
                onChange={(e) => setParam("status", e.target.value)}
              >
                <option value="all">All Status</option>
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </select>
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

            {/* Mobile: compact toggle */}
            <div className="md:col-span-12 sm:hidden">
              <TableCardToggle
                value={view}
                onChange={setView}
                className="w-full"
                compact
              />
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
              No ATP/ATeP found.
            </CardContent>
          </Card>
        )}

        {/* TABLE VIEW (same look as Users) */}
        {!isLoading && rows.length > 0 && view === "table" && (
          <Card className="overflow-hidden border shadow-sm">
            <CardContent className="p-0">
              <div className="relative overflow-auto">
                <Table className="min-w-[980px]">
                  <TableHeader className="sticky top-0 z-10 bg-muted/40 backdrop-blur">
                    <TableRow>
                      <TableHead className="w-[280px]">Institute</TableHead>
                      <TableHead className="w-[240px]">Contact</TableHead>
                      <TableHead>Country</TableHead>
                      <TableHead className="w-[120px]">Status</TableHead>
                      <TableHead className="w-[220px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r, idx) => {
                      const s = statusBadge(r.status);
                      const src = resolveProfileSrc(r.profile);
                      return (
                        <TableRow
                          key={r.id}
                          className={
                            idx % 2 === 0 ? "bg-background" : "bg-muted/10"
                          }
                        >
                          <TableCell className="align-middle">
                            <div className="flex items-center gap-3 min-w-0">
                              <Avatar className="h-9 w-9">
                                {src ? (
                                  <AvatarImage src={src} alt={r.company} />
                                ) : (
                                  <AvatarImage src="" alt={r.company} />
                                )}
                                <AvatarFallback>
                                  {initials(r.company)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <div className="font-medium truncate">
                                  {r.company}
                                </div>
                                <div className="text-xs text-muted-foreground truncate">
                                  {r.role || "atp"}
                                </div>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="align-middle">
                            <div className="text-sm">
                              <div className="font-medium truncate">
                                {r.full_name || "—"}
                              </div>
                              <div className="text-xs text-muted-foreground truncate">
                                <Mail className="inline w-3.5 h-3.5 mr-1" />
                                {r.email}
                              </div>
                              <div className="text-xs text-muted-foreground truncate mt-0.5">
                                <Phone className="inline w-3.5 h-3.5 mr-1" />
                                {r.mobile || "—"}
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="align-middle">
                            {r.country || "—"}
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
                                onClick={() => openView(r.id)}
                                className="gap-1"
                              >
                                View <ExternalLink className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openEdit(r.id)}
                                className="gap-1"
                              >
                                <Pencil className="w-4 h-4" />
                                Edit
                              </Button>

                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant={
                                      r.status === 1 ? "destructive" : "outline"
                                    }
                                    size="sm"
                                  >
                                    {r.status === 1 ? (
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
                                      {r.status === 1
                                        ? "Disable ATP/ATeP?"
                                        : "Enable ATP/ATeP?"}
                                    </AlertDialogTitle>
                                    <AlertDialogDescription>
                                      The status will be applied to this
                                      ATP/ATeP.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>
                                      Cancel
                                    </AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => onToggleStatus(r)}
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

        {/* CARDS VIEW (default) */}
        {!isLoading && rows.length > 0 && view === "cards" && (
          <div className="space-y-3">
            {rows.map((r) => {
              const s = statusBadge(r.status);
              const src = resolveProfileSrc(r.profile);
              return (
                <Card
                  key={r.id}
                  className="border bg-white/80 dark:bg-slate-950/70 backdrop-blur-sm hover:shadow-lg transition"
                >
                  <CardContent className="p-4">
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="h-10 w-10">
                            {src ? (
                              <AvatarImage src={src} alt={r.company} />
                            ) : (
                              <AvatarImage src="" alt={r.company} />
                            )}
                            <AvatarFallback>
                              {initials(r.company)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="font-semibold text-lg truncate">
                              {r.company}
                            </div>
                            <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-3">
                              <span className="inline-flex items-center gap-1">
                                <IdCard className="w-3.5 h-3.5" /> {r.username}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Mail className="w-3.5 h-3.5" /> {r.email}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs border bg-slate-50">
                            <Shield className="w-3.5 h-3.5" />
                            {r.role || "atp"}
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
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="text-sm text-muted-foreground flex flex-wrap items-center gap-4">
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-4 h-4" />
                            {r.company || "—"}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Globe2 className="w-4 h-4" />
                            {r.country || "—"}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-4 h-4" />
                            {r.mobile || "—"}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openView(r.id)}
                            className="border-2"
                          >
                            View <ExternalLink className="w-3.5 h-3.5 ml-2" />
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEdit(r.id)}
                            className="border-2"
                          >
                            <Pencil className="w-4 h-4 mr-2" />
                            Edit
                          </Button>

                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant={
                                  r.status === 1 ? "destructive" : "outline"
                                }
                                size="sm"
                              >
                                {r.status === 1 ? (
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
                                  {r.status === 1
                                    ? "Disable ATP/ATeP?"
                                    : "Enable ATP/ATeP?"}
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  The status will be applied to this ATP/ATeP.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => onToggleStatus(r)}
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

      {/* View Dialog (pretty, same as Users) */}
      <Dialog
        open={viewOpen}
        onOpenChange={(o) => {
          setViewOpen(o);
          if (!o) setActiveView(null);
        }}
      >
        <DialogTitle className="hidden">View Organization</DialogTitle>
        <DialogContent className="w-[95vw] max-w-[720px] max-h-[85vh] p-0 overflow-hidden flex flex-col">
          {/* hero */}
          <div className="relative bg-gradient-to-r from-sky-200 via-blue-100 to-indigo-200 h-24 shrink-0">
            <div className="absolute -bottom-7 left-5 flex items-end gap-3">
              <Avatar className="h-14 w-14 ring-4 ring-background shadow-lg">
                {activeView?.profile ? (
                  <AvatarImage
                    src={resolveProfileSrc(activeView.profile)}
                    alt={activeView.company}
                  />
                ) : null}
                <AvatarFallback className="text-base">
                  {initials(activeView?.company)}
                </AvatarFallback>
              </Avatar>

              <div className="pb-1.5">
                <div className="text-black font-semibold leading-tight break-words">
                  {activeView?.company || "—"}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge
                    variant="secondary"
                    className="bg-white/90 text-slate-900 shadow-sm"
                  >
                    {(activeView?.role || "atp").toUpperCase()}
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
              <>
                <div className="px-6">
                  <div className="mb-3 flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                    <span className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1">
                      <IdCard className="h-4 w-4 text-muted-foreground" />
                      {activeView.username}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      {activeView.email || "—"}
                    </span>
                    {(activeView.full_name || activeView.mobile) && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        {activeView.full_name
                          ? `${activeView.full_name} · `
                          : ""}
                        {activeView.mobile || "—"}
                      </span>
                    )}
                  </div>
                </div>

                <Separator />

                <Tabs defaultValue="overview" className="px-6 pt-3 pb-6">
                  <TabsList className="grid grid-cols-2 w-full">
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="org">Organization</TabsTrigger>
                  </TabsList>

                  <TabsContent value="overview" className="m-0 mt-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Card className="shadow-sm">
                        <CardContent className="p-4">
                          <div className="mb-2 font-medium">Contact</div>
                          <DetailsRow
                            label="Contact Name"
                            value={activeView.full_name || "—"}
                          />
                          <DetailsRow
                            label="Email"
                            value={activeView.email || "—"}
                          />
                          <DetailsRow
                            label="Mobile"
                            value={activeView.mobile || "—"}
                          />
                          <DetailsRow
                            label="Status"
                            value={
                              (activeView.status ?? 1) === 1
                                ? "Active"
                                : "Inactive"
                            }
                          />
                        </CardContent>
                      </Card>

                      <Card className="shadow-sm">
                        <CardContent className="p-4">
                          <div className="mb-2 font-medium">Account</div>
                          <DetailsRow
                            label="Username"
                            value={activeView.username || "—"}
                          />
                          <DetailsRow
                            label="Role"
                            value={activeView.role || "atp"}
                          />
                          <DetailsRow
                            label="User Type"
                            value={String(activeView.user_type ?? "—")}
                          />
                        </CardContent>
                      </Card>

                      <Card className="md:col-span-2 shadow-sm">
                        <CardContent className="p-4">
                          <div className="mb-2 font-medium">Address</div>
                          <DetailsRow
                            label="Country"
                            value={activeView.country || "—"}
                          />
                          <DetailsRow
                            label="Address"
                            value={activeView.address || "—"}
                          />
                          <DetailsRow
                            label="Zip"
                            value={activeView.zip || "—"}
                          />
                        </CardContent>
                      </Card>
                    </div>
                  </TabsContent>

                  <TabsContent value="org" className="m-0 mt-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Card className="shadow-sm">
                        <CardContent className="p-4">
                          <div className="mb-2 font-medium">Organization</div>
                          <DetailsRow
                            label="Institute Name"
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
                        </CardContent>
                      </Card>

                      <Card className="shadow-sm">
                        <CardContent className="p-4">
                          <div className="mb-2 font-medium">Attributes</div>
                          <DetailsRow
                            label="Company Strength"
                            value={activeView.scale || "—"}
                          />
                          <DetailsRow
                            label="Role in Organization"
                            value={activeView.type_2 || "—"}
                          />
                          <DetailsRow
                            label="IPv6 Experience (yrs)"
                            value={activeView.prodexp || "—"}
                          />
                        </CardContent>
                      </Card>
                    </div>
                  </TabsContent>
                </Tabs>
              </>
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

      {/* Create Dialog (clean, grouped) */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Add ATP/ATeP</DialogTitle>
            <DialogDescription>
              Create a new ATP/ATeP. Required: username, email, password,
              institute name.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Institute */}
            <div className="grid gap-3">
              <SectionLabel>Institute</SectionLabel>
              <Field label="Institute Name">
                <Input
                  value={create.company}
                  onChange={(e) =>
                    setCreate((v) => ({ ...v, company: e.target.value }))
                  }
                />
              </Field>
              <Field label="Country">
                <Input
                  value={create.country}
                  onChange={(e) =>
                    setCreate((v) => ({ ...v, country: e.target.value }))
                  }
                />
              </Field>
              <Field label="Address">
                <Input
                  value={create.address}
                  onChange={(e) =>
                    setCreate((v) => ({ ...v, address: e.target.value }))
                  }
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Zip">
                  <Input
                    value={create.zip}
                    onChange={(e) =>
                      setCreate((v) => ({ ...v, zip: e.target.value }))
                    }
                  />
                </Field>
                <Field label="Status">
                  <select
                    className="h-9 rounded-md border px-3 text-sm bg-background"
                    value={String(create.status)}
                    onChange={(e) =>
                      setCreate((v) => ({
                        ...v,
                        status: Number(e.target.value) as 0 | 1,
                      }))
                    }
                  >
                    <option value="1">Active</option>
                    <option value="0">Inactive</option>
                  </select>
                </Field>
              </div>
            </div>

            {/* Account */}
            <div className="grid gap-3">
              <SectionLabel>Account</SectionLabel>
              <Field label="Username">
                <Input
                  value={create.username}
                  onChange={(e) =>
                    setCreate((v) => ({ ...v, username: e.target.value }))
                  }
                />
              </Field>
              <Field label="Email">
                <Input
                  type="email"
                  value={create.email}
                  onChange={(e) =>
                    setCreate((v) => ({ ...v, email: e.target.value }))
                  }
                />
              </Field>
              <Field label="Password">
                <Input
                  type="password"
                  value={create.password}
                  onChange={(e) =>
                    setCreate((v) => ({ ...v, password: e.target.value }))
                  }
                  placeholder="Min 8 chars"
                />
              </Field>
              <Field label="Contact Name">
                <Input
                  value={create.full_name}
                  onChange={(e) =>
                    setCreate((v) => ({ ...v, full_name: e.target.value }))
                  }
                />
              </Field>
              <Field label="Mobile">
                <Input
                  value={create.mobile}
                  onChange={(e) =>
                    setCreate((v) => ({ ...v, mobile: e.target.value }))
                  }
                />
              </Field>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={onCreate} disabled={createSaving}>
              {createSaving ? "Creating…" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog (refined, grouped like Create) */}
      <Dialog
        open={editOpen}
        onOpenChange={(o) => {
          setEditOpen(o);
          if (!o) setActiveEditId(null);
        }}
      >
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Edit ATP/ATeP</DialogTitle>
            <DialogDescription>
              Update institute and contact details. Leave optional fields blank
              to keep existing values.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Institute */}
            <div className="grid gap-3">
              <SectionLabel>Institute</SectionLabel>
              <Field label="Institute Name">
                <Input
                  value={edit.company}
                  onChange={(e) =>
                    setEdit((v) => ({ ...v, company: e.target.value }))
                  }
                />
              </Field>
              <Field label="Country">
                <Input
                  value={edit.country}
                  onChange={(e) =>
                    setEdit((v) => ({ ...v, country: e.target.value }))
                  }
                />
              </Field>
              <Field label="Address">
                <Input
                  value={edit.address}
                  onChange={(e) =>
                    setEdit((v) => ({ ...v, address: e.target.value }))
                  }
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Zip">
                  <Input
                    value={edit.zip}
                    onChange={(e) =>
                      setEdit((v) => ({ ...v, zip: e.target.value }))
                    }
                  />
                </Field>
                <Field label="Status">
                  <select
                    className="h-9 rounded-md border px-3 text-sm bg-background"
                    value={String(edit.status)}
                    onChange={(e) =>
                      setEdit((v) => ({
                        ...v,
                        status: Number(e.target.value) as 0 | 1,
                      }))
                    }
                  >
                    <option value="1">Active</option>
                    <option value="0">Inactive</option>
                  </select>
                </Field>
              </div>
              <Field label="Company Strength (optional)">
                <Input
                  value={edit.scale || ""}
                  onChange={(e) =>
                    setEdit((v) => ({ ...v, scale: e.target.value }))
                  }
                />
              </Field>
            </div>

            {/* Contact */}
            <div className="grid gap-3">
              <SectionLabel>Contact</SectionLabel>
              <Field label="Username">
                <Input
                  value={edit.username}
                  onChange={(e) =>
                    setEdit((v) => ({ ...v, username: e.target.value }))
                  }
                />
              </Field>
              <Field label="Email">
                <Input
                  type="email"
                  value={edit.email}
                  onChange={(e) =>
                    setEdit((v) => ({ ...v, email: e.target.value }))
                  }
                />
              </Field>
              <Field label="Contact Name">
                <Input
                  value={edit.full_name}
                  onChange={(e) =>
                    setEdit((v) => ({ ...v, full_name: e.target.value }))
                  }
                />
              </Field>
              <Field label="Mobile">
                <Input
                  value={edit.mobile}
                  onChange={(e) =>
                    setEdit((v) => ({ ...v, mobile: e.target.value }))
                  }
                />
              </Field>
              <Field label="Department (optional)">
                <Input
                  value={edit.department}
                  onChange={(e) =>
                    setEdit((v) => ({ ...v, department: e.target.value }))
                  }
                />
              </Field>
              <Field label="Designation (optional)">
                <Input
                  value={edit.designation}
                  onChange={(e) =>
                    setEdit((v) => ({ ...v, designation: e.target.value }))
                  }
                />
              </Field>
              <Field label="Role in Organization (optional)">
                <Input
                  value={edit.type_2}
                  onChange={(e) =>
                    setEdit((v) => ({ ...v, type_2: e.target.value }))
                  }
                />
              </Field>
              <Field label="IPv6 Experience (yrs)">
                <Input
                  value={edit.prodexp}
                  onChange={(e) =>
                    setEdit((v) => ({ ...v, prodexp: e.target.value }))
                  }
                />
              </Field>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button>Save</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Confirm changes</AlertDialogTitle>
                  <AlertDialogDescription>
                    You’re about to update this ATP/ATeP. Proceed?
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={onSaveEdit}>
                    Confirm
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Small presentational helpers */
function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`grid gap-1.5 ${className || ""}`}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-xs uppercase tracking-wide text-muted-foreground">
      {children}
    </div>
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
