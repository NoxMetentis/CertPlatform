"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { RefreshCw, Save, Upload } from "lucide-react";

/* ----------------------------- Types & fetcher ---------------------------- */
type Pos = { x: number; y: number };
type Layout = {
  leftLogo: Pos;
  rightLogo: Pos;
  title: Pos;
  subtitle: Pos;
  name: Pos;
  midline: Pos;
  course: Pos;
  date: Pos;
  sign1: Pos;
  sign2: Pos;
  footer: Pos;
};
type CanvasSize = { w: number; h: number };

type AdminCertForTemplate = {
  id: number;
  code: string | null;
  // template fields
  asset_left_logo: string | null;
  asset_right_logo: string | null;
  asset_sign1: string | null;
  asset_sign2: string | null;
  show_sign1: boolean | null;
  show_sign2: boolean | null;
  template_layout: Partial<Layout> | null;
  template_defaults: {
    title?: string;
    subtitle?: string;
    midline?: string;
    footerText?: string;
    canvas?: CanvasSize;
    certName?: string;
    certType?: string | null;
  } | null;
};

const fetcher = (u: string) =>
  fetch(u, { cache: "no-store" }).then(async (r) => {
    const j = await r.json();
    if (!r.ok || !j?.ok) throw new Error(j?.error || "Failed");
    const d = j.data as any;
    const slim: AdminCertForTemplate = {
      id: d.id,
      code: d.code ?? null,
      asset_left_logo: d.asset_left_logo ?? null,
      asset_right_logo: d.asset_right_logo ?? null,
      asset_sign1: d.asset_sign1 ?? null,
      asset_sign2: d.asset_sign2 ?? null,
      show_sign1: d.show_sign1 ?? true,
      show_sign2: d.show_sign2 ?? true,
      template_layout: d.template_layout ?? null,
      template_defaults: d.template_defaults ?? null,
    };
    return { ok: true, data: slim };
  });

/* --------------------------------- Consts -------------------------------- */
const CANVAS: CanvasSize = { w: 1123, h: 794 };
const GRID = 4; // snap
const EXT_LIST = ["png", "jpg", "jpeg", "webp", "gif", "svg"];

const INTENDED_DEFAULTS = {
  leftLogo: "ipv6_forum_logo",
  rightLogo: "ctgold",
  sign1: "Prof",
  sign2: "Head",
} as const;

const classicLayout: Layout = {
  leftLogo: { x: 32, y: 24 },
  rightLogo: { x: CANVAS.w - 32 - 144, y: 20 },
  title: { x: CANVAS.w / 2 - 360, y: 180 },
  subtitle: { x: CANVAS.w / 2 - 220, y: 224 },
  name: { x: CANVAS.w / 2 - 220, y: 262 },
  midline: { x: CANVAS.w / 2 - 280, y: 300 },
  course: { x: CANVAS.w / 2 - 300, y: 334 },
  // Date centered: give fixed width and text-center (see UI below)
  date: { x: CANVAS.w / 2 - 80, y: 370 },
  sign1: { x: 64, y: CANVAS.h - 190 },
  sign2: { x: CANVAS.w - 360, y: CANVAS.h - 190 },
  footer: { x: CANVAS.w / 2 - 240, y: CANVAS.h - 70 },
};

const DEFAULT_TEXT = {
  title: "Certificate of Achievement",
  subtitle: "Presented by IPv6 Forum Education",
  midline: "FOR HAVING SUCCESSFULLY COMPLETED",
  footerText: "Verify this Certificate at https://education.ipv6forum.com",
};

