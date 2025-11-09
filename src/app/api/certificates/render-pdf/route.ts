// app/api/certificates/render-pdf/route.ts
import { prisma } from "@/lib/prisma";
import fs from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

export const runtime = "nodejs";

/* =============================================================================
   🔧 SIMPLE CONTROLS — tweak these numbers only
   ========================================================================== */
// Global PDF size (A4 landscape in points)
const PDF_SIZE = { w: 842, h: 595 } as const;

// 1) Global nudge applied to EVERYTHING (pixels in the PDF)
const GLOBAL_NUDGE = { dx: 0, dy: 0 };

// 2) Logo/sign sizes (pixels in the UI, auto-scaled to PDF)
const BOX_SIZES = {
  leftLogo: { w: 128, h: 128 },
  rightLogo: { w: 120, h: 120 },
  signH: 80,
} as const;

// 3) Per-element nudges (pixels in the PDF)
const NUDGE = {
  leftLogo: { dx: 8, dy: -8 },
  rightLogo: { dx: 0, dy: -8 },
  sign1: { dx: 0, dy: 8 }, // bottom-left signature
  sign2: { dx: 70, dy: 8 }, // bottom-right signature
  textAll: { dx: 0, dy: -50 }, // applied to ALL centered text lines
  text: {
    title: { dx: 0, dy: 0 },
    subtitle: { dx: 0, dy: 0 },
    name: { dx: 0, dy: 0 },
    midline: { dx: 0, dy: 0 },
    course: { dx: 0, dy: 0 },
    date: { dx: 0, dy: 0 },
    footer: { dx: 0, dy: 50 },
  },
} as const;

// 4) Text block widths (must match your UI boxes; change to re-center any line)
const TEXT_UI_WIDTHS: Record<string, number> = {
  title: 720,
  subtitle: 440,
  name: 440,
  midline: 560,
  course: 600,
  date: 160,
  footer: 480,
};

// 5) Logo fit mode: "contain" (no crop) or "cover" (fill box, may crop)
const LOGO_FIT_MODE: "contain" | "cover" = "contain";

/* =============================================================================
   Types
   ========================================================================== */
type Pos = { x: number; y: number };
type Layout = { [k: string]: Pos };
type CanvasSize = { w: number; h: number };

type Body = {
  userId?: number | null;
  applicationId?: number | null;
  certificateId?: number | null;
  name: string;
  subpath?: string | null;
  payload: {
    title?: string | null;
    subtitle?: string | null;
    candidateName?: string | null;
    certName?: string | null;
    certType?: string | null;
    dateIssued?: string | null;
    serial?: string | null;
    footerText?: string | null;

    leftLogo?: string | null;
    rightLogo?: string | null;
    sign1?: string | null;
    sign2?: string | null;

    showSign1?: boolean | null;
    showSign2?: boolean | null;

    layout?: Layout | null;
    canvas?: CanvasSize | null;

    midline?: string | null;

    // Optional client overrides; server falls back to BOX_SIZES/TEXT_UI_WIDTHS
    renderBox?: {
      logoLeft?: { w: number; h: number };
      logoRight?: { w: number; h: number };
      signH?: number;
      widths?: Record<string, number>;
    };
  };
};

/* =============================================================================
   Helpers
   ========================================================================== */
function sanitizeFileName(name: string) {
  const base = (name || "certificate.pdf").trim();
  const safe = base.replace(/\s+/g, "-").replace(/[^a-zA-Z0-9._-]/g, "");
  return safe.toLowerCase().endsWith(".pdf") ? safe : `${safe}.pdf`;
}

function sanitizeSubpath(raw?: string | null) {
  const s = (raw || "").trim().replace(/\\/g, "/");
  const cleaned = s
    .replace(/[^a-zA-Z0-9/_-]/g, "")
    .replace(/\/+/g, "/")
    .replace(/^\/|\/$/g, "");
  return cleaned.includes("..") ? "" : cleaned;
}

function asRelPublic(p?: string | null) {
  const s = (p || "").toString();
  return s.startsWith("/") ? s.slice(1) : s;
}

async function ensureDir(p: string) {
  await fs.mkdir(p, { recursive: true });
}

function S(v: unknown) {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}

