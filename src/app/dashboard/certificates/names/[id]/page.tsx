"use client";

import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";

import Placeholder from "@/assets/placeholder.png";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import {
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  GripVertical,
  Palette,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload as UploadIcon,
} from "lucide-react";

/* ---------- types ---------- */
type SectionTypeUnion =
  | "INTRO"
  | "LEARNING_OUTCOMES"
  | "PREREQS"
  | "HANDS_ON"
  | "CUSTOM"
  | null;

type Section = {
  id: number;
  title: string;
  content: string | null;
  content_json: unknown | null;
  type: SectionTypeUnion;
  order_index: number;
};

type AdminCert = {
  id: number;
  code: string | null;
  name: string | null;
  type: string | null;
  price: string | null;
  status: 0 | 1;
  domain: "IPV6" | "FIVE_G" | "IOT" | "OTHERS";
  eligibility_criteria: string | null;
  certificate_logo: string | null;
  sections: Section[];
  sectionsCount: number;
};

const fetcher = (u: string) =>
  fetch(u, { cache: "no-store" }).then(async (r) => {
    const j = await r.json();
    if (!r.ok || !j?.ok) throw new Error(j?.error || "Failed");
    return j as { ok: boolean; data: AdminCert };
  });

/* ---------- helpers ---------- */
const TYPE_OPTIONS = ["GOLD", "SILVER", "TRAINER", "OTHERS"] as const;
type StrictType = (typeof TYPE_OPTIONS)[number];

function strictTypeFrom(raw?: string | null): StrictType {
  const s = (raw || "").trim().toUpperCase();
  if (s.includes("GOLD")) return "GOLD";
  if (s.includes("SILVER")) return "SILVER";
  if (s.includes("TRAINER")) return "TRAINER";
  return "OTHERS";
}
function levelBadgeClass(t: StrictType) {
  switch (t) {
    case "GOLD":
      return "bg-yellow-100 text-yellow-800";
    case "SILVER":
      return "bg-slate-100 text-slate-800";
    case "TRAINER":
      return "bg-rose-100 text-rose-800";
    default:
      return "bg-blue-100 text-blue-800";
  }
}
function statusText(n: 0 | 1) {
  return n === 1 ? "Active" : "Inactive";
}
function domainLabel(k: AdminCert["domain"]) {
  return k === "FIVE_G" ? "5G" : k === "IPV6" ? "IPv6" : k;
}

