// app/dashboard/event-management/new/page.tsx
"use client";

import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { getTimeZones } from "@vvo/tzdb";
import { ArrowLeft, Save, UploadCloud } from "lucide-react";

type Format = "ONSITE" | "ONLINE" | "HYBRID" | "";

const UPLOAD_ENDPOINT = "/api/events/uploads/image";

function formatOffset(mins: number) {
  const sign = mins >= 0 ? "+" : "-";
  const abs = Math.abs(mins);
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  return `GMT${sign}${hh}:${mm}`;
}

export default function NewEventPage() {
  return (
    <ProtectedRoute requiredRole="admin">
      <PageInner />
    </ProtectedRoute>
  );
}

function PageInner() {
  const router = useRouter();

  // Core
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");

  // Datetimes (use datetime-local for easier UX)
  const [startsAt, setStartsAt] = useState<string>("");
  const [endsAt, setEndsAt] = useState<string>("");

  // Timezone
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
  const [timezone, setTimezone] = useState<string>("Asia/Kuala_Lumpur");

  // Format & media/location
  const [format, setFormat] = useState<Format>("");
  const [imageUrl, setImageUrl] = useState("");
  const [venueName, setVenueName] = useState("");
  const [city, setCity] = useState("");
  const [state, setStateV] = useState("");
  const [country, setCountry] = useState("");
  const [mapUrl, setMapUrl] = useState("");

  // Registration/contact/capacity
  const [registrationUrl, setRegistrationUrl] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [capacity, setCapacity] = useState<number | "">("");
  const [isPublished, setIsPublished] = useState(false);

  // Upload ref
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

  const onCreate = async () => {
    if (!title.trim() || !slug.trim()) {
      toast.error("Title and slug are required");
      return;
    }
    try {
      const res = await fetch("/api/events/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          slug: slug.trim(),
          subtitle: subtitle || null,
          summary: summary || null,
          description: description || null,
          // Convert datetime-local ("YYYY-MM-DDTHH:mm") to ISO if present
          startsAt: startsAt ? new Date(startsAt).toISOString() : null,
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
          timezone: timezone || null,
          format: format || null,
          imageUrl: imageUrl || null,
          venueName: venueName || null,
          city: city || null,
          state: state || null,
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
        toast.error(j?.error || "Create failed");
        return;
      }
      toast.success("Event created");
      router.replace(`/dashboard/event-management/${j.id}`);
    } catch (err: any) {
      toast.error(err?.message || "Create failed");
    }
  };

  return (
    <div className="min-h-screen pt-4">
      <div className="container mx-auto px-4 sm:px-6 max-w-5xl">
        <div className="mb-5 flex items-center justify-between">
          <Button variant="outline" onClick={() => router.back()}>
            <ArrowLeft className="w-4 h-4 mr-1" />
            Back
          </Button>
          <div className="text-xl font-semibold">New Event</div>
          <div />
        </div>

        <Card>
          <CardContent className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Title*</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <Label>Slug* (unique)</Label>
              <Input value={slug} onChange={(e) => setSlug(e.target.value)} />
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
                value={timezone}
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
                value={format}
                onChange={(e) => setFormat(e.target.value as Format)}
              >
                <option value="">(none)</option>
                <option value="ONSITE">ONSITE</option>
                <option value="ONLINE">ONLINE</option>
                <option value="HYBRID">HYBRID</option>
              </select>
            </div>

            {/* Image URL + Upload (single row) */}
            <div className="md:col-span-2">
              <Label>Event Image</Label>
              <div className="mt-1 grid grid-cols-[1fr_auto] gap-2">
                <Input
                  placeholder="https://…"
                  value={imageUrl}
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
                  <Button type="button" variant="outline" onClick={onPickImage}>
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
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
              />
            </div>
            <div>
              <Label>City</Label>
              <Input value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <div>
              <Label>State</Label>
              <Input
                value={state}
                onChange={(e) => setStateV(e.target.value)}
              />
            </div>
            <div>
              <Label>Country</Label>
              <Input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              />
            </div>

            <div>
              <Label>Map URL</Label>
              <Input
                value={mapUrl}
                onChange={(e) => setMapUrl(e.target.value)}
              />
            </div>
            <div>
              <Label>Registration URL</Label>
              <Input
                value={registrationUrl}
                onChange={(e) => setRegistrationUrl(e.target.value)}
              />
            </div>
            <div>
              <Label>Contact Email</Label>
              <Input
                type="email"
                value={contactEmail}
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

            <div className="md:col-span-2 pt-2">
              <Button onClick={onCreate}>
                <Save className="w-4 h-4 mr-1" />
                Create
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
