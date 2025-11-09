"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft,
  Award,
  Building2,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  Trash2,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

type DocRow = {
  id: number;
  name: string;
  url: string;
  validityDate: string | null;
};

type CertOption = {
  id: number;
  name: string;
  type: string | null;
  price?: string;
  eligibility?: string;
  enabled: boolean;
};

type Institute = {
  id: number;
  name: string;
  company: string | null;
  country: string | null;
  status: number;
};

const MAX_UPLOAD_MB = 50;
const BYTES = 1024 * 1024;

// --- helper: parse eligibility text into bullets (same logic as apply page)
function parseEligibilityToBullets(s?: string): string[] {
  if (!s) return [];
  const cleaned = s
    .replace(/\r/g, "\n")
    .replace(/[•·●]/g, "\n")
    .replace(/;\s*/g, "\n")
    .replace(/,\s*(?=[A-Z0-9])/g, "\n");
  return cleaned
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => x.replace(/^[\-\*\u2022]+\s*/, ""))
    .slice(0, 12);
}

export default function UploadDocumentsPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useAuth();

  // From query
  const userId = Number(sp.get("userId") || user?.id || 0);
  const instituteId = sp.get("instituteId") || "";
  const certificateId = sp.get("certificateId") || "";
  const subpath = useMemo(
    () => `applications/${certificateId}`,
    [certificateId]
  );

  // Resolve Institute + Certificate labels
  const [inst, setInst] = useState<Institute | null>(null);
  const [cert, setCert] = useState<CertOption | null>(null);
  const [resolvingMeta, setResolvingMeta] = useState(true);

  // Docs
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Require query params (you can hard redirect if missing)
  useEffect(() => {
    if (!userId || !instituteId || !certificateId) {
      // Optional: redirect back if critical params are missing
      // router.replace("/dashboard/certificates/apply");
    }
  }, [userId, instituteId, certificateId]);

  // Resolve labels (using your existing endpoints)
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!instituteId || !certificateId) return;
      setResolvingMeta(true);
      try {
        // fetch institute
        const instRes = await fetch(`/api/institutes`, { cache: "no-store" });
        const instJson = await instRes.json();
        const instRow: Institute | undefined = instJson?.data?.find(
          (x: Institute) => String(x.id) === String(instituteId)
        );

        // fetch cert from that institute
        const certRes = await fetch(
          `/api/institute-certificates?instituteId=${encodeURIComponent(
            instituteId
          )}&certificateId=${encodeURIComponent(certificateId)}`,
          { cache: "no-store" }
        );
        const certJson = await certRes.json();
        const certRow: CertOption | undefined = certJson?.data?.[0];

        if (!mounted) return;
        setInst(instRow || null);
        setCert(certRow || null);
      } catch {
        if (!mounted) return;
        setInst(null);
        setCert(null);
      } finally {
        if (mounted) setResolvingMeta(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [instituteId, certificateId]);

  // Load documents for this cert (filter via q=subpath)
  const refreshList = async () => {
    if (!userId) return;
    setLoadingList(true);
    try {
      const res = await fetch(
        `/api/documents?userId=${userId}&q=${encodeURIComponent(
          subpath
        )}&page=1&size=50`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (res.ok) {
        setDocs(json?.data || []);
      } else {
        setDocs([]);
        toast({
          title: "Failed to load documents",
          description: json?.error || "Try again later.",
          variant: "destructive",
        });
      }
    } catch (e: any) {
      setDocs([]);
      toast({
        title: "Failed to load documents",
        description: e?.message || "Try again later.",
        variant: "destructive",
      });
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (userId) refreshList();
    // eslint-disable-next-line react-hooks-exhaustive-deps
  }, [userId, subpath]);

  // Upload handler (PDF only)
  const onPickFiles = async (files: FileList | null) => {
    if (!files || !userId) return;
    setUploading(true);
    try {
      for (const f of Array.from(files)) {
        if (f.size > MAX_UPLOAD_MB * BYTES) {
          toast({
            title: "File too large",
            description: `Max ${MAX_UPLOAD_MB} MB per file.`,
            variant: "destructive",
          });
          continue;
        }
        // Only PDFs (API also validates)
        if (
          f.type !== "application/pdf" &&
          !f.name.toLowerCase().endsWith(".pdf")
        ) {
          toast({
            title: "Invalid file",
            description: "Only PDF files are allowed.",
            variant: "destructive",
          });
          continue;
        }

        const fd = new FormData();
        fd.append("file", f);
        fd.append("userId", String(userId));
        // Friendly default name; user can rename after upload
        fd.append("name", `${cert?.name || "Certificate"} - ${f.name}`);
        fd.append("subpath", subpath); // /public/documents/<userId>/applications/<certificateId>/

        const res = await fetch("/api/documents", { method: "POST", body: fd });
        const json = await res.json();
        if (!res.ok || !json?.ok) {
          toast({
            title: "Upload failed",
            description: json?.error || "Try again later.",
            variant: "destructive",
          });
        }
      }
      await refreshList();
      fileInputRef.current && (fileInputRef.current.value = "");
    } catch (e: any) {
      toast({
        title: "Upload error",
        description: e?.message || "Try again later.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  // Delete
  const onDelete = async (id: number) => {
    if (!userId) return;
    const res = await fetch(`/api/documents?id=${id}&userId=${userId}`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.ok === false) {
      toast({
        title: "Delete failed",
        description: json?.error || "Try again later.",
        variant: "destructive",
      });
      return;
    }
    await refreshList();
    toast({ title: "Deleted", description: "Document removed." });
  };

  // Rename (display name only) — already supported via PATCH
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
    // keep same subpath
    fd.append("subpath", subpath);

    const res = await fetch("/api/documents", { method: "PATCH", body: fd });
    const json = await res.json();
    if (!res.ok || !json?.ok) {
      toast({
        title: "Rename failed",
        description: json?.error || "Try again later.",
        variant: "destructive",
      });
      return;
    }
    setRenameId(null);
    setRenameVal("");
    await refreshList();
    toast({ title: "Saved", description: "Name updated." });
  };

  // Mandatory requirement: must have at least one doc to continue
  const hasRequiredDocs = docs.length > 0;

  const eligibilityBullets = useMemo(
    () => parseEligibilityToBullets(cert?.eligibility),
    [cert?.eligibility]
  );

  const onContinue = () => {
    if (!hasRequiredDocs) {
      toast({
        title: "Documents required",
        description:
          "Please upload at least one PDF document before continuing.",
        variant: "destructive",
      });
      return;
    }
    const params = new URLSearchParams({
      instituteId,
      certificateId,
      ...(userId ? { userId: String(userId) } : {}),
    });
    router.push(`/dashboard/certificates/apply/checkout?${params.toString()}`);
  };

  return (
    <div className="min-h-screen pt-6 pb-12">
      {/* Header band */}
      <div className="mx-auto mb-6 max-w-6xl rounded-2xl bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-700 p-[1px]">
        <div className="rounded-2xl bg-background px-5 py-6 sm:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                Upload Documents{" "}
                <span className="text-red-600">(Required)</span>
              </h1>
              <p className="text-sm text-muted-foreground">
                You must upload at least one PDF that supports your eligibility
                for this application in order to continue.
              </p>
            </div>
            <Button asChild variant="ghost">
              <Link href="/dashboard/certificates/apply">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Apply
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6">
        <div className="mx-auto w-full max-w-6xl grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Summary + Eligibility */}
          <Card className="lg:col-span-1 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle>Application Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                <div>
                  <div className="text-xs text-muted-foreground">ATP/ATeP</div>
                  <div className="font-medium">
                    {resolvingMeta ? "…" : inst?.name || "—"}
                  </div>
                  {!!inst?.company && (
                    <div className="text-xs text-muted-foreground">
                      {inst.company}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-primary" />
                <div>
                  <div className="text-xs text-muted-foreground">
                    Certificate
                  </div>
                  <div className="font-medium">
                    {resolvingMeta ? "…" : cert?.name || "—"}
                  </div>
                  {!!cert?.type && (
                    <div className="text-xs">
                      <Badge variant="outline">{cert.type}</Badge>
                    </div>
                  )}
                </div>
              </div>

              {eligibilityBullets.length > 0 && (
                <div className="rounded-md border bg-muted/40 p-3">
                  <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-foreground/80">
                    <Info className="h-3.5 w-3.5" />
                    Eligibility Criteria
                  </div>
                  <ul className="ml-4 list-disc space-y-1 text-sm text-muted-foreground">
                    {eligibilityBullets.map((b, i) => (
                      <li key={`elig-${i}`}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
                Files are stored under{" "}
                <code>
                  /documents/{userId}/{subpath}
                </code>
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
              {/* Uploader */}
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
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Uploading…
                    </>
                  ) : (
                    <>
                      <UploadCloud className="mr-2 h-4 w-4" />
                      Upload
                    </>
                  )}
                </Button>
                <div className="text-xs text-muted-foreground">
                  At least one PDF is required. Max {MAX_UPLOAD_MB}MB each.
                </div>
              </div>

              {/* List */}
              {loadingList ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[...Array(4)].map((_, i) => (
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
                          {/* Inline rename */}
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

              {/* Bottom Actions */}
              <div className="mt-6 flex items-center justify-end gap-2">
                <Button variant="outline" asChild>
                  <Link href="/dashboard/certificates">Cancel</Link>
                </Button>
                <Button
                  onClick={onContinue}
                  disabled={!hasRequiredDocs || uploading || loadingList}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Continue to Billing
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
