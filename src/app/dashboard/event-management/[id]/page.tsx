// app/dashboard/event-management/[id]/page.tsx
"use client";

import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { getTimeZones } from "@vvo/tzdb";
import {
  ArrowLeft,
  ArrowUp,
  GripVertical,
  Pencil,
  Plus,
  Save,
  Trash2,
  UploadCloud,
} from "lucide-react";

type Format = "ONSITE" | "ONLINE" | "HYBRID" | null;

type Ticket = {
  id: string;
  name: string | null;
  price: string | null;
  currency: string | null;
  includes: string | null;
  capacity: number | null;
  salesUrl: string | null;
  isActive: boolean;
};

type Section = {
  id: string;
  title: string;
  body: string | null;
  type: string | null;
  order: number;
};

type AdminEvent = {
  id: string;
  title: string;
  slug: string;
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
  mapUrl: string | null;
  registrationUrl: string | null;
  contactEmail: string | null;
  capacity: number | null;
  isPublished: boolean;
  tickets: Ticket[];
  miscSections: Section[];
};

const fetcher = (u: string) =>
  fetch(u, { cache: "no-store" }).then((r) => r.json());

function formatOffset(mins: number) {
  const sign = mins >= 0 ? "+" : "-";
  const abs = Math.abs(mins);
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  return `GMT${sign}${hh}:${mm}`;
}

const UPLOAD_ENDPOINT = "/api/events/uploads/image"; // <-- adjust to your backend

export default function AdminEventEditorPage() {
  return (
    <ProtectedRoute requiredRole="admin">
      <PageInner />
    </ProtectedRoute>
  );
}

function PageInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const api = useMemo(() => `/api/events/admin/${id}`, [id]);
  const { data, isLoading, mutate } = useSWR<{ ok: boolean; data: AdminEvent }>(
    api,
    fetcher
  );
  const row = data?.data;

  // ---------- Core fields ----------
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");

  // use datetime-local controls, keep local string
  const [startsAt, setStartsAt] = useState<string>("");
  const [endsAt, setEndsAt] = useState<string>("");

  // Timezone dropdown
  const tzOptions = useMemo(() => {
    const zones = getTimeZones();
    return zones
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((z) => ({
        value: z.name,
        label: `${formatOffset(z.currentTimeOffsetInMinutes)} — ${z.name}`,
      }));
  }, []);
  const [timezone, setTimezone] = useState<string>("");

  const [format, setFormat] = useState<Format>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [venueName, setVenueName] = useState("");
  const [city, setCity] = useState("");
  const [stateV, setStateV] = useState("");
  const [country, setCountry] = useState("");
  const [mapUrl, setMapUrl] = useState("");
  const [registrationUrl, setRegistrationUrl] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [capacity, setCapacity] = useState<number | "">("");
  const [isPublished, setIsPublished] = useState(false);

  // ---------- Sections ----------
  const [sections, setSections] = useState<Section[]>([]);
  const [dragId, setDragId] = useState<string | null>(null);
  const [editSid, setEditSid] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editType, setEditType] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");

  // New section
  const [secTitle, setSecTitle] = useState("");
  const [secType, setSecType] = useState<string | null>(null);
  const [secBody, setSecBody] = useState("");

  // ---------- Tickets ----------
  const [newTicket, setNewTicket] = useState({
    name: "",
    price: "",
    currency: "",
    includes: "",
    capacity: "",
    salesUrl: "",
    isActive: true,
  });

  // Upload
  const fileRef = useRef<HTMLInputElement | null>(null);
  const onPickImage = () => fileRef.current?.click();
  const onUploadImage = async (file: File) => {
    const data = new FormData();
    data.append("file", file);
    try {
      const res = await fetch(UPLOAD_ENDPOINT, { method: "POST", body: data });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j?.url) {
        toast.error(j?.error || "Image upload failed");
        return;
      }
      setImageUrl(j.url);
      toast.success("Image uploaded");
    } catch (e: any) {
      toast.error(e?.message || "Image upload failed");
    }
  };

  useEffect(() => {
    if (!row) return;
    setTitle(row.title ?? "");
    setSlug(row.slug ?? "");
    setSubtitle(row.subtitle ?? "");
    setSummary(row.summary ?? "");
    setDescription(row.description ?? "");

    // Convert ISO -> datetime-local friendly string: YYYY-MM-DDTHH:mm
    const isoToLocal = (iso: string | null) =>
      iso ? new Date(iso).toISOString().slice(0, 16) : "";

    setStartsAt(isoToLocal(row.startsAt));
    setEndsAt(isoToLocal(row.endsAt));

    setTimezone(row.timezone ?? "Asia/Kuala_Lumpur");
    setFormat(row.format ?? null);
    setImageUrl(row.imageUrl ?? "");
    setVenueName(row.venueName ?? "");
    setCity(row.city ?? "");
    setStateV(row.state ?? "");
    setCountry(row.country ?? "");
    setMapUrl(row.mapUrl ?? "");
    setRegistrationUrl(row.registrationUrl ?? "");
    setContactEmail(row.contactEmail ?? "");
    setCapacity(row.capacity ?? "");
    setIsPublished(Boolean(row.isPublished));
    setSections(
      (row.miscSections || [])
        .slice()
        .sort((a: Section, b: Section) => (a.order ?? 0) - (b.order ?? 0))
    );
  }, [row]);

  const saveCore = async () => {
    if (!row) return;
    try {
      const res = await fetch(`/api/events/admin/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug,
          subtitle: subtitle || null,
          summary: summary || null,
          description: description || null,
          startsAt: startsAt ? new Date(startsAt).toISOString() : null,
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
          timezone: timezone || null,
          format: format || null,
          imageUrl: imageUrl || null,
          venueName: venueName || null,
          city: city || null,
          state: stateV || null,
          country: country || null,
          mapUrl: mapUrl || null,
          registrationUrl: registrationUrl || null,
          contactEmail: contactEmail || null,
          capacity: capacity === "" ? null : Number(capacity),
          isPublished,
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) {
        toast.error(j?.error || "Save failed");
        return;
      }
      toast.success("Saved");
      mutate();
    } catch (err: any) {
      toast.error(err?.message || "Save failed");
    }
  };

  // ---------- Sections actions ----------
  const addSection = async () => {
    if (!row) return;
    if (!secTitle.trim()) {
      toast.error("Section title is required");
      return;
    }
    try {
      const res = await fetch(`/api/events/admin/${row.id}/sections`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: secTitle.trim(),
          body: secBody.trim() || null,
          type: secType,
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) {
        toast.error(j?.error || "Add section failed");
        return;
      }
      setSecTitle("");
      setSecType(null);
      setSecBody("");
      toast.success("Section added");
      mutate();
    } catch (err: any) {
      toast.error(err?.message || "Add section failed");
    }
  };

  const startEdit = (s: Section) => {
    setEditSid(s.id);
    setEditTitle(s.title);
    setEditType(s.type);
    setEditBody(s.body ?? "");
  };
  const cancelEdit = () => {
    setEditSid(null);
    setEditTitle("");
    setEditType(null);
    setEditBody("");
  };
  const saveEdit = async (sid: string) => {
    if (!row) return;
    if (!editTitle.trim()) {
      toast.error("Title is required");
      return;
    }
    try {
      const res = await fetch(`/api/events/admin/${row.id}/sections/${sid}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          body: editBody.trim() || null,
          type: editType,
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) {
        toast.error(j?.error || "Update failed");
        return;
      }
      toast.success("Section updated");
      cancelEdit();
      mutate();
    } catch (err: any) {
      toast.error(err?.message || "Update failed");
    }
  };
  const deleteSection = async (sid: string) => {
    if (!row) return;
    const ok = confirm("Delete this section? This cannot be undone.");
    if (!ok) return;
    try {
      const res = await fetch(`/api/events/admin/${row.id}/sections/${sid}`, {
        method: "DELETE",
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) {
        toast.error(j?.error || "Delete failed");
        return;
      }
      toast.success("Section deleted");
      mutate();
    } catch (err: any) {
      toast.error(err?.message || "Delete failed");
    }
  };

  // drag reordering
  const onDragStart = (sid: string) => setDragId(sid);
  const onDrop = (overId: string) => {
    if (!dragId || dragId === overId) return;
    const list = sections.slice();
    const from = list.findIndex((s) => s.id === dragId);
    const to = list.findIndex((s) => s.id === overId);
    if (from < 0 || to < 0) return;
    const [m] = list.splice(from, 1);
    list.splice(to, 0, m);
    const normalized = list.map((s, i) => ({ ...s, order: i + 1 }));
    setSections(normalized);
    setDragId(null);
  };
  const saveOrder = async () => {
    if (!row) return;
    const desired = sections.map((s) => s.id);
    try {
      for (let i = desired.length - 1; i >= 0; i--) {
        const moveToTopId = desired[i];
        const res = await fetch(`/api/events/admin/${row.id}/sections`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ moveToTopId }),
        });
        const j = await res.json();
        if (!res.ok || !j?.ok) throw new Error(j?.error || "Reorder failed");
      }
      toast.success("Order saved");
      mutate();
    } catch (err: any) {
      toast.error(err?.message || "Order save failed");
    }
  };

  // ---------- Tickets actions ----------
  const addTicket = async () => {
    if (!row) return;
    if (!newTicket.name.trim()) {
      toast.error("Ticket name is required");
      return;
    }
    try {
      const res = await fetch(`/api/events/admin/${row.id}/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newTicket,
          price: newTicket.price ? newTicket.price : null,
          capacity: newTicket.capacity ? Number(newTicket.capacity) : null,
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) {
        toast.error(j?.error || "Create ticket failed");
        return;
      }
      toast.success("Ticket created");
      setNewTicket({
        name: "",
        price: "",
        currency: "",
        includes: "",
        capacity: "",
        salesUrl: "",
        isActive: true,
      });
      mutate();
    } catch (err: any) {
      toast.error(err?.message || "Create ticket failed");
    }
  };

  const updateTicket = async (t: Ticket) => {
    if (!row) return;
    try {
      const res = await fetch(`/api/events/admin/${row.id}/tickets/${t.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(t),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) {
        toast.error(j?.error || "Update failed");
        return;
      }
      toast.success("Ticket updated");
      mutate();
    } catch (err: any) {
      toast.error(err?.message || "Update failed");
    }
  };

  const deleteTicket = async (tid: string) => {
    if (!row) return;
    const ok = confirm("Delete this ticket?");
    if (!ok) return;
    try {
      const res = await fetch(`/api/events/admin/${row.id}/tickets/${tid}`, {
        method: "DELETE",
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) {
        toast.error(j?.error || "Delete failed");
        return;
      }
      toast.success("Ticket deleted");
      mutate();
    } catch (err: any) {
      toast.error(err?.message || "Delete failed");
    }
  };

  return (
    <div className="min-h-screen pt-4">
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl">
        <div className="mb-5 flex items-center justify-between">
          <Button variant="outline" onClick={() => router.back()}>
            <ArrowLeft className="w-4 h-4 mr-1" />
            Back
          </Button>
          <div className="text-xl font-semibold">Event Editor</div>
          <Button onClick={saveCore}>
            <Save className="w-4 h-4 mr-1" />
            Save
          </Button>
        </div>

        {isLoading && (
          <Card>
            <CardContent className="p-4">Loading…</CardContent>
          </Card>
        )}

        {!isLoading && row && (
          <Card className="p-0">
            <Tabs defaultValue="event">
              <div className="px-4 pt-3">
                <TabsList className="grid grid-cols-3 w-full">
                  <TabsTrigger value="event">Event</TabsTrigger>
                  <TabsTrigger value="tickets">Tickets</TabsTrigger>
                  <TabsTrigger value="sections">Sections</TabsTrigger>
                </TabsList>
              </div>

              {/* -------- Event core -------- */}
              <TabsContent
                value="event"
                className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                <div>
                  <Label>Title</Label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Slug</Label>
                  <Input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                  />
                </div>

                <div className="md:col-span-2">
                  <Label>Subtitle</Label>
                  <Input
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                  />
                </div>

                <div className="md:col-span-2">
                  <Label>Summary</Label>
                  <Textarea
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                  />
                </div>

                <div className="md:col-span-2">
                  <Label>Description</Label>
                  <Textarea
                    className="h-40"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div>
                  <Label>Starts At</Label>
                  <Input
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Ends At</Label>
                  <Input
                    type="datetime-local"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                  />
                </div>

                <div>
                  <Label>Timezone (IANA)</Label>
                  <select
                    className="w-full h-9 rounded-md border px-3 text-sm bg-background"
                    value={timezone ?? ""}
                    onChange={(e) => setTimezone(e.target.value)}
                  >
                    {tzOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label>Format</Label>
                  <select
                    className="w-full h-9 rounded-md border px-3 text-sm bg-background"
                    value={format ?? ""}
                    onChange={(e) => setFormat((e.target.value as any) || null)}
                  >
                    <option value="">(none)</option>
                    <option value="ONSITE">ONSITE</option>
                    <option value="ONLINE">ONLINE</option>
                    <option value="HYBRID">HYBRID</option>
                  </select>
                </div>

                {/* Image URL + Upload unified row */}
                <div className="md:col-span-2">
                  <Label>Event Image</Label>
                  <div className="mt-1 grid grid-cols-[1fr_auto] gap-2">
                    <Input
                      placeholder="https://…"
                      value={imageUrl ?? ""}
                      onChange={(e) => setImageUrl(e.target.value)}
                    />
                    <div>
                      <input
                        ref={fileRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) onUploadImage(f);
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={onPickImage}
                      >
                        <UploadCloud className="w-4 h-4 mr-1" />
                        Upload
                      </Button>
                    </div>
                  </div>
                  {imageUrl && (
                    <p className="mt-1 text-xs text-muted-foreground break-all">
                      {imageUrl}
                    </p>
                  )}
                </div>

                <div>
                  <Label>Venue Name</Label>
                  <Input
                    value={venueName ?? ""}
                    onChange={(e) => setVenueName(e.target.value)}
                  />
                </div>
                <div>
                  <Label>City</Label>
                  <Input
                    value={city ?? ""}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                <div>
                  <Label>State</Label>
                  <Input
                    value={stateV ?? ""}
                    onChange={(e) => setStateV(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Country</Label>
                  <Input
                    value={country ?? ""}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </div>

                <div>
                  <Label>Map URL</Label>
                  <Input
                    value={mapUrl ?? ""}
                    onChange={(e) => setMapUrl(e.target.value)}
                  />
                </div>

                <div>
                  <Label>Registration URL</Label>
                  <Input
                    value={registrationUrl ?? ""}
                    onChange={(e) => setRegistrationUrl(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Contact Email</Label>
                  <Input
                    type="email"
                    value={contactEmail ?? ""}
                    onChange={(e) => setContactEmail(e.target.value)}
                  />
                </div>

                <div>
                  <Label>Capacity</Label>
                  <Input
                    inputMode="numeric"
                    value={capacity}
                    onChange={(e) =>
                      setCapacity(e.target.value ? Number(e.target.value) : "")
                    }
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="isPublished"
                    type="checkbox"
                    className="h-4 w-4"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                  />
                  <Label htmlFor="isPublished">Published</Label>
                </div>

                <div className="md:col-span-2">
                  <Button onClick={saveCore}>
                    <Save className="w-4 h-4 mr-1" />
                    Save
                  </Button>
                </div>
              </TabsContent>

              {/* -------- Tickets -------- */}
              <TabsContent value="tickets" className="p-4 space-y-4">
                <Card>
                  <CardContent className="p-4 space-y-3">
                    {(row.tickets || []).map((t) => (
                      <div
                        key={t.id}
                        className="grid grid-cols-1 md:grid-cols-6 gap-2 border p-3 rounded-lg"
                      >
                        <div className="md:col-span-2">
                          <Label>Name</Label>
                          <Input
                            defaultValue={t.name ?? ""}
                            onBlur={(e) =>
                              updateTicket({ ...t, name: e.target.value })
                            }
                          />
                        </div>
                        <div>
                          <Label>Price</Label>
                          <Input
                            defaultValue={t.price ?? ""}
                            onBlur={(e) =>
                              updateTicket({ ...t, price: e.target.value })
                            }
                          />
                        </div>
                        <div>
                          <Label>Currency</Label>
                          <Input
                            defaultValue={t.currency ?? ""}
                            onBlur={(e) =>
                              updateTicket({ ...t, currency: e.target.value })
                            }
                          />
                        </div>
                        <div>
                          <Label>Capacity</Label>
                          <Input
                            defaultValue={t.capacity ?? ""}
                            onBlur={(e) =>
                              updateTicket({
                                ...t,
                                capacity: Number(e.target.value) || null,
                              })
                            }
                          />
                        </div>
                        <div>
                          <Label>Active</Label>
                          <select
                            className="w-full h-9 rounded-md border px-3 text-sm bg-background"
                            defaultValue={t.isActive ? "1" : "0"}
                            onBlur={(e) =>
                              updateTicket({
                                ...t,
                                isActive: e.target.value === "1",
                              })
                            }
                          >
                            <option value="1">Yes</option>
                            <option value="0">No</option>
                          </select>
                        </div>
                        <div className="md:col-span-3">
                          <Label>Includes</Label>
                          <Textarea
                            defaultValue={t.includes ?? ""}
                            onBlur={(e) =>
                              updateTicket({ ...t, includes: e.target.value })
                            }
                          />
                        </div>
                        <div className="md:col-span-2">
                          <Label>Sales URL</Label>
                          <Input
                            defaultValue={t.salesUrl ?? ""}
                            onBlur={(e) =>
                              updateTicket({ ...t, salesUrl: e.target.value })
                            }
                          />
                        </div>
                        <div className="flex items-end justify-end">
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => deleteTicket(t.id)}
                          >
                            <Trash2 className="w-4 h-4 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                {/* add ticket */}
                <Card>
                  <CardContent className="p-4 grid grid-cols-1 md:grid-cols-6 gap-2">
                    <div className="md:col-span-2">
                      <Label>New Ticket Name</Label>
                      <Input
                        value={newTicket.name}
                        onChange={(e) =>
                          setNewTicket({ ...newTicket, name: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label>Price</Label>
                      <Input
                        value={newTicket.price}
                        onChange={(e) =>
                          setNewTicket({ ...newTicket, price: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label>Currency</Label>
                      <Input
                        value={newTicket.currency}
                        onChange={(e) =>
                          setNewTicket({
                            ...newTicket,
                            currency: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label>Capacity</Label>
                      <Input
                        value={newTicket.capacity}
                        onChange={(e) =>
                          setNewTicket({
                            ...newTicket,
                            capacity: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label>Active</Label>
                      <select
                        className="w-full h-9 rounded-md border px-3 text-sm bg-background"
                        value={newTicket.isActive ? "1" : "0"}
                        onChange={(e) =>
                          setNewTicket({
                            ...newTicket,
                            isActive: e.target.value === "1",
                          })
                        }
                      >
                        <option value="1">Yes</option>
                        <option value="0">No</option>
                      </select>
                    </div>
                    <div className="md:col-span-3">
                      <Label>Includes</Label>
                      <Textarea
                        value={newTicket.includes}
                        onChange={(e) =>
                          setNewTicket({
                            ...newTicket,
                            includes: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="md:col-span-2">
                      <Label>Sales URL</Label>
                      <Input
                        value={newTicket.salesUrl}
                        onChange={(e) =>
                          setNewTicket({
                            ...newTicket,
                            salesUrl: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="md:col-span-1 flex items-end">
                      <Button onClick={addTicket} className="w-full">
                        <Plus className="w-4 h-4 mr-1" />
                        Add
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* -------- Sections -------- */}
              <TabsContent value="sections" className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="font-semibold">Sections</div>
                  <Button variant="outline" size="sm" onClick={saveOrder}>
                    <Save className="w-4 h-4 mr-1" />
                    Save Order
                  </Button>
                </div>

                {sections.length === 0 ? (
                  <Card>
                    <CardContent className="p-4 text-muted-foreground">
                      No sections yet.
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {sections.map((s) => {
                      const isEditing = editSid === s.id;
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
                                        s.order}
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
                                              order: i + 1,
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
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      onClick={() => deleteSection(s.id)}
                                    >
                                      <Trash2 className="w-4 h-4 mr-1" />
                                      Delete
                                    </Button>
                                  </div>
                                </div>
                                <div className="mt-2 whitespace-pre-line text-sm">
                                  {s.body?.trim() || "—"}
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
                                  <Input
                                    value={editType ?? ""}
                                    onChange={(e) =>
                                      setEditType(e.target.value || null)
                                    }
                                  />
                                </div>
                                <div className="grid gap-1.5">
                                  <Label>Body</Label>
                                  <Textarea
                                    className="h-28"
                                    value={editBody}
                                    onChange={(e) =>
                                      setEditBody(e.target.value)
                                    }
                                  />
                                </div>
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    onClick={() => saveEdit(s.id)}
                                  >
                                    <Save className="w-4 h-4 mr-1" />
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

                {/* Add new section */}
                <Card>
                  <CardContent className="p-4 grid gap-3">
                    <div>
                      <Label>New Section Title</Label>
                      <Input
                        value={secTitle}
                        onChange={(e) => setSecTitle(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label>Type</Label>
                      <Input
                        value={secType ?? ""}
                        onChange={(e) => setSecType(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label>Body</Label>
                      <Textarea
                        className="h-28"
                        value={secBody}
                        onChange={(e) => setSecBody(e.target.value)}
                      />
                    </div>
                    <div>
                      <Button onClick={addSection}>
                        <Plus className="w-4 h-4 mr-1" />
                        Add Section
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </Card>
        )}
      </div>
    </div>
  );
}
