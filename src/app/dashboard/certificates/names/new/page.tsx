"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

import Placeholder from "@/assets/placeholder.png";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CheckCircle2,
  Plus,
  Save,
  Upload as UploadIcon,
  X,
} from "lucide-react";

const TYPE_OPTIONS = ["GOLD", "SILVER", "TRAINER", "OTHERS"] as const;
type StrictType = (typeof TYPE_OPTIONS)[number];
type DomainLabel = "IPv6" | "5G" | "IOT" | "OTHERS";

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

export default function NewCertificatePage() {
  const router = useRouter();

  // NEW: Code (required)
  const [code, setCode] = useState("");

  // Form state
  const [name, setName] = useState("");
  const [type, setType] = useState<StrictType>("OTHERS");
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState<0 | 1>(1);
  const [domain, setDomain] = useState<DomainLabel>("IPv6");

  // Eligibility as an editable list
  const [eligList, setEligList] = useState<string[]>([""]);

  // Logo
  const [logoUrl, setLogoUrl] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handlePickFile = () => fileRef.current?.click();
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", f);
      const res = await fetch("/api/uploads/cert-logos", {
        method: "POST",
        body: form,
      });
      if (!res.ok) throw new Error("Upload failed");
      const j = (await res.json().catch(() => ({}))) as { url?: string };
      if (!j?.url) throw new Error("Upload did not return a URL");
      setLogoUrl(j.url);
      toast.success("Logo uploaded");
    } catch (err: any) {
      toast.error(err?.message || "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const create = async () => {
    const co = code.trim().toUpperCase();
    if (!co) return toast.error("Code is required");
    if (!name.trim()) return toast.error("Name is required");

    const eligibility_criteria = eligList
      .map((s) => s.trim())
      .filter(Boolean)
      .join("\n");

    const res = await fetch("/api/certificates/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // NOTE: sending `code` (backend should persist it)
      body: JSON.stringify({
        code: co,
        name,
        type, // stored free text in schema
        price,
        status,
        domain, // admin route coerces to enum
        eligibility_criteria,
        certificate_logo: logoUrl || null,
      }),
    });
    const j = await res.json();
    if (!res.ok || !j?.ok) {
      toast.error(j?.error || "Create failed");
      return;
    }
    toast.success("Certificate created");
    router.replace(`/dashboard/certificates/names/${j.id}`);
  };

  return (
    <div className="min-h-screen pt-4">
      <div className="container mx-auto px-4 sm:px-6">
        <h1 className="text-xl font-semibold mb-4">New Certificate</h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* LEFT: Live Preview */}
          <div className="lg:col-span-2">
            <Card className="overflow-hidden">
              <div className="p-5 border-b bg-sky-50">
                <div className="flex items-center gap-3 mb-2">
                  <Badge className={levelBadgeClass(type)}>{type}</Badge>
                  <div className="flex items-center gap-2 text-green-700">
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="font-medium">IPv6Forum Certified</span>
                  </div>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-bold">
                      {name.trim() || "Untitled certificate"}
                    </h2>
                    <div className="mt-1 text-sm">
                      <span className="font-semibold">Code:</span>{" "}
                      {code.trim().toUpperCase() || "—"}
                      <span className="ml-3 font-semibold">Status:</span>{" "}
                      {status === 1 ? "Active" : "Inactive"}
                      <span className="ml-3 font-semibold">Domain:</span>{" "}
                      {domain}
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

              <CardContent className="p-5">
                <div className="grid gap-2 text-sm">
                  <div className="text-muted-foreground">
                    Eligibility Criteria
                  </div>
                  <ul className="list-disc pl-5 space-y-1">
                    {eligList.filter((s) => s.trim()).length ? (
                      eligList
                        .filter((s) => s.trim())
                        .map((it, i) => <li key={i}>{it}</li>)
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* RIGHT: Create Form */}
          <div className="lg:col-span-1">
            <Card>
              <CardContent className="p-4 grid gap-4">
                <div>
                  <Label>
                    Code <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g. CNEG"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Short unique code printed on serials (e.g., CNEG, CNES).
                  </p>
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
                    onChange={(e) => setStatus(Number(e.target.value) ? 1 : 0)}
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
                    onChange={(e) => setDomain(e.target.value as DomainLabel)}
                  >
                    <option value="IPv6">IPv6</option>
                    <option value="5G">5G</option>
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
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => {
                            const next = eligList.slice();
                            next.splice(idx, 1);
                            setEligList(next.length ? next : [""]);
                          }}
                          title="Remove"
                        >
                          <X className="w-4 h-4" />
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

                {/* Logo upload + URL */}
                <div className="grid gap-1.5">
                  <Label>Certificate Logo</Label>
                  <div className="flex items-center gap-2">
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
                      onClick={handlePickFile}
                      disabled={uploading}
                    >
                      <UploadIcon className="w-4 h-4 mr-1" />
                      {uploading ? "Uploading…" : "Upload"}
                    </Button>
                  </div>
                </div>

                <div className="pt-1">
                  <Button onClick={create} className="w-full">
                    <Save className="w-4 h-4 mr-1" /> Create
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
