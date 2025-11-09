// app/dashboard/atp-rights/upload/page.tsx
"use client";

import { useAuth } from "@/contexts/AuthContext";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  Trash2,
  UploadCloud,
} from "lucide-react";

type Institute = {
  id: number;
  name: string;
  company: string | null;
  country: string | null;
  status: number;
  contactPerson?: string | null;
};

type DocRow = {
  id: number;
  name: string;
  url: string;
  validityDate: string | null;
};

const MAX_UPLOAD_MB = 50;
const BYTES = 1024 * 1024;

export default function AtpRightsUploadPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();

  const userId = Number(user?.id || 0);
  const instituteId = Number(sp.get("instituteId") || 0);
  const certificateId = Number(sp.get("certificateId") || 0);

  const subpath = useMemo(() => `atp-rights`, []);
  const [inst, setInst] = useState<Institute | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(true);

  const [docs, setDocs] = useState<DocRow[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!userId || !instituteId || !certificateId) {
      toast.error("Missing info", {
        description: "User, institute, or certificate is not set.",
      });
      router.replace("/dashboard/atp-rights");
      return;
    }
  }, [userId, instituteId, certificateId, router]);

  // Resolve institute label (single fetch)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await fetch(`/api/institutes/by-id?id=${instituteId}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!mounted) return;
        setInst(res.ok && json?.ok ? json.data : null);
      } catch {
        if (!mounted) return;
        setInst(null);
      } finally {
        if (mounted) setLoadingMeta(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [instituteId]);

  const refreshList = async () => {
    if (!userId) return;
    setLoadingList(true);
    try {
      const res = await fetch(
        `/api/documents?userId=${userId}&q=${encodeURIComponent(subpath)}&page=1&size=50`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (res.ok) {
        setDocs(json?.data || []);
      } else {
        setDocs([]);
        toast.error("Failed to load documents", {
          description: json?.error || "Try again later.",
        });
      }
    } catch (e: any) {
      setDocs([]);
      toast.error("Failed to load documents", {
        description: e?.message || "Try again later.",
      });
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (userId) refreshList(); /* eslint-disable-next-line */
  }, [userId, subpath]);

  const onPickFiles = async (files: FileList | null) => {
    if (!files || !userId) return;
    setUploading(true);
    try {
      for (const f of Array.from(files)) {
        if (f.size > MAX_UPLOAD_MB * BYTES) {
          toast.error("File too large", {
            description: `Max ${MAX_UPLOAD_MB} MB per file.`,
          });
          continue;
        }
        if (
          f.type !== "application/pdf" &&
          !f.name.toLowerCase().endsWith(".pdf")
        ) {
          toast.error("Invalid file", {
            description: "Only PDF files are allowed.",
          });
          continue;
        }

        const fd = new FormData();
        fd.append("file", f);
        fd.append("userId", String(userId));
        fd.append("name", `Company Registration - ${f.name}`);
        fd.append("subpath", subpath);

        const res = await fetch("/api/documents", { method: "POST", body: fd });
        const json = await res.json();
        if (!res.ok || json?.ok === false) {
          toast.error("Upload failed", {
            description: json?.error || "Try again later.",
          });
        }
      }
      await refreshList();
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (e: any) {
      toast.error("Upload error", {
        description: e?.message || "Try again later.",
      });
    } finally {
      setUploading(false);
    }
  };

  const onDelete = async (id: number) => {
    if (!userId) return;
    const res = await fetch(`/api/documents?id=${id}&userId=${userId}`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.ok === false) {
      toast.error("Delete failed", {
        description: json?.error || "Try again later.",
      });
      return;
    }
    await refreshList();
    toast.success("Deleted", { description: "Document removed." });
  };

  const [renameId, setRenameId] = useState<number | null>(null);
  const [renameVal, setRenameVal] = useState("");
  const startRename = (row: DocRow) => {
    setRenameId(row.id);
    setRenameVal(row.name || "");
  };
  const submitRename = async () => {
    if (!renameId || !userId) return;
    const fd = new FormData();
    fd.append("userId", String(userId));
    fd.append("id", String(renameId));
    fd.append("name", renameVal);
    fd.append("subpath", subpath);
    const res = await fetch("/api/documents", { method: "PATCH", body: fd });
    const json = await res.json();
    if (!res.ok || !json?.ok) {
      toast.error("Rename failed", {
        description: json?.error || "Try again later.",
      });
      return;
    }
    setRenameId(null);
    setRenameVal("");
    await refreshList();
    toast.success("Saved", { description: "Name updated." });
  };

  const hasRequiredDocs = docs.length > 0;

  const onContinue = () => {
    if (!hasRequiredDocs) {
      toast.error("Documents required", {
        description: "Upload at least one PDF to continue.",
      });
      return;
    }
    const params = new URLSearchParams({
      instituteId: String(instituteId),
      certificateId: String(certificateId),
      userId: String(userId),
    });
    router.push(`/dashboard/atp-rights/checkout?${params.toString()}`);
  };

  return (
    <div className="min-h-screen pt-6 pb-12">
      {/* Header */}
      <div className="mx-auto mb-6 max-w-6xl rounded-2xl bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-700 p-[1px]">
        <div className="rounded-2xl bg-background px-5 py-6 sm:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                Upload Company Documents{" "}
                <span className="text-red-600">(Required)</span>
              </h1>
              <p className="text-sm text-muted-foreground">
                Upload your company registration / compliance PDFs before
                activating issuance rights.
              </p>
            </div>
            <Button asChild variant="ghost">
              <Link href="/dashboard/atp-rights">
                <ArrowLeft className="mr-2 h-4 w-4" /> Back to Issuance Rights
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6">
        <div className="mx-auto w-full max-w-6xl grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Summary */}
          <Card className="lg:col-span-1 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle>Institute</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                <div>
                  <div className="text-xs text-muted-foreground">ATP/ATeP</div>
                  <div className="font-medium">
                    {loadingMeta ? "…" : inst?.name || "—"}
                  </div>
                  {!!inst?.company && (
                    <div className="text-xs text-muted-foreground">
                      {inst.company}
                    </div>
                  )}
                  {!!inst?.contactPerson && (
                    <div className="text-xs text-muted-foreground">
                      Contact: {inst.contactPerson}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
                Files are stored under{" "}
                <code>
                  /documents/{userId}/{subpath}
                </code>
              </div>

              <div className="rounded-md border bg-muted/40 p-3 flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4" />
                <div>
                  Upload at least one <b>company registration</b> PDF (SSM, tax
                  cert, etc.).
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Uploader + List */}
          <Card className="lg:col-span-2 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle>
                Documents (PDF only) <span className="text-red-600">*</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <Input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  multiple
                  onChange={(e) => onPickFiles(e.target.files)}
                  className="h-10"
                />
                <Button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />{" "}
                      Uploading…
                    </>
                  ) : (
                    <>
                      <UploadCloud className="mr-2 h-4 w-4" /> Upload
                    </>
                  )}
                </Button>
                <div className="text-xs text-muted-foreground">
                  At least one PDF is required. Max {MAX_UPLOAD_MB}MB each.
                </div>
              </div>

              {loadingList ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="animate-pulse rounded-xl border p-4"
                    >
                      <div className="mb-2 h-5 w-40 rounded bg-muted" />
                      <div className="h-4 w-2/3 rounded bg-muted" />
                    </div>
                  ))}
                </div>
              ) : docs.length === 0 ? (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
                  No documents uploaded yet. Please upload at least one PDF to
                  continue.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {docs.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border p-4 transition-all hover:shadow-sm bg-white/95 dark:bg-slate-950/95"
                    >
                      <div className="flex items-start gap-3">
                        <FileText className="mt-0.5 h-4 w-4 text-primary" />
                        <div className="min-w-0 flex-1">
                          {renameId === d.id ? (
                            <>
                              <Label className="text-xs text-muted-foreground">
                                Display name
                              </Label>
                              <Input
                                className="mt-1 h-9"
                                value={renameVal}
                                onChange={(e) => setRenameVal(e.target.value)}
                              />
                              <div className="mt-2 flex items-center gap-2">
                                <Button size="sm" onClick={submitRename}>
                                  Save
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setRenameId(null);
                                    setRenameVal("");
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="truncate font-medium">
                                {d.name}
                              </div>
                              <div className="mt-1 flex items-center gap-2 text-xs">
                                <a
                                  href={d.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="underline underline-offset-2"
                                >
                                  Preview
                                </a>
                                <span className="text-muted-foreground">•</span>
                                <button
                                  className="underline underline-offset-2"
                                  onClick={() => startRename(d)}
                                >
                                  Rename
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => onDelete(d.id)}
                          aria-label="Delete document"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-6 flex items-center justify-end gap-2">
                <Button variant="outline" asChild>
                  <Link href="/dashboard/atp-rights">Cancel</Link>
                </Button>
                <Button
                  onClick={onContinue}
                  disabled={!hasRequiredDocs || uploading || loadingList}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" /> Continue to Billing
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