async function readImgBytes(
  urlOrPath?: string | null
): Promise<Uint8Array | null> {
  if (!urlOrPath) return null;
  try {
    if (/^https?:\/\//i.test(urlOrPath)) {
      const res = await fetch(urlOrPath);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      return new Uint8Array(buf);
    }
    const rel = urlOrPath.replace(/^\/+/, "");
    const abs = path.join(process.cwd(), "public", rel);
    return await fs.readFile(abs);
  } catch {
    return null;
  }
}

async function embed(pdf: PDFDocument, bytes: Uint8Array | null) {
  if (!bytes) return null;
  try {
    return await pdf.embedPng(bytes);
  } catch {
    try {
      return await pdf.embedJpg(bytes);
    } catch {
      return null;
    }
  }
}

/** Map UI coordinates (top-left origin, 1123×794 by default) to PDF coords (bottom-left origin, 842×595). */
function scale(pos: Pos, cw: number, ch: number, pw: number, ph: number) {
  const sx = pw / cw;
  const sy = ph / ch;
  // base transform
  let x = pos.x * sx;
  let y = ph - pos.y * sy;
  // global nudge
  x += GLOBAL_NUDGE.dx;
  y += GLOBAL_NUDGE.dy;
  return { x, y };
}

function drawCentered(
  page: any,
  font: any,
  txt: string,
  size: number,
  cx: number,
  y: number,
  bold = false,
  color = rgb(0, 0, 0)
) {
  if (!txt) return;
  const f = bold ? font.bold : font.normal;
  const w = f.widthOfTextAtSize(txt, size);
  page.drawText(txt, { x: cx - w / 2, y, size, font: f, color });
}

function fitBoxSize(
  imgW: number,
  imgH: number,
  boxW: number,
  boxH: number
): { w: number; h: number } {
  if (!imgW || !imgH) return { w: boxW, h: boxH };
  const r =
    LOGO_FIT_MODE === "cover"
      ? Math.max(boxW / imgW, boxH / imgH)
      : Math.min(boxW / imgW, boxH / imgH);
  return { w: imgW * r, h: imgH * r };
}

// Only show type for these
function withTypeLine(name: string, typeRaw?: string | null) {
  const type = (typeRaw || "").trim().toUpperCase();
  return type === "GOLD" || type === "SILVER" || type === "TRAINER"
    ? `${name} (${typeRaw})`
    : name;
}

