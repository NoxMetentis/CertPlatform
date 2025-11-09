"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Eye, Save, Upload as UploadIcon } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

type Props = {
  certId: number;
  code: string; // pass current code from your edit page state
  initial?: {
    asset_left_logo?: string | null;
    asset_right_logo?: string | null;
    asset_sign1?: string | null;
    asset_sign2?: string | null;
    show_sign1?: boolean | null;
    show_sign2?: boolean | null;
  };
  uploadEndpoint?: string; // default /api/uploads/cert-logos
};

export default function CertificateAssetsPanel({
  certId,
  code,
  initial,
  uploadEndpoint = "/api/uploads/cert-logos",
}: Props) {
  const [leftLogo, setLeftLogo] = useState(initial?.asset_left_logo ?? "");
  const [rightLogo, setRightLogo] = useState(initial?.asset_right_logo ?? "");
  const [sign1, setSign1] = useState(initial?.asset_sign1 ?? "");
  const [sign2, setSign2] = useState(initial?.asset_sign2 ?? "");
  const [showSign1, setShowSign1] = useState<boolean>(
    initial?.show_sign1 ?? true
  );
  const [showSign2, setShowSign2] = useState<boolean>(
    initial?.show_sign2 ?? true
  );

  const fileRefLeft = useRef<HTMLInputElement | null>(null);
  const fileRefRight = useRef<HTMLInputElement | null>(null);
  const fileRefS1 = useRef<HTMLInputElement | null>(null);
  const fileRefS2 = useRef<HTMLInputElement | null>(null);

  const onPick = (ref: React.RefObject<HTMLInputElement | null>) =>
    ref.current?.click();

  async function doUpload(file: File): Promise<string> {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(uploadEndpoint, { method: "POST", body: form });
    const j = await res.json();
    if (!res.ok || !j?.ok || !j?.url)
      throw new Error(j?.error || "Upload failed");
    return j.url as string;
  }

  const onFileChange =
    (
      setter: (url: string) => void,
      clearRef: React.RefObject<HTMLInputElement | null>
    ) =>
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const url = await doUpload(f);
        setter(url);
        toast.success("Uploaded");
      } catch (e: any) {
        toast.error(e?.message || "Upload failed");
      } finally {
        if (clearRef.current) clearRef.current.value = "";
      }
    };

  const onSave = async () => {
    if (!code.trim()) {
      toast.error("Code is required to save.");
      return;
    }
    const payload = {
      code: code.trim().toUpperCase(),
      asset_left_logo: leftLogo || null,
      asset_right_logo: rightLogo || null,
      asset_sign1: sign1 || null,
      asset_sign2: sign2 || null,
      show_sign1: !!showSign1,
      show_sign2: !!showSign2,
    };

    try {
      const res = await fetch(`/api/certificates/admin/${certId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Save failed");
      toast.success("Assets saved");
    } catch (e: any) {
      toast.error(e?.message || "Save failed");
    }
  };

  const onPreview = async () => {
    const body = {
      userId: 0,
      name: "template-preview.pdf",
      subpath: "previews",
      payload: {
        title: "Certificate of Achievement",
        subtitle: "Presented by IPv6 Forum Education",
        candidateName: "Jane Doe",
        certName: "IPv6 Network Engineer",
        certType: "GOLD",
        dateIssued: new Date().toISOString().slice(0, 10),
        serial: "DEMO-SERIAL-1234",
        leftLogo,
        rightLogo,
        sign1,
        sign2,
        showSign1,
        showSign2,
        // minimal layout/canvas — server has sane defaults
      },
    };

    try {
      const res = await fetch("/api/certificates/render-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Preview failed");
      const url = j.doc?.url as string | undefined;
      if (url) {
        window.open(url, "_blank", "noopener,noreferrer");
        toast.success("Preview generated");
      } else {
        toast.message("Preview generated, but no URL returned.");
      }
    } catch (e: any) {
      toast.error(e?.message || "Preview failed");
    }
  };

  return (
    <Card className="p-4 space-y-5">
      <div className="flex items-center justify-between">
        <div className="text-lg font-semibold">Assets</div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onPreview} title="Preview PDF">
            <Eye className="w-4 h-4 mr-2" />
            Preview
          </Button>
          <Button onClick={onSave}>
            <Save className="w-4 h-4 mr-2" />
            Save
          </Button>
        </div>
      </div>

      <Separator />

      {/* Left Logo */}
      <div className="grid gap-1.5">
        <Label>Left Logo</Label>
        <div className="flex gap-2">
          <Input
            value={leftLogo}
            onChange={(e) => setLeftLogo(e.target.value)}
          />
          <input
            ref={fileRefLeft}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onFileChange(setLeftLogo, fileRefLeft)}
          />
          <Button variant="outline" onClick={() => onPick(fileRefLeft)}>
            <UploadIcon className="w-4 h-4 mr-1" />
            Upload
          </Button>
        </div>
      </div>

      {/* Right Logo */}
      <div className="grid gap-1.5">
        <Label>Right Logo</Label>
        <div className="flex gap-2">
          <Input
            value={rightLogo}
            onChange={(e) => setRightLogo(e.target.value)}
          />
          <input
            ref={fileRefRight}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onFileChange(setRightLogo, fileRefRight)}
          />
          <Button variant="outline" onClick={() => onPick(fileRefRight)}>
            <UploadIcon className="w-4 h-4 mr-1" />
            Upload
          </Button>
        </div>
      </div>

      {/* Signature Left */}
      <div className="grid gap-1.5">
        <Label>Signature Left</Label>
        <div className="flex gap-2">
          <Input value={sign1} onChange={(e) => setSign1(e.target.value)} />
          <input
            ref={fileRefS1}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onFileChange(setSign1, fileRefS1)}
          />
          <Button variant="outline" onClick={() => onPick(fileRefS1)}>
            <UploadIcon className="w-4 h-4 mr-1" />
            Upload
          </Button>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <input
            id="showS1"
            type="checkbox"
            checked={showSign1}
            onChange={(e) => setShowSign1(e.target.checked)}
          />
          <Label htmlFor="showS1">Show Signature Left</Label>
        </div>
      </div>

      {/* Signature Right */}
      <div className="grid gap-1.5">
        <Label>Signature Right</Label>
        <div className="flex gap-2">
          <Input value={sign2} onChange={(e) => setSign2(e.target.value)} />
          <input
            ref={fileRefS2}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onFileChange(setSign2, fileRefS2)}
          />
          <Button variant="outline" onClick={() => onPick(fileRefS2)}>
            <UploadIcon className="w-4 h-4 mr-1" />
            Upload
          </Button>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <input
            id="showS2"
            type="checkbox"
            checked={showSign2}
            onChange={(e) => setShowSign2(e.target.checked)}
          />
          <Label htmlFor="showS2">Show Signature Right</Label>
        </div>
      </div>
    </Card>
  );
}
