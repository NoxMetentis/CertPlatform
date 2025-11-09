// app/dashboard/documents/manage/page.tsx
"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Pencil,
  Search,
  Trash2,
  Upload,
  Users,
  XCircle,
} from "lucide-react";

type UserRow = {
  id: number;
  full_name: string;
  email: string;
  username: string;
  company: string;
  country: string;
  profile: string | null;
  status: number; // 1/0
  docsCount: number;
};

type DocItem = {
  id: number;
  name: string;
  url: string;
  validityDate: string | null;
};

type Meta = {
  page: number;
  size: number;
  total: number;
  pageCount: number;
  q: string;
  pageSizes: number[];
};

const MAX_BYTES = 50 * 1024 * 1024; // 50 MB

function initials(name?: string | null) {
  if (!name) return "U";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("");
}
function statusBadgeClasses(status?: number | null) {
  return status === 1
    ? "bg-green-50 text-green-700 border-green-200"
    : "bg-red-50 text-red-700 border-red-200";
}

export default function ManageDocumentsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const sp = useSearchParams();

  // Gate: admin only (you may also rely on ProtectedRoute + role-based nav)
  const isAdmin = (user?.role || "").toLowerCase() === "admin";
  if (!isAdmin) {
    return (
      <div className="min-h-screen pt-8">
        <div className="container mx-auto px-4 sm:px-6">
          <Card>
            <CardContent className="p-6">
              <div className="text-lg font-semibold">Unauthorized</div>
              <p className="text-sm text-muted-foreground">
                Only administrators can manage uploaded documents.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // ---- URL params (left list) ----
  const listPage = Number(sp.get("page") || 1);
  const listSize = Number(sp.get("size") || 10);
  const listQ = sp.get("q") || "";

  // ---- Selected userId (right pane) ----
  const selectedUserIdParam = sp.get("userId");
  const [selectedUserId, setSelectedUserId] = useState<number | null>(
    selectedUserIdParam ? Number(selectedUserIdParam) : null
  );

  // Local state: left users
  const [users, setUsers] = useState<UserRow[]>([]);
  const [usersMeta, setUsersMeta] = useState<Meta | null>(null);
  const [usersLoading, setUsersLoading] = useState(true);
  const [q, setQ] = useState(listQ);

  // Local state: right docs for selected user
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [docsMeta, setDocsMeta] = useState<Meta | null>(null);
  const [docsLoading, setDocsLoading] = useState(false);
  const docsSize = Number(sp.get("dsize") || 10);
  const docsPage = Number(sp.get("dpage") || 1);
  const docsQ = sp.get("dq") || "";
  const [dq, setDQ] = useState(docsQ);

  // Upload modal (right)
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [upName, setUpName] = useState("");
  const [upSub, setUpSub] = useState("");
  const upFileRef = useRef<HTMLInputElement>(null);

  // Update modal (right)
  const [updateOpen, setUpdateOpen] = useState(false);
  const [actingId, setActingId] = useState<number | null>(null);
  const [updName, setUpdName] = useState("");
  const [updSub, setUpdSub] = useState("");
  const updFileRef = useRef<HTMLInputElement>(null);
  const [updating, setUpdating] = useState(false);

  // ---------- helpers ----------
  const setParam = (k: string, v: string) => {
    const u = new URLSearchParams(sp.toString());
    if (!v) u.delete(k);
    else u.set(k, v);
    if (["q", "size"].includes(k)) u.set("page", "1");
    if (["dq", "dsize", "userId"].includes(k)) u.set("dpage", "1");
    router.replace(`?${u.toString()}`);
  };

  const buildAdminSummaryUrl = () => {
    const u = new URLSearchParams(sp.toString());
    const keep = new Set(["q", "page", "size"]);
    for (const key of Array.from(u.keys())) {
      if (!keep.has(key)) u.delete(key);
    }
    if (!u.get("page")) u.set("page", String(listPage));
    if (!u.get("size")) u.set("size", String(listSize));
    if (q.trim()) u.set("q", q.trim());
    else u.delete("q");
    return `/api/admin/documents/summary?${u.toString()}`;
  };

  const buildDocsUrl = () => {
    if (!selectedUserId) return null;
    const u = new URLSearchParams();
    u.set("userId", String(selectedUserId));
    if (dq.trim()) u.set("q", dq.trim());
    u.set("page", String(docsPage));
    u.set("size", String(docsSize));
    return `/api/documents?${u.toString()}`;
  };

  // ---------- data loads ----------
  const fetchUsers = async () => {
    setUsersLoading(true);
    try {
      const res = await fetch(buildAdminSummaryUrl(), { cache: "no-store" });
      const json = await res.json();
      if (json?.ok === false) throw new Error(json?.error || "Failed");
      setUsers(json?.data ?? []);
      setUsersMeta(json?.meta ?? null);

      if (!selectedUserId && (json?.data?.length ?? 0) > 0) {
        setSelectedUserId(json.data[0].id);
        setParam("userId", String(json.data[0].id));
      }
    } catch {
      setUsers([]);
      setUsersMeta(null);
    } finally {
      setUsersLoading(false);
    }
  };

  const fetchDocs = async () => {
    const url = buildDocsUrl();
    if (!url) {
      setDocs([]);
      setDocsMeta(null);
      return;
    }
    setDocsLoading(true);
    try {
      const res = await fetch(url, { cache: "no-store" });
      const json = await res.json();
      setDocs(json?.data ?? []);
      setDocsMeta(json?.meta ?? null);
    } finally {
      setDocsLoading(false);
    }
  };

  useEffect(() => {
    setQ(listQ);
  }, [listQ]);
  useEffect(() => {
    setDQ(docsQ);
  }, [docsQ]);

  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listPage, listSize, listQ]);

  useEffect(() => {
    fetchDocs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUserId, docsPage, docsSize, docsQ]);

  // Debounce search (left)
  useEffect(() => {
    const t = setTimeout(() => setParam("q", q.trim()), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  // Debounce search (right)
  useEffect(() => {
    const t = setTimeout(() => setParam("dq", dq.trim()), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dq]);

  // ---------- actions (right) ----------
  const openUpload = () => {
    setUpName("");
    setUpSub("");
    if (upFileRef.current) upFileRef.current.value = "";
    setUploadOpen(true);
  };

  const onConfirmUpload = async () => {
    if (!selectedUserId) return;
    const file = upFileRef.current?.files?.[0];
    if (!file) return alert("Please choose a PDF.");
    if (file.size > MAX_BYTES) return alert("File too large (max 50 MB).");
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      return alert("Only PDF files are allowed.");
    }
    if (!upName.trim()) return alert("Please enter a name.");

    const form = new FormData();
    form.append("file", file);
    form.append("userId", String(selectedUserId));
    form.append("name", upName.trim());
    form.append("subpath", upSub.trim());
    setUploading(true);
    try {
      const res = await fetch("/api/documents", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok || !json?.ok) alert(json?.error || "Upload failed.");
      else {
        setUploadOpen(false);
        await fetchDocs();
        await fetchUsers(); // refresh doc counts
      }
    } finally {
      setUploading(false);
    }
  };

  const openUpdate = (doc: DocItem) => {
    setActingId(doc.id);
    setUpdName(doc.name);
    const parts = doc.url.split("/").filter(Boolean);
    const sub =
      parts.length > 3 ? parts.slice(2, parts.length - 1).join("/") : "";
    setUpdSub(sub);
    if (updFileRef.current) updFileRef.current.value = "";
    setUpdateOpen(true);
  };

  const onConfirmUpdate = async () => {
    if (!selectedUserId || actingId == null) return;
    const file = updFileRef.current?.files?.[0];
    if (file) {
      if (file.size > MAX_BYTES) return alert("File too large (max 50 MB).");
      if (
        file.type !== "application/pdf" &&
        !file.name.toLowerCase().endsWith(".pdf")
      ) {
        return alert("Only PDF files are allowed.");
      }
    }
    if (!updName.trim()) return alert("Please enter a name.");

    const form = new FormData();
    form.append("userId", String(selectedUserId));
    form.append("id", String(actingId));
    form.append("name", updName.trim());
    form.append("subpath", updSub.trim());
    if (file) form.append("file", file);

    setUpdating(true);
    try {
      const res = await fetch("/api/documents", {
        method: "PATCH",
        body: form,
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        alert(json?.error || "Update failed.");
      } else {
        setUpdateOpen(false);
        setActingId(null);
        await fetchDocs();
      }
    } finally {
      setUpdating(false);
    }
  };

  const onDelete = async (docId: number) => {
    if (!selectedUserId) return;
    const yes = confirm("Delete this document? This action cannot be undone.");
    if (!yes) return;
    try {
      const res = await fetch(
        `/api/documents?id=${docId}&userId=${selectedUserId}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        alert(json?.error || "Delete failed.");
      } else {
        await fetchDocs();
        await fetchUsers(); // refresh counts
      }
    } catch {
      alert("Delete failed.");
    }
  };

  // ---------- UI ----------
  return (
    <div className="min-h-[calc(100vh-6rem)] pt-4">
      <div className="container mx-auto px-4 sm:px-6">
        {/* Two-column layout that fits viewport. Left is sticky, both sides scroll internally */}
        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6">
          {/* LEFT: users with doc counts */}
          <div className="lg:sticky lg:top-24">
            <Card className="shadow-sm">
              {/* Sticky toolbar inside the card */}
              <div className="sticky top-0 z-10 border-b bg-card/95 backdrop-blur p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5" />
                    <h2 className="text-lg font-semibold">
                      Users with Documents
                    </h2>
                  </div>
                </div>

                <div className="relative mb-3">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search name, email, username, company, country…"
                    className="pl-9 h-9 text-sm"
                  />
                </div>

                <div className="mb-1">
                  <select
                    value={String(listSize)}
                    onChange={(e) => setParam("size", e.target.value)}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-background"
                  >
                    {(usersMeta?.pageSizes ?? [10, 20, 50, 100]).map((s) => (
                      <option key={s} value={s}>
                        {s} / page
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Scrollable list area sized to viewport */}
              <CardContent className="p-4 lg:max-h-[calc(100vh-16rem)] overflow-y-auto">
                <div className="space-y-2">
                  {usersLoading && (
                    <div className="animate-pulse space-y-2">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="h-12 rounded-md bg-muted" />
                      ))}
                    </div>
                  )}

                  {!usersLoading && users.length === 0 && (
                    <div className="text-sm text-muted-foreground">
                      No users found.
                    </div>
                  )}

                  {!usersLoading &&
                    users.map((u) => {
                      const active = selectedUserId === u.id;
                      return (
                        <button
                          key={u.id}
                          onClick={() => {
                            setSelectedUserId(u.id);
                            setParam("userId", String(u.id));
                          }}
                          className={[
                            "w-full text-left rounded-lg border p-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition",
                            active
                              ? "border-primary/50 bg-primary/5"
                              : "border-slate-200/70 dark:border-slate-800/70",
                          ].join(" ")}
                        >
                          <div className="flex items-center gap-3">
                            <Avatar className="h-9 w-9">
                              {u.profile ? (
                                <AvatarImage
                                  src={
                                    u.profile.startsWith("/")
                                      ? u.profile
                                      : `/${u.profile}`
                                  }
                                  alt={u.full_name}
                                />
                              ) : null}
                              <AvatarFallback>
                                {initials(u.full_name || u.username)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <div className="font-medium whitespace-normal break-words">
                                {u.full_name || u.username}
                              </div>
                              <div className="text-xs text-muted-foreground whitespace-normal break-words">
                                {u.email} • {u.company || "—"} •{" "}
                                {u.country || "—"}
                              </div>
                            </div>
                            <span
                              className={[
                                "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs",
                                statusBadgeClasses(u.status),
                              ].join(" ")}
                              title={u.status === 1 ? "Active" : "Inactive"}
                            >
                              {u.status === 1 ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5" />
                              )}
                              {u.status === 1 ? "Active" : "Inactive"}
                            </span>
                            <span className="ml-2 inline-flex items-center rounded-md border bg-slate-50 px-2 py-0.5 text-xs">
                              <FileText className="w-3.5 h-3.5 mr-1" />
                              {u.docsCount}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                </div>

                {/* Left pagination */}
                {usersMeta && usersMeta.pageCount > 1 && (
                  <div className="mt-3 flex items-center justify-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={usersLoading || listPage <= 1}
                      onClick={() =>
                        setParam("page", String(Math.max(1, listPage - 1)))
                      }
                    >
                      <ChevronLeft className="w-4 h-4 mr-1" /> Prev
                    </Button>
                    {Array.from({ length: usersMeta.pageCount })
                      .map((_, i) => i + 1)
                      .filter(
                        (p) =>
                          p === 1 ||
                          p === usersMeta.pageCount ||
                          Math.abs(p - listPage) <= 2
                      )
                      .map((p, idx, arr) => {
                        const prev = arr[idx - 1];
                        if (prev && p - prev > 1) {
                          return (
                            <span key={`el-${p}`} className="px-1">
                              …
                            </span>
                          );
                        }
                        return (
                          <Button
                            key={p}
                            size="sm"
                            variant={p === listPage ? "default" : "outline"}
                            onClick={() => setParam("page", String(p))}
                          >
                            {p}
                          </Button>
                        );
                      })}
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={usersLoading || listPage >= usersMeta.pageCount}
                      onClick={() =>
                        setParam(
                          "page",
                          String(Math.min(usersMeta.pageCount, listPage + 1))
                        )
                      }
                    >
                      Next <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* RIGHT: selected user's documents */}
          <div className="min-h-[60vh]">
            {/* Sticky header for right pane */}
            <div className="sticky top-16 lg:top-20 z-10 bg-background/95 backdrop-blur border-b p-2 rounded-lg">
              <div className="py-4 flex items-center justify-between">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight">
                    Manage Uploaded Documents
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    {selectedUserId
                      ? `User #${selectedUserId}`
                      : "Select a user to view their documents."}
                  </p>
                </div>
                <Button
                  onClick={openUpload}
                  variant="outline"
                  className="border-2"
                  disabled={!selectedUserId}
                >
                  <Upload className="w-4 h-4 mr-2" /> Upload for User
                </Button>
              </div>

              {/* Controls */}
              <Card className="shadow-sm mb-0">
                <CardContent className="p-3 grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-10 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      value={dq}
                      onChange={(e) => setDQ(e.target.value)}
                      placeholder="Search document name…"
                      className="pl-9 h-9 text-sm"
                      disabled={!selectedUserId}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <select
                      value={String(docsSize)}
                      onChange={(e) => setParam("dsize", e.target.value)}
                      className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-background"
                      disabled={!selectedUserId}
                    >
                      {(docsMeta?.pageSizes || [10, 20, 50, 100]).map((s) => (
                        <option key={s} value={s}>
                          {s} / page
                        </option>
                      ))}
                    </select>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Scrollable docs area */}
            <div className="pt-4 lg:max-h-[calc(100vh-18rem)] overflow-y-auto space-y-3">
              {docsLoading && (
                <Card className="border overflow-hidden">
                  <CardContent className="p-4">
                    <div className="animate-pulse">
                      <div className="h-5 w-40 rounded bg-muted mb-3" />
                      <div className="h-4 w-3/4 rounded bg-muted" />
                    </div>
                  </CardContent>
                </Card>
              )}

              {!docsLoading && selectedUserId && docs.length === 0 && (
                <Card className="border">
                  <CardContent className="p-6 text-center text-muted-foreground">
                    No documents found for this user.
                  </CardContent>
                </Card>
              )}

              {!docsLoading &&
                docs.map((d) => (
                  <Card
                    key={d.id}
                    className="border bg-white/80 dark:bg-slate-950/70 backdrop-blur-sm transition-all hover:shadow-md hover:border-primary/30"
                  >
                    <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 text-primary" />
                        </div>
                        <div className="min-w-0">
                          {/* allow multi-line names */}
                          <div className="font-medium whitespace-normal break-words max-w-[70ch]">
                            {d.name}
                          </div>
                          {d.validityDate ? (
                            <div className="text-xs text-muted-foreground mt-0.5">
                              Valid until:{" "}
                              {new Date(d.validityDate).toLocaleDateString()}
                            </div>
                          ) : (
                            <div className="text-xs text-muted-foreground mt-0.5">
                              No validity date
                            </div>
                          )}
                        </div>
                      </div>

                      {/* actions wrap on small screens */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="inline-flex items-center rounded-md border-2 px-2.5 py-1 text-xs font-medium bg-red-50 text-red-700 border-red-700">
                          PDF
                        </span>

                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="border-sky-700 border-2 text-sky-700 hover:text-sky-800 hover:bg-sky-100 focus-visible:ring-sky-400"
                        >
                          <a
                            href={d.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            View <ExternalLink className="w-3.5 h-3.5 ml-2" />
                          </a>
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openUpdate(d)}
                          className="border-amber-600 border-2 text-amber-700 hover:text-amber-800 hover:bg-amber-100 focus-visible:ring-amber-400"
                        >
                          <Pencil className="w-4 h-4 mr-2" />
                          Update
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onDelete(d.id)}
                          className="border-red-700 border-2 text-red-700 hover:text-white hover:bg-red-700 focus-visible:ring-red-400"
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}

              {/* Right pagination */}
              {docsMeta && docsMeta.pageCount > 1 && (
                <div className="mt-2 mb-4 flex flex-col items-center gap-3">
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setParam("dpage", String(Math.max(1, docsPage - 1)))
                      }
                      disabled={docsLoading || docsPage <= 1}
                      className="h-9"
                    >
                      <ChevronLeft className="w-4 h-4 mr-1" />
                      Prev
                    </Button>

                    {Array.from({ length: docsMeta.pageCount })
                      .map((_, i) => i + 1)
                      .filter(
                        (p) =>
                          p === 1 ||
                          p === docsMeta.pageCount ||
                          Math.abs(p - docsPage) <= 2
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
                            variant={p === docsPage ? "default" : "outline"}
                            onClick={() => setParam("dpage", String(p))}
                            disabled={docsLoading}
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
                          "dpage",
                          String(Math.min(docsMeta.pageCount, docsPage + 1))
                        )
                      }
                      disabled={docsLoading || docsPage >= docsMeta.pageCount}
                      className="h-9"
                    >
                      Next
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {docsMeta.total}{" "}
                    {docsMeta.total === 1 ? "document" : "documents"} • Page{" "}
                    {docsMeta.page} of {docsMeta.pageCount}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Upload Modal */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload PDF</DialogTitle>
            <DialogDescription>
              Max size: 50 MB. Only PDF files.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="up-name">Display Name</Label>
              <Input
                id="up-name"
                value={upName}
                onChange={(e) => setUpName(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="up-sub">Subfolder (optional)</Label>
              <Input
                id="up-sub"
                placeholder="e.g. /5G/IPV6/IOT etc"
                value={upSub}
                onChange={(e) => setUpSub(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="up-file">PDF file</Label>
              <Input
                id="up-file"
                type="file"
                accept="application/pdf"
                ref={upFileRef}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={onConfirmUpload}
              disabled={uploading || !selectedUserId}
            >
              {uploading ? "Uploading…" : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Update Modal */}
      <Dialog
        open={updateOpen}
        onOpenChange={(o) => {
          setUpdateOpen(o);
          if (!o) setActingId(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Document</DialogTitle>
            <DialogDescription>
              Rename, move, or re-upload (max 50 MB).
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="upd-name">Display Name</Label>
              <Input
                id="upd-name"
                value={updName}
                onChange={(e) => setUpdName(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="upd-sub">Subfolder (optional)</Label>
              <Input
                id="upd-sub"
                placeholder="e.g. certs/2025"
                value={updSub}
                onChange={(e) => setUpdSub(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="upd-file">New PDF (optional)</Label>
              <Input
                id="upd-file"
                type="file"
                accept="application/pdf"
                ref={updFileRef}
              />
              <p className="text-xs text-muted-foreground">
                Leave empty to keep the current file.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setUpdateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={onConfirmUpdate}
              disabled={updating || !selectedUserId}
            >
              {updating ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