/* =============================================================================
   POST
   ========================================================================== */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as Body | null;
    if (!body)
      return NextResponse.json(
        { ok: false, error: "Invalid JSON" },
        { status: 400 }
      );

    const userIdRaw = Number(body.userId);
    const isPreview = !Number.isFinite(userIdRaw) || userIdRaw <= 0;
    const userId = isPreview ? null : userIdRaw;

    const name = sanitizeFileName(S(body.name));
    if (!name)
      return NextResponse.json(
        { ok: false, error: "Missing name" },
        { status: 400 }
      );

    const subpath = sanitizeSubpath(
      isPreview ? body.subpath || "previews" : body.subpath || ""
    );
    const p = body.payload;
    if (!p)
      return NextResponse.json(
        { ok: false, error: "Missing payload" },
        { status: 400 }
      );

    let serial = S(p.serial).trim() || null;

    // Canvas as designed in UI
    const cw = Math.max(1, Number(p.canvas?.w || 1123));
    const ch = Math.max(1, Number(p.canvas?.h || 794));

    // PDF size
    const pw = PDF_SIZE.w;
    const ph = PDF_SIZE.h;

    // Create PDF
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([pw, ph]);

    const fontNormal = await pdf.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const fonts = { normal: fontNormal, bold: fontBold };

    // Background white
    page.drawRectangle({
      x: 0,
      y: 0,
      width: pw,
      height: ph,
      color: rgb(1, 1, 1),
    });

    const blue = rgb(0.16, 0.45, 0.67);
    const gray = rgb(0.35, 0.35, 0.35);

    const layout: Layout = (p.layout as any) || {};

    // Effective text widths (UI px → PDF scaling happens later)
    const widths: Record<string, number> = {
      ...TEXT_UI_WIDTHS,
      ...(p.renderBox?.widths || {}),
    };

    // Effective logo/sign sizes (UI px → PDF size computed per draw)
    const boxLeft = {
      w: p.renderBox?.logoLeft?.w ?? BOX_SIZES.leftLogo.w,
      h: p.renderBox?.logoLeft?.h ?? BOX_SIZES.leftLogo.h,
    };
    const boxRight = {
      w: p.renderBox?.logoRight?.w ?? BOX_SIZES.rightLogo.w,
      h: p.renderBox?.logoRight?.h ?? BOX_SIZES.rightLogo.h,
    };
    const signH = p.renderBox?.signH ?? BOX_SIZES.signH;

    // read images
    const leftImg = await embed(
      pdf,
      await readImgBytes(p.leftLogo ?? undefined)
    );
    const rightImg = await embed(
      pdf,
      await readImgBytes(p.rightLogo ?? undefined)
    );
    const sign1Img = await embed(pdf, await readImgBytes(p.sign1 ?? undefined));
    const sign2Img = await embed(pdf, await readImgBytes(p.sign2 ?? undefined));

    // ── Draw logos (with per-element nudge) ────────────────────────────────────
    if (leftImg && layout.leftLogo) {
      const pos = scale(layout.leftLogo, cw, ch, pw, ph);
      const fitted = fitBoxSize(
        leftImg.width,
        leftImg.height,
        boxLeft.w * (pw / cw),
        boxLeft.h * (ph / ch)
      );
      page.drawImage(leftImg, {
        x: pos.x + NUDGE.leftLogo.dx,
        y: pos.y - fitted.h + NUDGE.leftLogo.dy, // top-left anchor
        width: fitted.w,
        height: fitted.h,
      });
    }

    if (rightImg && layout.rightLogo) {
      const pos = scale(layout.rightLogo, cw, ch, pw, ph);
      const fitted = fitBoxSize(
        rightImg.width,
        rightImg.height,
        boxRight.w * (pw / cw),
        boxRight.h * (ph / ch)
      );
      page.drawImage(rightImg, {
        x: pos.x + NUDGE.rightLogo.dx,
        y: pos.y - fitted.h + NUDGE.rightLogo.dy,
        width: fitted.w,
        height: fitted.h,
      });
    }

    // ── Text values ───────────────────────────────────────────────────────────
    const title = S(p.title ?? "");
    const subtitle = S(p.subtitle ?? "");
    const candidateName = S(p.candidateName ?? "");
    const midline = S(p.midline ?? "");
    const certName = S(p.certName ?? "");
    const certType = S(p.certType ?? "");
    const dateIssued = S(p.dateIssued ?? "");
    const footerText = S(p.footerText ?? "");

    const courseLine = withTypeLine(certName, certType);

    // ── Centered text helper (applies nudges) ─────────────────────────────────
    function centerText(
      layoutKey: string,
      text: string,
      size: number,
      bold = false,
      color = rgb(0, 0, 0)
    ) {
      const pos = layout[layoutKey];
      if (!pos || !text) return;
      const scaled = scale(pos, cw, ch, pw, ph);
      const uiWidth = widths[layoutKey] ?? 720;
      const pdfWidth = uiWidth * (pw / cw);

      const fieldNudge = (
        NUDGE.text as Record<string, { dx: number; dy: number }>
      )[layoutKey] || { dx: 0, dy: 0 };
      const cx = scaled.x + pdfWidth / 2 + NUDGE.textAll.dx + fieldNudge.dx;
      const y = scaled.y + NUDGE.textAll.dy + fieldNudge.dy;

      drawCentered(page, fonts, text, size, cx, y, bold, color);
    }

    // ── Draw centered text lines ──────────────────────────────────────────────
    centerText("title", title, 24, true, blue);
    centerText("subtitle", subtitle, 12, false, blue);
    centerText("name", candidateName, 18, true, rgb(0, 0, 0));
    centerText("midline", midline, 12, false, blue);
    centerText("course", courseLine, 18, true, rgb(0, 0, 0));
    centerText("date", dateIssued, 12, false, rgb(0, 0, 0));

    // ── Signatures (with per-element nudge) ───────────────────────────────────
    if (p.showSign1 && sign1Img && layout.sign1) {
      const pos = scale(layout.sign1, cw, ch, pw, ph);
      const ratio = sign1Img.width / sign1Img.height;
      const w = signH * ratio;
      page.drawImage(sign1Img, {
        x: pos.x + NUDGE.sign1.dx,
        y: pos.y - signH + NUDGE.sign1.dy,
        width: w,
        height: signH,
      });

      // caption (left-aligned)
      const lines = [
        "Professor Emeritus Dr Sureswaran Ramadass",
        "Emeritus Chair",
        "IPv6 Education Certification Logo Program",
      ];
      let ty = pos.y - signH - 12 + NUDGE.sign1.dy;
      for (const l of lines) {
        page.drawText(l, {
          x: pos.x + NUDGE.sign1.dx,
          y: ty,
          size: 10,
          font: fontNormal,
          color: rgb(0, 0, 0),
        });
        ty -= 11;
      }
    }

    if (p.showSign2 && sign2Img && layout.sign2) {
      const pos = scale(layout.sign2, cw, ch, pw, ph);
      const ratio = sign2Img.width / sign2Img.height;
      const w = signH * ratio;
      page.drawImage(sign2Img, {
        x: pos.x + NUDGE.sign2.dx,
        y: pos.y - signH + NUDGE.sign2.dy,
        width: w,
        height: signH,
      });

      // caption (right-aligned to image width)
      const lines = ["Dr Latif Ladid", "Founder & President", "IPv6 Forum"];
      let ty = pos.y - signH - 12 + NUDGE.sign2.dy;
      for (const l of lines) {
        const tw = fontNormal.widthOfTextAtSize(l, 10);
        page.drawText(l, {
          x: pos.x + NUDGE.sign2.dx + w - tw,
          y: ty,
          size: 10,
          font: fontNormal,
          color: rgb(0, 0, 0),
        });
        ty -= 11;
      }
    }

    // ── Footer (centered) ─────────────────────────────────────────────────────
    if (layout.footer) {
      const pos = scale(layout.footer, cw, ch, pw, ph);
      const uiWidth = widths.footer ?? 480;
      const pdfWidth = uiWidth * (pw / cw);
      const cx = pos.x + pdfWidth / 2 + NUDGE.textAll.dx + NUDGE.text.footer.dx;
      let ty = pos.y + NUDGE.textAll.dy + NUDGE.text.footer.dy;

      const lines = footerText
        ? [footerText]
        : [
            "Verify this Certificate Authenticity at",
            "https://education.ipv6forum.com",
          ];

      for (const l of lines) {
        const tw = fontNormal.widthOfTextAtSize(l, 9);
        page.drawText(l, {
          x: cx - tw / 2,
          y: ty,
          size: 9,
          font: fontNormal,
          color: gray,
        });
        ty -= 11;
      }

      const serialLine = `Certificate Verification No. : # ${serial ?? "—"}`;
      const tw = fontNormal.widthOfTextAtSize(serialLine, 9);
      page.drawText(serialLine, {
        x: cx - tw / 2,
        y: ty,
        size: 9,
        font: fontNormal,
        color: gray,
      });
    }

    // ── Save PDF ──────────────────────────────────────────────────────────────
    const publicDir = path.join(process.cwd(), "public");
    const baseDir = isPreview
      ? path.join(publicDir, "certificates", "previews")
      : path.join(publicDir, "documents", String(userId));
    const outDir = subpath ? path.join(baseDir, subpath) : baseDir;
    await ensureDir(outDir);

    const abs = path.join(outDir, name);
    const pdfBytes = await pdf.save();
    await fs.writeFile(abs, pdfBytes);

    if (isPreview) {
      const rel = path
        .join("certificates", "previews", subpath || "", name)
        .replace(/\\/g, "/");
      return NextResponse.json({
        ok: true,
        doc: { url: `/${asRelPublic(rel)}` },
      });
    }

    const rel = path
      .join("documents", String(userId), subpath || "", name)
      .replace(/\\/g, "/");
    const created = await prisma.user_docs.create({
      data: {
        user_id: userId!,
        cert_name: name.replace(/\.pdf$/i, ""),
        file: rel,
      },
      select: { id: true, cert_name: true, file: true, validity_date: true },
    });

    return NextResponse.json({
      ok: true,
      doc: {
        id: created.id,
        name: created.cert_name,
        url: `/${asRelPublic(created.file)}`,
        validityDate: created.validity_date,
      },
    });
  } catch (err: any) {
    console.error("render-pdf error", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed" },
      { status: 500 }
    );
  }
}