/* ---------- page ---------- */
export default function AdminCertEditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const api = useMemo(() => `/api/certificates/admin/${id}`, [id]);
  const { data, mutate, isLoading } = useSWR(api, fetcher);
  const row = data?.data;

  // Local form state (core)
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<StrictType>("OTHERS");
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState<0 | 1>(1);
  const [domain, setDomain] = useState<AdminCert["domain"]>("IPV6");
  const [eligList, setEligList] = useState<string[]>([]);
  const [logoUrl, setLogoUrl] = useState<string>("");
  const [logoUploading, setLogoUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Sections
  const [sections, setSections] = useState<Section[]>([]);
  const [dragId, setDragId] = useState<number | null>(null);

  // New Section inputs (RIGHT PANEL)
  const [secTitle, setSecTitle] = useState("");
  const [secType, setSecType] = useState<SectionTypeUnion>(null);
  const [secContent, setSecContent] = useState("");

  // Inline edit state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editType, setEditType] = useState<SectionTypeUnion>(null);
  const [editContent, setEditContent] = useState("");

  /* ---------- hydrate ---------- */
  useEffect(() => {
    if (!row) return;
    setCode(row.code ?? ""); // required field
    setName(row.name ?? "");
    setType(strictTypeFrom(row.type));
    setPrice(row.price ?? "");
    setStatus(row.status ?? 1);
    setDomain(row.domain);
    setLogoUrl(row.certificate_logo ?? "");

    const items =
      (row.eligibility_criteria || "")
        .split(/\r?\n|;|•/g)
        .map((s) => s.trim())
        .filter(Boolean) || [];
    setEligList(items);

    const sorted = (row.sections || [])
      .slice()
      .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
    setSections(sorted);
  }, [row]);

  /* ---------- actions ---------- */
  const onSaveCore = async () => {
    if (!row) return;
    if (!code.trim()) {
      toast.error("Code is required");
      return;
    }
    const eligibility_criteria = eligList.join("\n");

    try {
      const res = await fetch(`/api/certificates/admin/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name,
          type,
          price,
          status,
          domain,
          eligibility_criteria,
          certificate_logo: logoUrl === "" ? null : logoUrl,
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Update failed");
      toast.success("Certificate saved");
      mutate();
    } catch (e: any) {
      toast.error(e?.message || "Save failed");
    }
  };

  const addSection = async () => {
    if (!row) return;
    if (!secTitle.trim()) {
      toast.error("Section title is required");
      return;
    }
    try {
      const res = await fetch(`/api/certificates/certCRUD/${row.id}/sections`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: secTitle.trim(),
          type: secType,
          content: secContent.trim() || null,
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Failed to add");
      toast.success("Section added");
      setSecTitle("");
      setSecType(null);
      setSecContent("");
      mutate();
    } catch (e: any) {
      toast.error(e?.message || "Failed to add section");
    }
  };

  const saveOrder = async () => {
    if (!row) return;
    const desired = sections.map((s) => s.id);
    try {
      for (let i = desired.length - 1; i >= 0; i--) {
        const idToTop = desired[i];
        const res = await fetch(
          `/api/certificates/certCRUD/${row.id}/sections/reorder`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ moveToTopId: idToTop }),
          }
        );
        const j = await res.json();
        if (!res.ok || !j?.ok) throw new Error(j?.error || "Reorder failed");
      }
      toast.success("Order saved");
      mutate();
    } catch (e: any) {
      toast.error(e?.message || "Failed to save order");
    }
  };

  const startEdit = (s: Section) => {
    setEditingId(s.id);
    setEditTitle(s.title);
    setEditType(s.type);
    setEditContent(s.content ?? "");
  };
  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle("");
    setEditType(null);
    setEditContent("");
  };
  const saveEdit = async (sid: number) => {
    if (!row) return;
    if (!editTitle.trim()) {
      toast.error("Section title is required");
      return;
    }
    try {
      const res = await fetch(
        `/api/certificates/certCRUD/${row.id}/sections/${sid}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: editTitle.trim(),
            type: editType,
            content: editContent.trim() || null,
          }),
        }
      );
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Update failed");
      toast.success("Section updated");
      cancelEdit();
      mutate();
    } catch (e: any) {
      toast.error(e?.message || "Failed to update section");
    }
  };

  const deleteSection = async (sid: number) => {
    if (!row) return;
    try {
      const res = await fetch(
        `/api/certificates/certCRUD/${row.id}/sections/${sid}`,
        { method: "DELETE" }
      );
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Delete failed");
      toast.success("Section deleted");
      mutate();
    } catch (e: any) {
      toast.error(e?.message || "Failed to delete section");
    }
  };

  /* ---------- drag & drop ---------- */
  const onDragStart = (id: number) => setDragId(id);
  const onDrop = (overId: number) => {
    if (dragId == null || dragId === overId) return;
    const list = sections.slice();
    const from = list.findIndex((s) => s.id === dragId);
    const to = list.findIndex((s) => s.id === overId);
    if (from < 0 || to < 0) return;
    const [moved] = list.splice(from, 1);
    list.splice(to, 0, moved);
    const normalized = list.map((s, i) => ({ ...s, order_index: i + 1 }));
    setSections(normalized);
    setDragId(null);
  };

  /* ---------- logo upload ---------- */
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setLogoUploading(true);
    try {
      const form = new FormData();
      form.append("file", f);
      const res = await fetch("/api/uploads/cert-logos", {
        method: "POST",
        body: form,
      });
      const j = await res.json();
      if (!res.ok || !j?.ok || !j?.url)
        throw new Error(j?.error || "Upload failed");
      setLogoUrl(j.url);
      toast.success("Logo uploaded");
    } catch (err: any) {
      toast.error(err?.message || "Upload failed");
    } finally {
      setLogoUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const level = type;

  return (
    <div className="min-h-screen pt-4">
      <div className="container mx-auto px-4 sm:px-6">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => router.back()}>
              <ArrowLeft className="w-4 h-4 mr-1" /> Back
            </Button>
            <h1 className="text-xl font-semibold">Certificate Editor</h1>
          </div>
          <div className="flex items-center gap-2">
            {row && (
              <Button
                variant="outline"
                onClick={() =>
                  router.push(
                    `/dashboard/certificates/names/${row.id}/template`
                  )
                }
                title="Open full template editor"
              >
                <Palette className="w-4 h-4 mr-2" />
                Edit Template
              </Button>
            )}
            <Button onClick={onSaveCore}>
              <Save className="w-4 h-4 mr-1" />
              Save
            </Button>
          </div>
        </div>

        {isLoading && (
          <Card className="p-4">
            <CardContent>Loading…</CardContent>
          </Card>
        )}

        {!isLoading && row && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* LEFT: Live preview + sections (draggable / inline edit) */}
            <div className="lg:col-span-2 space-y-6">
              <Card className="p-0 overflow-hidden">
                <div className="p-5 border-b bg-sky-50">
                  <div className="flex items-center gap-3 mb-2">
                    <Badge className={levelBadgeClass(level)}>{level}</Badge>
                    <div className="flex items-center gap-2 text-green-700">
                      <CheckCircle2 className="w-5 h-5" />
                      <span className="font-medium">IPv6Forum Certified</span>
                    </div>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-bold">
                        {name || "Untitled certificate"}
                      </h2>
                      <div className="mt-1 text-sm">
                        <span className="font-semibold">Code:</span>{" "}
                        {code || "—"}
                        <span className="ml-3 font-semibold">Status:</span>{" "}
                        {statusText(status)}
                        <span className="ml-3 font-semibold">Domain:</span>{" "}
                        {domainLabel(domain)}
                        {price ? (
                          <>
                            <span className="ml-3 font-semibold">Price:</span>{" "}
                            {price}
                          </>
                        ) : null}
                      </div>
                    </div>
                    <div className="relative h-20 w-28 bg-white rounded border flex items-center justify-center">
                      <Image
                        src={logoUrl || Placeholder}
                        alt="Certificate Logo"
                        fill
                        className="object-contain p-1"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-5">
                  {/* Eligibility */}
                  <div className="grid gap-2 text-sm">
                    <div className="text-muted-foreground">
                      Eligibility Criteria
                    </div>
                    <Separator />
                    <ul className="list-disc pl-5 space-y-1">
                      {eligList.length ? (
                        eligList.map((it, i) => <li key={i}>{it}</li>)
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </ul>
                  </div>

                  {/* Sections */}
                  <div className="mt-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold">Sections</div>
                      <Button variant="outline" size="sm" onClick={saveOrder}>
                        <Save className="w-4 h-4 mr-1" />
                        Save Order
                      </Button>
                    </div>

                    {sections.length === 0 ? (
                      <Card className="p-4 text-muted-foreground">
                        No sections yet.
                      </Card>
                    ) : (
                      <div className="space-y-3">
                        {sections.map((s) => {
                          const isEditing = editingId === s.id;
                          return (
                            <div
                              key={s.id}
                              draggable
                              onDragStart={() => onDragStart(s.id)}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={() => onDrop(s.id)}
                              className="group rounded-xl border bg-white/90 p-4 flex items-start gap-3"
                              title="Drag to reorder"
                            >
                              <div className="pt-1 text-slate-400 cursor-move">
                                <GripVertical className="w-4 h-4" />
                              </div>

                              <div className="flex-1">
                                {!isEditing ? (
                                  <>
                                    <div className="flex items-start justify-between gap-4">
                                      <div>
                                        <div className="text-sm font-semibold">
                                          {s.title}
                                        </div>
                                        <div className="text-[11px] text-muted-foreground">
                                          {(s.type || "CUSTOM") +
                                            " • Order " +
                                            s.order_index}
                                        </div>
                                      </div>
                                      <div className="flex gap-2 shrink-0">
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() => {
                                            const list = sections.slice();
                                            const idx = list.findIndex(
                                              (x) => x.id === s.id
                                            );
                                            if (idx > -1) {
                                              const [m] = list.splice(idx, 1);
                                              list.unshift(m);
                                              const normalized = list.map(
                                                (it, i) => ({
                                                  ...it,
                                                  order_index: i + 1,
                                                })
                                              );
                                              setSections(normalized);
                                            }
                                          }}
                                          title="Move to top (local)"
                                        >
                                          <ArrowUp className="w-4 h-4 mr-1" />
                                          Top
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() => startEdit(s)}
                                        >
                                          <Pencil className="w-4 h-4 mr-1" />
                                          Edit
                                        </Button>

                                        {/* Delete with AlertDialog */}
                                        <AlertDialog>
                                          <AlertDialogTrigger asChild>
                                            <Button
                                              size="sm"
                                              variant="destructive"
                                            >
                                              <Trash2 className="w-4 h-4 mr-1" />
                                              Delete
                                            </Button>
                                          </AlertDialogTrigger>
                                          <AlertDialogContent>
                                            <AlertDialogHeader>
                                              <AlertDialogTitle>
                                                Delete this section?
                                              </AlertDialogTitle>
                                              <AlertDialogDescription>
                                                This action cannot be undone.
                                              </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                              <AlertDialogCancel>
                                                Cancel
                                              </AlertDialogCancel>
                                              <AlertDialogAction
                                                onClick={() =>
                                                  deleteSection(s.id)
                                                }
                                              >
                                                Delete
                                              </AlertDialogAction>
                                            </AlertDialogFooter>
                                          </AlertDialogContent>
                                        </AlertDialog>
                                      </div>
                                    </div>
                                    <div className="mt-2 whitespace-pre-line text-sm">
                                      {s.content?.trim() || "—"}
                                    </div>
                                  </>
                                ) : (
                                  <div className="space-y-2">
                                    <div className="grid gap-1.5">
                                      <Label>Title</Label>
                                      <Input
                                        value={editTitle}
                                        onChange={(e) =>
                                          setEditTitle(e.target.value)
                                        }
                                      />
                                    </div>
                                    <div className="grid gap-1.5">
                                      <Label>Type</Label>
                                      <select
                                        className="h-9 rounded-md border px-3 text-sm bg-background w-full"
                                        value={editType ?? ""}
                                        onChange={(e) =>
                                          setEditType(
                                            (e.target.value ||
                                              null) as SectionTypeUnion
                                          )
                                        }
                                      >
                                        <option value="">(none)</option>
                                        <option value="INTRO">INTRO</option>
                                        <option value="LEARNING_OUTCOMES">
                                          LEARNING_OUTCOMES
                                        </option>
                                        <option value="PREREQS">PREREQS</option>
                                        <option value="HANDS_ON">
                                          HANDS_ON
                                        </option>
                                        <option value="CUSTOM">CUSTOM</option>
                                      </select>
                                    </div>
                                    <div className="grid gap-1.5">
                                      <Label>Content</Label>
                                      <textarea
                                        className="w-full h-28 rounded-md border px-3 py-2 text-sm bg-background"
                                        value={editContent}
                                        onChange={(e) =>
                                          setEditContent(e.target.value)
                                        }
                                      />
                                    </div>
                                    <div className="flex gap-2">
                                      <Button
                                        size="sm"
                                        onClick={() => saveEdit(s.id)}
                                      >
                                        <Check className="w-4 h-4 mr-1" />
                                        Save
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={cancelEdit}
                                      >
                                        Cancel
                                      </Button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            </div>

            {/* RIGHT: Edit tabs (Certificate / Details / Sections) */}
            <div className="lg:col-span-1">
              <Card className="p-0">
                <Tabs defaultValue="certificate">
                  <div className="px-4 pt-3">
                    <TabsList className="grid grid-cols-3 w-full">
                      <TabsTrigger value="certificate">Certificate</TabsTrigger>
                      <TabsTrigger value="details">Details</TabsTrigger>
                      <TabsTrigger value="sections">Sections</TabsTrigger>
                    </TabsList>
                  </div>

                  {/* Certificate core fields (includes Code) */}
                  <TabsContent value="certificate" className="p-4">
                    <div className="grid gap-3">
                      <div>
                        <Label>Code (required, unique)</Label>
                        <Input
                          value={code}
                          onChange={(e) => setCode(e.target.value)}
                          placeholder="e.g. CNEG"
                        />
                      </div>
                      <div>
                        <Label>Name</Label>
                        <Input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>Type</Label>
                        <select
                          className="h-9 rounded-md border px-3 text-sm bg-background w-full"
                          value={type}
                          onChange={(e) =>
                            setType((e.target.value as StrictType) || "OTHERS")
                          }
                        >
                          {TYPE_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <Label>Price</Label>
                        <Input
                          value={price}
                          onChange={(e) => setPrice(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>Status</Label>
                        <select
                          className="h-9 rounded-md border px-3 text-sm bg-background w-full"
                          value={String(status)}
                          onChange={(e) =>
                            setStatus(Number(e.target.value) ? 1 : 0)
                          }
                        >
                          <option value="1">Active</option>
                          <option value="0">Inactive</option>
                        </select>
                      </div>
                      <div>
                        <Label>Domain</Label>
                        <select
                          className="h-9 rounded-md border px-3 text-sm bg-background w-full"
                          value={domain}
                          onChange={(e) =>
                            setDomain(e.target.value as AdminCert["domain"])
                          }
                        >
                          <option value="IPV6">IPv6</option>
                          <option value="FIVE_G">5G</option>
                          <option value="IOT">IOT</option>
                          <option value="OTHERS">OTHERS</option>
                        </select>
                      </div>

                      {/* Eligibility list editor */}
                      <div className="grid gap-1.5">
                        <Label>Eligibility Criteria</Label>
                        <div className="space-y-2">
                          {eligList.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <Input
                                value={item}
                                onChange={(e) => {
                                  const next = eligList.slice();
                                  next[idx] = e.target.value;
                                  setEligList(next);
                                }}
                                placeholder={`Criteria #${idx + 1}`}
                              />
                              <Button
                                variant="outline"
                                size="icon"
                                onClick={() => {
                                  const next = eligList.slice();
                                  next.splice(idx, 1);
                                  setEligList(next);
                                }}
                                title="Remove"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          ))}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="w-full"
                            onClick={() => setEligList([...eligList, ""])}
                          >
                            <Plus className="w-4 h-4 mr-1" />
                            Add criteria
                          </Button>
                        </div>
                      </div>

                      <div className="pt-2">
                        <Button onClick={onSaveCore}>
                          <Save className="w-4 h-4 mr-1" /> Save
                        </Button>
                      </div>
                    </div>
                  </TabsContent>

                  {/* Details: logo upload + URL */}
                  <TabsContent value="details" className="p-4">
                    <div className="grid gap-3">
                      <div className="flex items-center gap-3">
                        <div className="relative h-16 w-24 rounded border bg-white flex items-center justify-center">
                          <Image
                            src={logoUrl || Placeholder}
                            alt="Logo preview"
                            fill
                            className="object-contain p-1"
                          />
                        </div>
                        <div className="flex-1 grid gap-2">
                          <div className="flex gap-2">
                            <Input
                              value={logoUrl}
                              onChange={(e) => setLogoUrl(e.target.value)}
                              placeholder="https://… or /images/…"
                            />
                            <input
                              ref={fileRef}
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={handleFileChange}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => fileRef.current?.click()}
                              disabled={logoUploading}
                            >
                              <UploadIcon className="w-4 h-4 mr-1" />
                              {logoUploading ? "Uploading…" : "Upload"}
                            </Button>
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            Paste a URL or upload an image (endpoint returns a
                            public file URL).
                          </div>
                        </div>
                      </div>

                      <div className="pt-2">
                        <Button onClick={onSaveCore}>
                          <Save className="w-4 h-4 mr-1" /> Save
                        </Button>
                      </div>
                    </div>
                  </TabsContent>

                  {/* Sections: explicit add form on the RIGHT */}
                  <TabsContent value="sections" className="p-4">
                    <div className="grid gap-3">
                      <div>
                        <Label>New Section Title</Label>
                        <Input
                          value={secTitle}
                          onChange={(e) => setSecTitle(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>Type</Label>
                        <select
                          className="h-9 rounded-md border px-3 text-sm bg-background w-full"
                          value={secType ?? ""}
                          onChange={(e) =>
                            setSecType(
                              (e.target.value || null) as SectionTypeUnion
                            )
                          }
                        >
                          <option value="">(none)</option>
                          <option value="INTRO">INTRO</option>
                          <option value="LEARNING_OUTCOMES">
                            LEARNING_OUTCOMES
                          </option>
                          <option value="PREREQS">PREREQS</option>
                          <option value="HANDS_ON">HANDS_ON</option>
                          <option value="CUSTOM">CUSTOM</option>
                        </select>
                      </div>
                      <div>
                        <Label>Content (plain text)</Label>
                        <textarea
                          className="w-full h-28 rounded-md border px-3 py-2 text-sm bg-background"
                          value={secContent}
                          onChange={(e) => setSecContent(e.target.value)}
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <Button onClick={addSection}>
                          <Plus className="w-4 h-4 mr-1" /> Add Section
                        </Button>
                        <Button variant="outline" onClick={saveOrder}>
                          <Save className="w-4 h-4 mr-1" />
                          Save Order
                        </Button>
                      </div>

                      <Separator className="my-3" />
                      <div className="text-xs text-muted-foreground">
                        Drag sections in the preview to reorder. Click “Save
                        Order” to persist.
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