/* ----------------------------- Helpers (assets) --------------------------- */
const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");
function pub(path: string) {
  return `${BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

async function probePublicAsset(
  nameOrPath: string,
  fallbackKey: keyof typeof INTENDED_DEFAULTS
): Promise<string | null> {
  const attempts: string[] = [];
  const add = (p: string) => attempts.push(pub(p));

  if (nameOrPath) {
    if (/^https?:\/\//i.test(nameOrPath)) {
      attempts.push(nameOrPath);
    } else if (nameOrPath.startsWith("/")) {
      add(nameOrPath);
    } else {
      const base = `/assets/${nameOrPath}`.replace(/\/+/g, "/");
      add(base);
      const hasExt = /\.[a-z0-9]+$/i.test(nameOrPath);
      if (!hasExt) {
        for (const ext of EXT_LIST) add(`/assets/${nameOrPath}.${ext}`);
      }
    }
  }
  const def = INTENDED_DEFAULTS[fallbackKey];
  for (const ext of EXT_LIST) add(`/assets/${def}.${ext}`);

  for (const url of attempts) {
    try {
      const res = await fetch(url, { method: "HEAD", cache: "no-store" });
      if (res.ok) return url;
    } catch {}
  }
  console.warn("[assets] Could not resolve asset for", {
    nameOrPath,
    fallbackKey,
    attempts,
  });
  return null;
}

function snap(n: number) {
  return Math.round(n / GRID) * GRID;
}

/* --------------------------------- Page ---------------------------------- */
export default function CertificateTemplateEditorPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const certId = Number(id);

  const api = useMemo(() => `/api/certificates/admin/${id}`, [id]);
  const { data, mutate, isLoading } = useSWR(api, fetcher);

  const row = data?.data;

  /* ----------------------------- Form/Preview state ---------------------------- */
  // API requirement
  const [code, setCode] = useState<string>("");

  // Text (used both for defaults and preview)
  const [title, setTitle] = useState<string>(DEFAULT_TEXT.title);
  const [subtitle, setSubtitle] = useState<string>(DEFAULT_TEXT.subtitle);
  const [midline, setMidline] = useState<string>(DEFAULT_TEXT.midline);
  const [footerText, setFooterText] = useState<string>(DEFAULT_TEXT.footerText);

  const [candidateName, setCandidateName] = useState<string>("Jane Doe");
  const [certName, setCertName] = useState<string>("IPv6 Network Engineer");
  const [certType, setCertType] = useState<string>("GOLD");
  const [dateIssued, setDateIssued] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );

  // Raw inputs for assets (filename or /assets path or URL)
  const [leftInput, setLeftInput] = useState<string>(
    INTENDED_DEFAULTS.leftLogo
  );
  const [rightInput, setRightInput] = useState<string>(
    INTENDED_DEFAULTS.rightLogo
  );
  const [sign1Input, setSign1Input] = useState<string>(INTENDED_DEFAULTS.sign1);
  const [sign2Input, setSign2Input] = useState<string>(INTENDED_DEFAULTS.sign2);

  // Resolved URLs (for preview)
  const [leftLogo, setLeftLogo] = useState<string | null>(null);
  const [rightLogo, setRightLogo] = useState<string | null>(null);
  const [sign1, setSign1] = useState<string | null>(null);
  const [sign2, setSign2] = useState<string | null>(null);

  const [showSign1, setShowSign1] = useState(true);
  const [showSign2, setShowSign2] = useState(true);

  // Layout / canvas / drag
  const [layout, setLayout] = useState<Layout>(classicLayout);
  const [canvas, setCanvas] = useState<CanvasSize>(CANVAS);
  const [editLayout, setEditLayout] = useState<boolean>(true);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const leftFileRef = useRef<HTMLInputElement>(null);
  const rightFileRef = useRef<HTMLInputElement>(null);
  const sign1FileRef = useRef<HTMLInputElement>(null);
  const sign2FileRef = useRef<HTMLInputElement>(null);

  const dragStateRef = useRef<{
    key:
      | "leftLogo"
      | "rightLogo"
      | "title"
      | "subtitle"
      | "name"
      | "midline"
      | "course"
      | "date"
      | "sign1"
      | "sign2"
      | "footer"
      | null;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  /* ------------------------------- Hydration -------------------------------- */
  useEffect(() => {
    if (!row) return;

    setCode(row.code ?? "");

    // Template defaults hydrate
    const td = row.template_defaults ?? {};
    setTitle(td.title ?? DEFAULT_TEXT.title);
    setSubtitle(td.subtitle ?? DEFAULT_TEXT.subtitle);
    setMidline(td.midline ?? DEFAULT_TEXT.midline);
    setFooterText(td.footerText ?? DEFAULT_TEXT.footerText);

    // You can store course name/type as defaults too if provided
    if (td.certName) setCertName(td.certName);
    if (typeof td.certType !== "undefined" && td.certType !== null)
      setCertType(String(td.certType));

    // Assets hydrate (prefer existing; else our intended defaults)
    setLeftInput(row.asset_left_logo ?? INTENDED_DEFAULTS.leftLogo);
    setRightInput(row.asset_right_logo ?? INTENDED_DEFAULTS.rightLogo);
    setSign1Input(row.asset_sign1 ?? INTENDED_DEFAULTS.sign1);
    setSign2Input(row.asset_sign2 ?? INTENDED_DEFAULTS.sign2);

    setShowSign1(row.show_sign1 ?? true);
    setShowSign2(row.show_sign2 ?? true);

    // Layout hydrate
    const mergedLayout: Layout = {
      ...classicLayout,
      ...(row.template_layout ?? {}),
    } as Layout;
    setLayout(mergedLayout);

    // Canvas hydrate
    const c = row.template_defaults?.canvas ?? CANVAS;
    setCanvas({
      w: Math.max(1, Number(c.w ?? CANVAS.w)),
      h: Math.max(1, Number(c.h ?? CANVAS.h)),
    });
  }, [row]);

  // Initial asset resolution (on mount or after defaults applied above)
  useEffect(() => {
    (async () => {
      const [l, r, s1, s2] = await Promise.all([
        probePublicAsset(leftInput, "leftLogo"),
        probePublicAsset(rightInput, "rightLogo"),
        probePublicAsset(sign1Input, "sign1"),
        probePublicAsset(sign2Input, "sign2"),
      ]);
      setLeftLogo(l);
      setRightLogo(r);
      setSign1(s1);
      setSign2(s2);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leftInput, rightInput, sign1Input, sign2Input]);

  /* --------------------------------- Uploads -------------------------------- */
  const handleUpload = async (
    file: File,
    setUrl: (s: string | null) => void,
    setInput: (s: string) => void,
    key: keyof typeof INTENDED_DEFAULTS
  ) => {
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/uploads/cert-assets", {
        method: "POST",
        body: form,
      });
      const j = await res.json();
      if (!res.ok || !j?.ok || !j?.url)
        throw new Error(j?.error || "Upload failed");
      setInput(j.url); // e.g. /uploads/...
      const resolved = await probePublicAsset(j.url, key);
      setUrl(resolved);
      toast.success("Image uploaded");
    } catch (e: any) {
      toast.error(e?.message || "Upload failed");
    }
  };

  /* ---------------------------------- Drag --------------------------------- */
  const onPointerDown =
    (
      key:
        | "leftLogo"
        | "rightLogo"
        | "title"
        | "subtitle"
        | "name"
        | "midline"
        | "course"
        | "date"
        | "sign1"
        | "sign2"
        | "footer"
    ) =>
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!editLayout) return;
      e.preventDefault();
      const canvasEl = canvasRef.current;
      if (!canvasEl) return;
      const rect = canvasEl.getBoundingClientRect();
      const startX = e.clientX - rect.left;
      const startY = e.clientY - rect.top;
      const orig = layout[key];

      dragStateRef.current = {
        key,
        startX,
        startY,
        origX: orig.x,
        origY: orig.y,
      };

      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerup", onPointerUp, { passive: true });
      window.addEventListener("pointercancel", onPointerCancel, {
        passive: true,
      });
    };

  const onPointerMove = (e: PointerEvent) => {
    const d = dragStateRef.current;
    if (!d || !d.key) return;
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;
    const rect = canvasEl.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const dx = x - d.startX;
    const dy = y - d.startY;
    const nextX = Math.max(0, Math.min(CANVAS.w - 10, snap(d.origX + dx)));
    const nextY = Math.max(0, Math.min(CANVAS.h - 10, snap(d.origY + dy)));

    setLayout((prev) => {
      if (!d.key) return prev as Layout;
      if (prev[d.key].x === nextX && prev[d.key].y === nextY) return prev;
      return { ...prev, [d.key]: { x: nextX, y: nextY } };
    });
  };

  const clearDrag = () => {
    dragStateRef.current = null;
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerCancel);
  };
  const onPointerUp = () => clearDrag();
  const onPointerCancel = () => clearDrag();
  useEffect(() => {
    return () => clearDrag();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------------------------- Save --------------------------------- */
  const onSave = async () => {
    if (!certId) return;
    if (!code.trim()) {
      toast.error("Code is required");
      return;
    }

    try {
      const res = await fetch(`/api/certificates/admin/${certId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(), // ✅ required by API
          asset_left_logo: leftInput || null,
          asset_right_logo: rightInput || null,
          asset_sign1: sign1Input || null,
          asset_sign2: sign2Input || null,
          show_sign1: !!showSign1,
          show_sign2: !!showSign2,
          template_layout: layout,
          template_defaults: {
            title,
            subtitle,
            midline,
            footerText,
            canvas,
            certName,
            certType,
          },
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Save failed");
      toast.success("Template saved");
      mutate();
    } catch (e: any) {
      toast.error(e?.message || "Save failed");
    }
  };

  /* -------------------------------- Preview -------------------------------- */
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const onPreviewPdf = async () => {
    if (!certId) return;

    try {
      const res = await fetch("/api/certificates/render-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // use a non-real user id just for a preview; file goes to /public/documents/9999/previews
          userId: 9999,
          certificateId: certId,
          name: `template-preview-${certId}.pdf`,
          subpath: "previews",
          payload: {
            title,
            subtitle,
            candidateName,
            certName,
            certType,
            dateIssued,
            serial: "DEMO-SERIAL-1234",
            leftLogo: leftLogo || null,
            rightLogo: rightLogo || null,
            sign1: showSign1 ? sign1 : null,
            sign2: showSign2 ? sign2 : null,
            showSign1: !!showSign1,
            showSign2: !!showSign2,
            layout,
            canvas,
            midline,
          },
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Preview failed");
      setPreviewUrl(j.doc?.url || null);
      if (j.doc?.url) toast.success("Preview generated");
    } catch (e: any) {
      toast.error(e?.message || "Preview failed");
    }
  };

  /* ---------------------------------- UI ----------------------------------- */
  const courseLine = certType ? `${certName} (${certType})` : certName;

  return (
    <div className="min-h-screen p-4">
      <div className="container mx-auto flex flex-col gap-6">
        {/* Header actions */}
        <div className="flex items-center justify-between">
          <div className="font-semibold text-xl">
            Certificate Template Editor
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setLayout(classicLayout)}
              title="Reset layout"
            >
              <RefreshCw className="w-4 h-4 mr-2" /> Reset
            </Button>
            {/* <Button
              variant="outline"
              onClick={onPreviewPdf}
              title="Generate server preview"
            >
              <Eye className="w-4 h-4 mr-2" /> Preview
            </Button> */}
            <Button onClick={onSave}>
              <Save className="w-4 h-4 mr-2" /> Save
            </Button>
          </div>
        </div>

        {/* Canvas Preview */}
        <Card>
          <CardContent className="p-4">
            {isLoading ? (
              <div
                className="h-[794px] w-[1123px] mx-auto rounded-lg border animate-pulse bg-muted"
                aria-label="loading"
              />
            ) : (
              <div
                id="cert-canvas"
                ref={canvasRef}
                className="relative mx-auto bg-white border rounded-lg shadow ring-1 ring-black/5 select-none"
                style={{
                  width: canvas.w,
                  height: canvas.h,
                  userSelect: editLayout ? "none" : "auto",
                  touchAction: editLayout ? "none" : "auto",
                }}
              >
                {/* Left logo */}
                <div
                  className={`absolute ${editLayout ? "cursor-move border border-dashed z-10" : ""} bg-white`}
                  style={{
                    left: layout.leftLogo.x,
                    top: layout.leftLogo.y,
                    width: 128,
                    height: 128,
                    touchAction: "none",
                  }}
                  onPointerDown={onPointerDown("leftLogo")}
                  title="Left logo"
                >
                  {leftLogo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={leftLogo}
                      alt="left logo"
                      className="w-full h-full object-contain p-1"
                      draggable={false}
                      onDragStart={(e) => e.preventDefault()}
                    />
                  ) : null}
                </div>

                {/* Right logo */}
                <div
                  className={`absolute ${editLayout ? "cursor-move border border-dashed z-10" : ""} bg-white`}
                  style={{
                    left: layout.rightLogo.x,
                    top: layout.rightLogo.y,
                    width: 144,
                    height: 144,
                    touchAction: "none",
                  }}
                  onPointerDown={onPointerDown("rightLogo")}
                  title="Right logo"
                >
                  {rightLogo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={rightLogo}
                      alt="right logo"
                      className="w-full h-full object-contain p-1"
                      draggable={false}
                      onDragStart={(e) => e.preventDefault()}
                    />
                  ) : null}
                </div>

                {/* Title */}
                <div
                  className={`absolute ${editLayout ? "cursor-move z-10" : ""}`}
                  style={{
                    left: layout.title.x,
                    top: layout.title.y,
                    width: 720,
                    touchAction: "none",
                  }}
                  onPointerDown={onPointerDown("title")}
                  title="Title"
                >
                  <h2 className="text-3xl font-semibold text-sky-700 text-center whitespace-normal break-words">
                    {title}
                  </h2>
                </div>

                {/* Subtitle */}
                <div
                  className={`absolute ${editLayout ? "cursor-move z-10" : ""}`}
                  style={{
                    left: layout.subtitle.x,
                    top: layout.subtitle.y,
                    width: 440,
                    touchAction: "none",
                  }}
                  onPointerDown={onPointerDown("subtitle")}
                  title="Subtitle"
                >
                  <p className="text-sky-700 tracking-wide text-center whitespace-normal break-words">
                    {subtitle}
                  </p>
                </div>

                {/* Candidate name */}
                <div
                  className={`absolute ${editLayout ? "cursor-move z-10" : ""}`}
                  style={{
                    left: layout.name.x,
                    top: layout.name.y,
                    width: 440,
                    touchAction: "none",
                  }}
                  onPointerDown={onPointerDown("name")}
                  title="Candidate name"
                >
                  <h3 className="text-2xl font-bold text-center whitespace-normal break-words">
                    {candidateName}
                  </h3>
                </div>

                {/* Midline */}
                <div
                  className={`absolute ${editLayout ? "cursor-move z-10" : ""}`}
                  style={{
                    left: layout.midline.x,
                    top: layout.midline.y,
                    width: 560,
                    touchAction: "none",
                  }}
                  onPointerDown={onPointerDown("midline")}
                  title="Middle line"
                >
                  <p className="text-sky-700 text-center whitespace-normal break-words">
                    {midline}
                  </p>
                </div>

                {/* Course */}
                <div
                  className={`absolute ${editLayout ? "cursor-move z-10" : ""}`}
                  style={{
                    left: layout.course.x,
                    top: layout.course.y,
                    width: 600,
                    touchAction: "none",
                  }}
                  onPointerDown={onPointerDown("course")}
                  title="Certificate line"
                >
                  <h2 className="text-2xl font-semibold text-center whitespace-normal break-words">
                    {courseLine}
                  </h2>
                </div>

                {/* Date (centered) */}
                <div
                  className={`absolute ${editLayout ? "cursor-move z-10" : ""}`}
                  style={{
                    left: layout.date.x,
                    top: layout.date.y,
                    width: 160, // fixed width helps keep true center
                    touchAction: "none",
                  }}
                  onPointerDown={onPointerDown("date")}
                  title="Date"
                >
                  <p className="text-center whitespace-normal break-words">
                    {dateIssued}
                  </p>
                </div>

                {/* Signature 1 */}
                {showSign1 && (
                  <div
                    className={`absolute ${editLayout ? "cursor-move z-10" : ""}`}
                    style={{
                      left: layout.sign1.x,
                      top: layout.sign1.y,
                      width: 320,
                      touchAction: "none",
                    }}
                    onPointerDown={onPointerDown("sign1")}
                    title="Signature 1"
                  >
                    {sign1 ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={sign1}
                        alt="sign 1"
                        className="h-20 object-contain"
                        draggable={false}
                        onDragStart={(e) => e.preventDefault()}
                      />
                    ) : null}
                    <div className="text-sm leading-tight whitespace-normal break-words">
                      <p>
                        <b>Professor Emeritus Dr Sureswaran Ramadass</b>
                      </p>
                      <p>Emeritus Chair</p>
                      <p>IPv6 Education Certification Logo Program</p>
                    </div>
                  </div>
                )}

                {/* Signature 2 */}
                {showSign2 && (
                  <div
                    className={`absolute ${editLayout ? "cursor-move z-10" : ""}`}
                    style={{
                      left: layout.sign2.x,
                      top: layout.sign2.y,
                      width: 280,
                      touchAction: "none",
                    }}
                    onPointerDown={onPointerDown("sign2")}
                    title="Signature 2"
                  >
                    {sign2 ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={sign2}
                        alt="sign 2"
                        className="h-20 object-contain ms-auto"
                        draggable={false}
                        onDragStart={(e) => e.preventDefault()}
                      />
                    ) : null}
                    <div className="text-sm leading-tight text-right whitespace-normal break-words">
                      <p>
                        <b>Dr Latif Ladid</b>
                      </p>
                      <p>Founder &amp; President</p>
                      <p>IPv6 Forum</p>
                    </div>
                  </div>
                )}

                {/* Footer */}
                <div
                  className={`absolute ${editLayout ? "cursor-move z-10" : ""} text-xs text-gray-600`}
                  style={{
                    left: layout.footer.x,
                    top: layout.footer.y,
                    width: 480,
                    touchAction: "none",
                  }}
                  onPointerDown={onPointerDown("footer")}
                  title="Footer"
                >
                  <p className="text-center whitespace-normal break-words">
                    <small>{footerText}</small>
                  </p>
                </div>
              </div>
            )}

            {/* Quick link to last preview */}
            {previewUrl && (
              <>
                <Separator className="my-4" />
                <div className="text-sm">
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline text-blue-600"
                  >
                    Open last preview
                  </a>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Controls */}
        <Card>
          <CardContent className="p-4">
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {/* Code */}
              <div className="space-y-1">
                <Label className="text-xs">Certificate Code (required)</Label>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="h-9"
                  placeholder="e.g. CNEG"
                />
              </div>

              {/* Candidate / Cert text used in preview */}
              <div className="space-y-1">
                <Label className="text-xs">Candidate</Label>
                <Input
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Certificate Name</Label>
                <Input
                  value={certName}
                  onChange={(e) => setCertName(e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Certificate Type (optional)</Label>
                <Input
                  value={certType}
                  onChange={(e) => setCertType(e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Date (YYYY-MM-DD)</Label>
                <Input
                  value={dateIssued}
                  onChange={(e) => setDateIssued(e.target.value)}
                  className="h-9"
                />
              </div>

              {/* Defaults for server render */}
              <div className="space-y-1 col-span-full lg:col-span-2">
                <Label className="text-xs">Default Title</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1 col-span-full lg:col-span-2">
                <Label className="text-xs">Default Subtitle</Label>
                <Input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1 col-span-full lg:col-span-2">
                <Label className="text-xs">Default Midline</Label>
                <Input
                  value={midline}
                  onChange={(e) => setMidline(e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1 col-span-full lg:col-span-2">
                <Label className="text-xs">Default Footer</Label>
                <Input
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  className="h-9"
                />
              </div>

              {/* Left Logo */}
              <div className="space-y-1 col-span-full sm:col-span-2">
                <Label className="text-xs">
                  Left Logo (filename or /assets/ path)
                </Label>
                <div className="flex gap-2">
                  <Input
                    value={leftInput}
                    onChange={(e) => setLeftInput(e.target.value)}
                    className="h-9"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    ref={leftFileRef}
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        await handleUpload(
                          f,
                          setLeftLogo,
                          setLeftInput,
                          "leftLogo"
                        );
                    }}
                  />
                  <Button
                    variant="outline"
                    className="h-9"
                    onClick={() => leftFileRef.current?.click()}
                  >
                    <Upload className="w-4 h-4 mr-1" /> Upload
                  </Button>
                </div>
              </div>

              {/* Right Logo */}
              <div className="space-y-1 col-span-full sm:col-span-2">
                <Label className="text-xs">
                  Right Logo (filename or /assets/ path)
                </Label>
                <div className="flex gap-2">
                  <Input
                    value={rightInput}
                    onChange={(e) => setRightInput(e.target.value)}
                    className="h-9"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    ref={rightFileRef}
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        await handleUpload(
                          f,
                          setRightLogo,
                          setRightInput,
                          "rightLogo"
                        );
                    }}
                  />
                  <Button
                    variant="outline"
                    className="h-9"
                    onClick={() => rightFileRef.current?.click()}
                  >
                    <Upload className="w-4 h-4 mr-1" /> Upload
                  </Button>
                </div>
              </div>

              {/* Signature 1 */}
              <div className="space-y-1 col-span-full lg:col-span-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">
                    Signature 1 (filename or /assets/ path)
                  </Label>
                  <label className="text-xs flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="scale-110"
                      checked={showSign1}
                      onChange={(e) => setShowSign1(e.target.checked)}
                    />
                    Show
                  </label>
                </div>
                <div className="flex gap-2">
                  <Input
                    value={sign1Input}
                    onChange={(e) => setSign1Input(e.target.value)}
                    className="h-9"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    ref={sign1FileRef}
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        await handleUpload(f, setSign1, setSign1Input, "sign1");
                    }}
                  />
                  <Button
                    variant="outline"
                    className="h-9"
                    onClick={() => sign1FileRef.current?.click()}
                  >
                    <Upload className="w-4 h-4 mr-1" /> Upload
                  </Button>
                </div>
              </div>

              {/* Signature 2 */}
              <div className="space-y-1 col-span-full lg:col-span-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">
                    Signature 2 (filename or /assets/ path)
                  </Label>
                  <label className="text-xs flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="scale-110"
                      checked={showSign2}
                      onChange={(e) => setShowSign2(e.target.checked)}
                    />
                    Show
                  </label>
                </div>
                <div className="flex gap-2">
                  <Input
                    value={sign2Input}
                    onChange={(e) => setSign2Input(e.target.value)}
                    className="h-9"
                  />
                  <input
                    type="file"
                    accept="image/*"
                    ref={sign2FileRef}
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        await handleUpload(f, setSign2, setSign2Input, "sign2");
                    }}
                  />
                  <Button
                    variant="outline"
                    className="h-9"
                    onClick={() => sign2FileRef.current?.click()}
                  >
                    <Upload className="w-4 h-4 mr-1" /> Upload
                  </Button>
                </div>
              </div>
            </div>

            <Separator className="my-4" />

            {/* Layout editing toggle */}
            <div className="flex items-center gap-3">
              <Label className="text-sm">Layout:</Label>
              <Button
                variant={editLayout ? "default" : "outline"}
                size="sm"
                onClick={() => setEditLayout((v) => !v)}
                title="Toggle layout edit mode"
              >
                {editLayout ? "Editing" : "Locked"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Issue examples omitted on admin page by design */}
      </div>
    </div>
  );
}
