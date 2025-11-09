"use client";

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
import { useAuth } from "@/contexts/AuthContext";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Pencil,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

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

export default function DocumentsPage() {
  const { user } = useAuth();
  const userId = user?.id;
  const router = useRouter();
  const sp = useSearchParams();

  // URL params
  const page = Number(sp.get("page") || 1);
  const size = Number(sp.get("size") || 10);
  const qFromUrl = sp.get("q") || "";

  // Local state
  const [q, setQ] = useState(qFromUrl);
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);

  // Upload modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [upName, setUpName] = useState("");
  const [upSub, setUpSub] = useState("");
  const upFileRef = useRef<HTMLInputElement>(null);

  // Update modal state
  const [updateOpen, setUpdateOpen] = useState(false);
  const [actingId, setActingId] = useState<number | null>(null);
  const [updName, setUpdName] = useState("");
  const [updSub, setUpdSub] = useState("");
  const updFileRef = useRef<HTMLInputElement>(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => setQ(qFromUrl), [qFromUrl]);

  const buildApiUrl = () => {
    const u = new URLSearchParams(sp.toString());
    if (userId) u.set("userId", String(userId));
    return `/api/documents?${u.toString()}`;
  };

  const fetchData = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await fetch(buildApiUrl(), { cache: "no-store" });
      const json = await res.json();
      setDocs(json?.data ?? []);
      setMeta(json?.meta ?? null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, page, size, qFromUrl]);

  // Debounce search → URL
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
    if (!v) u.delete(k);
    else u.set(k, v);
    if (k !== "page") u.set("page", "1");
    router.replace(`?${u.toString()}`);
  };

  // ---------------- Upload ----------------
  const openUpload = () => {
    setUpName("");
    setUpSub("");
    if (upFileRef.current) upFileRef.current.value = "";
    setUploadOpen(true);
  };

  const onConfirmUpload = async () => {
    if (!userId) return;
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
    form.append("userId", String(userId));
    form.append("name", upName.trim());
    form.append("subpath", upSub.trim());

    setUploading(true);
    try {
      const res = await fetch("/api/documents", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok || !json?.ok) alert(json?.error || "Upload failed.");
      else {
        setUploadOpen(false);
        await fetchData();
      }
    } finally {
      setUploading(false);
    }
  };

  // ---------------- Update ----------------
  const openUpdate = (doc: DocItem) => {
    setActingId(doc.id);
    setUpdName(doc.name);
    // derive subpath from url: /documents/{userId}/(subpath?)/filename.pdf
    const parts = doc.url.split("/").filter(Boolean);
    // parts[0] = 'documents', parts[1] = userId, rest = subpath + filename
    const sub =
      parts.length > 3 ? parts.slice(2, parts.length - 1).join("/") : ""; // after userId up to before filename
    setUpdSub(sub);
    if (updFileRef.current) updFileRef.current.value = "";
    setUpdateOpen(true);
  };

  const onConfirmUpdate = async () => {
    if (!userId || actingId == null) return;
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
    form.append("userId", String(userId));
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
        await fetchData();
      }
    } finally {
      setUpdating(false);
    }
  };

  const onDelete = async (docId: number) => {
    if (!userId) return;
    const yes = confirm("Delete this document? This action cannot be undone.");
    if (!yes) return;
    try {
      const res = await fetch(`/api/documents?id=${docId}&userId=${userId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        alert(json?.error || "Delete failed.");
      } else {
        await fetchData();
      }
    } catch {
      alert("Delete failed.");
    }
  };

  return (
    <div className="min-h-screen pt-6 pb-12">
      <div className="container mx-auto px-4 sm:px-6">
        <div className="mx-auto w-full max-w-4xl">
          {/* Header + Upload trigger */}
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                My Documents
              </h1>
              <p className="text-sm text-muted-foreground">
                Upload and manage your verification PDFs.
              </p>
            </div>

            <Button onClick={openUpload} variant="outline" className="border-2">
              <Upload className="w-4 h-4 mr-2" />
              Upload
            </Button>
          </div>

          {/* Controls */}
          <Card className="shadow-sm mb-5">
            <CardContent className="p-3">
              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search document name…"
                    className="pl-9 h-9 text-sm"
                  />
                </div>
                <div className="w-full md:w-40">
                  <select
                    value={String(size)}
                    onChange={(e) => setParam("size", e.target.value)}
                    className="w-full h-9 rounded-md border border-slate-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-background"
                  >
                    {(meta?.pageSizes || [10, 20, 50, 100]).map((s) => (
                      <option key={s} value={s}>
                        {s} / page
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* List */}
          <div className="space-y-3">
            {loading && (
              <Card className="border overflow-hidden">
                <CardContent className="p-4">
                  <div className="animate-pulse">
                    <div className="h-5 w-40 rounded bg-muted mb-3" />
                    <div className="h-4 w-3/4 rounded bg-muted" />
                  </div>
                </CardContent>
              </Card>
            )}

            {!loading && docs.length === 0 && (
              <Card className="border">
                <CardContent className="p-6 text-center text-muted-foreground">
                  No documents found.
                </CardContent>
              </Card>
            )}

            {!loading &&
              docs.map((d) => (
                <Card
                  key={d.id}
                  className="border bg-white/80 dark:bg-slate-950/70 backdrop-blur-sm transition-all hover:shadow-md hover:border-primary/30"
                >
                  <CardContent className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                        <FileText className="w-5 h-5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-medium truncate">{d.name}</div>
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

                    <div className="flex items-center gap-2 shrink-0">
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

            {/* Pagination */}
            {meta && meta.pageCount > 1 && (
              <div className="mt-2 flex flex-col items-center gap-3">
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
                      setParam(
                        "page",
                        String(Math.min(meta.pageCount, page + 1))
                      )
                    }
                    disabled={loading || page >= meta.pageCount}
                    className="h-9"
                  >
                    Next
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
                <div className="text-xs text-muted-foreground">
                  {meta.total} {meta.total === 1 ? "document" : "documents"} •
                  Page {meta.page} of {meta.pageCount}
                </div>
              </div>
            )}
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
            <Button onClick={onConfirmUpload} disabled={uploading}>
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
              Rename, move to a different subfolder, or re-upload to replace the
              file (max 50 MB).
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
            <Button onClick={onConfirmUpdate} disabled={updating}>
              {updating ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
