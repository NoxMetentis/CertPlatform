"use client";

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
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Upload } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";

/* ----------------------------- Types ----------------------------- */
type Pos = { x: number; y: number };
type ElementKey =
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
  | "footer";
type LayoutState = Record<ElementKey, Pos>;
type CanvasSize = { w: number; h: number };

type AppData = {
  id: number;
  status: string;
  applyDate: string | null;
  issueDate?: string | null;
  expiryDate?: string | null;
  serial?: string | null;
  fileUrl?: string | null;
  user: { id: number; name: string | null; email: string | null };
  certificate: {
    id: number;
    name: string;
    type: string | null;
    code: string | null;
    institute: string | null;
  };
  templates: { issuedHtml: string };
};

type AdminCertTemplate = {
  id: number;
  code: string | null;
  asset_left_logo: string | null;
  asset_right_logo: string | null;
  asset_sign1: string | null;
  asset_sign2: string | null;
  show_sign1: boolean | null;
  show_sign2: boolean | null;
  template_layout: Partial<LayoutState> | null;
  template_defaults: {
    title?: string;
    subtitle?: string;
    midline?: string;
    footerText?: string;
    canvas?: CanvasSize;
    certName?: string;
    certType?: string | null;
    dateIssued?: string;
    candidateName?: string;
  } | null;
};

/* ----------------------------- Consts ---------------------------- */
const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");
const CANVAS_DEFAULT: CanvasSize = { w: 1123, h: 794 };
const GRID = 4;
const EXT_LIST = ["png", "jpg", "jpeg", "webp", "gif", "svg"];

const INTENDED_DEFAULTS = {
  leftLogo: "ipv6_forum_logo",
  rightLogo: "ctgold",
  sign1: "Prof",
  sign2: "Head",
} as const;

// UI element widths used for centering (must match DOM)
const UI_WIDTHS = {
  title: 720,
  subtitle: 440,
  name: 440,
  midline: 560,
  course: 600,
  date: 160,
  footer: 480,
} as const;

const classicLayout: LayoutState = {
  leftLogo: { x: 32, y: 24 },
  rightLogo: { x: CANVAS_DEFAULT.w - 32 - 144, y: 20 },
  title: { x: CANVAS_DEFAULT.w / 2 - 360, y: 180 },
  subtitle: { x: CANVAS_DEFAULT.w / 2 - 220, y: 224 },
  name: { x: CANVAS_DEFAULT.w / 2 - 220, y: 262 },
  midline: { x: CANVAS_DEFAULT.w / 2 - 280, y: 300 },
  course: { x: CANVAS_DEFAULT.w / 2 - 300, y: 334 },
  date: { x: CANVAS_DEFAULT.w / 2 - 80, y: 370 }, // 160 wide centered
  sign1: { x: 64, y: CANVAS_DEFAULT.h - 190 },
  sign2: { x: CANVAS_DEFAULT.w - 360, y: CANVAS_DEFAULT.h - 190 },
  footer: { x: CANVAS_DEFAULT.w / 2 - 240, y: CANVAS_DEFAULT.h - 70 },
};

/* ----------------------------- Utils ----------------------------- */
const fetcher = (u: string) =>
  fetch(u, { cache: "no-store" }).then(async (r) => {
    const j = await r.json();
    if (!r.ok || !j?.ok) throw new Error(j?.error || "Failed");
    return j;
  });

function addYearsISO(from: Date, years: number) {
  const d = new Date(from);
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().slice(0, 10);
}
function pub(path: string) {
  return `${BASE}${path.startsWith("/") ? path : `/${path}`}`;
}
function snap(n: number) {
  return Math.round(n / GRID) * GRID;
}
async function probePublicAsset(
  nameOrPath: string,
  fallbackKey: keyof typeof INTENDED_DEFAULTS
): Promise<string | null> {
  const attempts: string[] = [];
  const add = (p: string) => attempts.push(pub(p));

  if (nameOrPath) {
    if (/^https?:\/\//i.test(nameOrPath)) attempts.push(nameOrPath);
    else if (nameOrPath.startsWith("/")) add(nameOrPath);
    else {
      const base = `/assets/${nameOrPath}`.replace(/\/+/g, "/");
      add(base);
      const hasExt = /\.[a-z0-9]+$/i.test(nameOrPath);
      if (!hasExt)
        for (const ext of EXT_LIST) add(`/assets/${nameOrPath}.${ext}`);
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
  console.warn("[assets] Could not resolve asset", {
    nameOrPath,
    fallbackKey,
    attempts,
  });
  return null;
}

// whether to show type in parentheses
function showType(type: string | null | undefined) {
  const t = (type || "").trim().toUpperCase();
  return t === "GOLD" || t === "SILVER" || t === "TRAINER";
}

/* ----------------------------- Page ------------------------------ */
export default function GenerateCertificatePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  // app data (has certificate id)
  const appApi = useMemo(() => `/api/applications/${id}`, [id]);
  const {
    data: appRes,
    isLoading: isLoadingApp,
    mutate,
  } = useSWR<{
    ok: boolean;
    data: AppData;
  }>(appApi, fetcher);
  const app = appRes?.data;

  // template (load AFTER app so we know certificate id)
  const tplApi = useMemo(
    () =>
      app?.certificate?.id
        ? `/api/certificates/admin/${app.certificate.id}`
        : null,
    [app?.certificate?.id]
  );
  const { data: tplRes } = useSWR<{ ok: boolean; data: AdminCertTemplate }>(
    tplApi || null,
    fetcher
  );

  // Canvas / layout
  const [canvas, setCanvas] = useState<CanvasSize>(CANVAS_DEFAULT);
  const [layout, setLayout] = useState<LayoutState>(classicLayout);
  const [editLayout, setEditLayout] = useState<boolean>(true);

  // Visible text
  const [title, setTitle] = useState("Certificate of Achievement");
  const [subtitle, setSubtitle] = useState("Presented by IPv6 Forum Education");
  const [candidateName, setCandidateName] = useState<string>("Candidate Name");
  const [midline, setMidline] = useState("FOR HAVING SUCCESSFULLY COMPLETED");
  const [certName, setCertName] = useState<string>("Course Name");
  const [certType, setCertType] = useState<string>("");
  const [dateIssued, setDateIssued] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [footerText, setFooterText] = useState(
    "Verify this Certificate at https://education.ipv6forum.com"
  );

  // Assets (raw inputs and resolved URLs)
  const [leftInput, setLeftInput] = useState<string>(
    INTENDED_DEFAULTS.leftLogo
  );
  const [rightInput, setRightInput] = useState<string>(
    INTENDED_DEFAULTS.rightLogo
  );
  const [sign1Input, setSign1Input] = useState<string>(INTENDED_DEFAULTS.sign1);
  const [sign2Input, setSign2Input] = useState<string>(INTENDED_DEFAULTS.sign2);

  const [leftLogo, setLeftLogo] = useState<string | null>(null);
  const [rightLogo, setRightLogo] = useState<string | null>(null);
  const [sign1, setSign1] = useState<string | null>(null);
  const [sign2, setSign2] = useState<string | null>(null);
  const [showSign1, setShowSign1] = useState(true);
  const [showSign2, setShowSign2] = useState(true);

  // Track whether template was applied (so server can rely on it)
  const [templateHydrated, setTemplateHydrated] = useState(false);

  // Expiry years
  const [years, setYears] = useState<number>(2);

  // Refs
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const leftFileRef = useRef<HTMLInputElement>(null);
  const rightFileRef = useRef<HTMLInputElement>(null);
  const sign1FileRef = useRef<HTMLInputElement>(null);
  const sign2FileRef = useRef<HTMLInputElement>(null);

  // Drag state
  const dragStateRef = useRef<{
    key: ElementKey | null;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  /* ------------------- Hydrate from application ------------------- */
  useEffect(() => {
    if (!app) return;
    setCandidateName(app.user.name || "Candidate Name");
    setCertName(app.certificate.name || "Course Name");
    setCertType(app.certificate.type || "");
  }, [app]);

  /* -------------------- Hydrate from template --------------------- */
  useEffect(() => {
    const tpl = tplRes?.data;
    if (!tpl) return;

    // Defaults
    const td = tpl.template_defaults || {};
    setTitle(td.title ?? "Certificate of Achievement");
    setSubtitle(td.subtitle ?? "Presented by IPv6 Forum Education");
    setMidline(td.midline ?? "FOR HAVING SUCCESSFULLY COMPLETED");
    setFooterText(
      td.footerText ??
        "Verify this Certificate at https://education.ipv6forum.com"
    );
    if (td.candidateName) setCandidateName(td.candidateName);
    if (td.certName) setCertName(td.certName);
    if (typeof td.certType !== "undefined" && td.certType !== null)
      setCertType(String(td.certType));
    if (td.dateIssued) setDateIssued(td.dateIssued);

    // Canvas
    const c = td.canvas || CANVAS_DEFAULT;
    setCanvas({
      w: Math.max(1, Number(c.w ?? CANVAS_DEFAULT.w)),
      h: Math.max(1, Number(c.h ?? CANVAS_DEFAULT.h)),
    });

    // Assets (raw inputs)
    setLeftInput(tpl.asset_left_logo ?? INTENDED_DEFAULTS.leftLogo);
    setRightInput(tpl.asset_right_logo ?? INTENDED_DEFAULTS.rightLogo);
    setSign1Input(tpl.asset_sign1 ?? INTENDED_DEFAULTS.sign1);
    setSign2Input(tpl.asset_sign2 ?? INTENDED_DEFAULTS.sign2);
    setShowSign1(tpl.show_sign1 ?? true);
    setShowSign2(tpl.show_sign2 ?? true);

    // Layout (merge with classic)
    const merged: LayoutState = {
      ...classicLayout,
      ...(tpl.template_layout || {}),
    } as LayoutState;

    // Ensure date defaults to true center if not present
    if (!tpl.template_layout?.date)
      merged.date = {
        x: CANVAS_DEFAULT.w / 2 - UI_WIDTHS.date / 2,
        y: merged.date?.y ?? classicLayout.date.y,
      };

    setLayout(merged);
    setTemplateHydrated(true);
  }, [tplRes]);

  /* --------------------- Resolve asset URLs ----------------------- */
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
  }, [leftInput, rightInput, sign1Input, sign2Input]);

  /* --------------------------- Uploads ---------------------------- */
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

  /* --------------------------- Dragging --------------------------- */
  const onPointerDown =
    (key: ElementKey) => (e: React.PointerEvent<HTMLDivElement>) => {
      if (!editLayout) return;
      e.preventDefault();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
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
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const dx = x - d.startX;
    const dy = y - d.startY;
    const nextX = Math.max(
      0,
      Math.min(CANVAS_DEFAULT.w - 10, snap(d.origX + dx))
    );
    const nextY = Math.max(
      0,
      Math.min(CANVAS_DEFAULT.h - 10, snap(d.origY + dy))
    );
    setLayout((prev) => {
      if (!d.key) return prev;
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
  useEffect(() => () => clearDrag(), []);

  /* ------------------------- Issue flow --------------------------- */
  // Only show type in brackets for allowed set
  const displayCourseLine = (() => {
    const t = (certType || "").trim();
    return showType(t) ? `${certName} (${t})` : certName;
  })();

  const saveAndIssue = async (withEmail: boolean) => {
    try {
      if (!app) throw new Error("Application not loaded yet");
      // required
      for (const [label, val] of [
        ["title", title],
        ["subtitle", subtitle],
        ["candidateName", candidateName],
        ["certName", certName],
        ["dateIssued", dateIssued],
      ] as const) {
        if (!val || typeof val !== "string")
          throw new Error(`Missing or invalid field: ${label}`);
      }

      const today = new Date();
      const issueDate = dateIssued || today.toISOString().slice(0, 10);
      const expiryDate = addYearsISO(today, years);
      const year = String(today.getFullYear());
      const fileBase = `${app.certificate.code || "CERT"}-${year}-${app.user.id}.pdf`;

      // A) Ensure serial
      const issueARes = await fetch(`/api/applications/${app.id}/issue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          issueDate,
          expiryDate,
          fileUrl: null,
          email: null,
          mode: "ISSUE",
        }),
      });
      const issueAJ = await issueARes.json();
      if (!issueARes.ok || !issueAJ?.ok)
        throw new Error(issueAJ?.error || "Issue (serial) failed");
      const serial: string | null = issueAJ.serial || app.serial || null;

      // B) Render (pass certificateId so server applies template; only override if user changed things)
      const payload: any = {
        title: String(title || ""),
        subtitle: String(subtitle || ""),
        candidateName: String(candidateName || ""),
        certName: String(certName || ""),
        certType: certType ? String(certType) : null,
        dateIssued: String(issueDate),
        serial,
        midline,
        layout, // send layout so PDF matches UI
        canvas,
        // send the editable footer to PDF:
        footerText: String(footerText || ""),
        // logo/sign boxes to mimic UI boxes & keep aspect ratio
        renderBox: {
          logoLeft: { w: 128, h: 128 },
          logoRight: { w: 120, h: 120 },
          signH: 80,
          widths: UI_WIDTHS,
        },
      };

      payload.leftLogo = leftLogo || null;
      payload.rightLogo = rightLogo || null;
      payload.sign1 = showSign1 ? sign1 : null;
      payload.sign2 = showSign2 ? sign2 : null;
      payload.showSign1 = !!showSign1;
      payload.showSign2 = !!showSign2;

      const pdfRes = await fetch("/api/certificates/render-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: Number(id),
          certificateId: app.certificate.id,
          userId: app.user.id,
          name: fileBase,
          subpath: `certs/${year}`,
          payload,
        }),
      });
      const pdfJ = await pdfRes.json();
      if (!pdfRes.ok || !pdfJ?.ok || !pdfJ?.doc?.url)
        throw new Error(pdfJ?.error || "PDF render failed");
      const fileUrl: string = pdfJ.doc.url;

      // C) Attach file (and maybe email)
      const issueBRes = await fetch(`/api/applications/${app.id}/issue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          issueDate,
          expiryDate,
          serial,
          fileUrl,
          mode: "ATTACH_FILE",
          email: withEmail
            ? {
                to: app.user.email,
                subject: "Your certificate has been issued",
                html:
                  (app.templates?.issuedHtml as string) ||
                  `<p>Dear ${app.user.name ?? "Candidate"}, your certificate is issued.</p>`,
              }
            : null,
        }),
      });
      const issueBJ = await issueBRes.json();
      if (!issueBRes.ok || !issueBJ?.ok)
        throw new Error(issueBJ?.error || "Finalize issue failed");

      toast.success("Certificate issued");
      mutate();
      router.push("/dashboard/applied-certificates?page=1");
    } catch (e: any) {
      toast.error(e?.message || "Failed to issue certificate");
    }
  };

  /* ---------------------------- UI ------------------------------- */
  const isLoading = isLoadingApp || !app;

  return (
    <div className="min-h-screen p-4">
      <div className="container mx-auto flex flex-col gap-6">
        {/* Canvas */}
        <Card className="order-1">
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
                {/* Left logo (128×128 box) */}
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

                {/* Right logo (120×120 box — slightly smaller) */}
                <div
                  className={`absolute ${editLayout ? "cursor-move border border-dashed z-10" : ""} bg-white`}
                  style={{
                    left: layout.rightLogo.x,
                    top: layout.rightLogo.y,
                    width: 120,
                    height: 120,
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
                    width: UI_WIDTHS.title,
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
                    width: UI_WIDTHS.subtitle,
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
                    width: UI_WIDTHS.name,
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
                    width: UI_WIDTHS.midline,
                    touchAction: "none",
                  }}
                  onPointerDown={onPointerDown("midline")}
                  title="Middle line"
                >
                  <p className="text-sky-700 text-center whitespace-normal break-words">
                    {midline}
                  </p>
                </div>

                {/* Course (Type shown only for GOLD/SILVER/TRAINER) */}
                <div
                  className={`absolute ${editLayout ? "cursor-move z-10" : ""}`}
                  style={{
                    left: layout.course.x,
                    top: layout.course.y,
                    width: UI_WIDTHS.course,
                    touchAction: "none",
                  }}
                  onPointerDown={onPointerDown("course")}
                  title="Certificate line"
                >
                  <h2 className="text-2xl font-semibold text-center whitespace-normal break-words">
                    {displayCourseLine}
                  </h2>
                </div>

                {/* Date (centered within 160 width) */}
                <div
                  className={`absolute ${editLayout ? "cursor-move z-10" : ""}`}
                  style={{
                    left: layout.date.x,
                    top: layout.date.y,
                    width: UI_WIDTHS.date,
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
                    width: UI_WIDTHS.footer,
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
          </CardContent>
        </Card>

        {/* Toolbar */}
        <Card className="order-2">
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <Label className="text-sm mr-2">Layout:</Label>
              <Button
                variant={editLayout ? "default" : "outline"}
                size="sm"
                onClick={() => setEditLayout((v) => !v)}
                title="Toggle layout edit mode"
              >
                {editLayout ? "Editing" : "Locked"}
              </Button>
              <Separator orientation="vertical" className="mx-2 h-6" />
              <Button
                size="sm"
                variant="outline"
                onClick={() => setLayout(classicLayout)}
              >
                Preset: Classic
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setLayout({
                    ...classicLayout,
                    leftLogo: { x: CANVAS_DEFAULT.w / 2 - 75, y: 28 },
                    rightLogo: { x: CANVAS_DEFAULT.w / 2 - 75, y: 28 },
                    title: {
                      x: CANVAS_DEFAULT.w / 2 - UI_WIDTHS.title / 2,
                      y: 190,
                    },
                    subtitle: {
                      x: CANVAS_DEFAULT.w / 2 - UI_WIDTHS.subtitle / 2,
                      y: 234,
                    },
                    name: {
                      x: CANVAS_DEFAULT.w / 2 - UI_WIDTHS.name / 2,
                      y: 272,
                    },
                    midline: {
                      x: CANVAS_DEFAULT.w / 2 - UI_WIDTHS.midline / 2,
                      y: 310,
                    },
                    course: {
                      x: CANVAS_DEFAULT.w / 2 - UI_WIDTHS.course / 2,
                      y: 344,
                    },
                    date: {
                      x: CANVAS_DEFAULT.w / 2 - UI_WIDTHS.date / 2,
                      y: 380,
                    },
                    sign1: { x: 64, y: CANVAS_DEFAULT.h - 190 },
                    sign2: {
                      x: CANVAS_DEFAULT.w - 360,
                      y: CANVAS_DEFAULT.h - 190,
                    },
                    footer: {
                      x: CANVAS_DEFAULT.w / 2 - UI_WIDTHS.footer / 2,
                      y: CANVAS_DEFAULT.h - 70,
                    },
                  })
                }
              >
                Preset: Centered
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setLayout({
                    ...classicLayout,
                    leftLogo: { x: 20, y: 18 },
                    rightLogo: { x: CANVAS_DEFAULT.w - 170, y: 18 },
                    title: { x: 24, y: 170 },
                    subtitle: { x: 24, y: 210 },
                    name: { x: 24, y: 248 },
                    midline: { x: 24, y: 286 },
                    course: { x: 24, y: 324 },
                    date: {
                      x: CANVAS_DEFAULT.w / 2 - UI_WIDTHS.date / 2,
                      y: 362,
                    },
                    sign1: { x: 24, y: CANVAS_DEFAULT.h - 200 },
                    sign2: {
                      x: CANVAS_DEFAULT.w - 360,
                      y: CANVAS_DEFAULT.h - 200,
                    },
                    footer: {
                      x: CANVAS_DEFAULT.w / 2 - UI_WIDTHS.footer / 2,
                      y: CANVAS_DEFAULT.h - 70,
                    },
                  })
                }
              >
                Preset: Banner
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => setLayout(classicLayout)}
              >
                Reset
              </Button>

              <div className="ml-auto flex gap-2">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm">Issue (no email)</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Issue certificate without emailing?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        We’ll create a serial, render the PDF with it, and
                        attach the file to this application.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => saveAndIssue(false)}>
                        Issue
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="outline">
                      Issue &amp; email
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Issue certificate and send email?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        We’ll create a serial, render the PDF with it, attach
                        the file, and then email{" "}
                        {app?.user.email || "(no email)"}.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => saveAndIssue(true)}>
                        Issue &amp; email
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>

            {/* Controls */}
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              <div className="space-y-1">
                <Label className="text-xs">Title</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Subtitle</Label>
                <Input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Candidate</Label>
                <Input
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Middle line</Label>
                <Input
                  value={midline}
                  onChange={(e) => setMidline(e.target.value)}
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
              <div className="space-y-1 col-span-full lg:col-span-2">
                <Label className="text-xs">Footer text</Label>
                <Input
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Expiry</Label>
                <select
                  className="h-9 rounded-md border px-3 text-sm bg-background w-full"
                  value={String(years)}
                  onChange={(e) => setYears(Number(e.target.value))}
                >
                  {Array.from({ length: 8 }, (_, i) => i + 1).map((y) => (
                    <option key={y} value={y}>
                      {y} year{y > 1 ? "s" : ""}
                    </option>
                  ))}
                </select>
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

              {/* Sign 1 */}
              <div className="space-y-1 col-span-full lg:col-span-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Signature 1</Label>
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

              {/* Sign 2 */}
              <div className="space-y-1 col-span-full lg:col-span-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Signature 2</Label>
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
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
