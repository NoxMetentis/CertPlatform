// app/api/webhooks/paypal/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { promises as fs } from "node:fs";
import path from "node:path";

export const runtime = "nodejs";

/** Pretty simple, branded-ish receipt (same style as the invoice endpoint). */
async function buildReceiptPdfBytes(args: {
  brand: string;
  orderId: string;
  amount: number;
  currency: string;
  issuedAt: Date;
  applicantName: string;
  applicantEmail?: string | null;
  provider: string;
  captureId?: string | null;
  voucher?: string | null;
  instituteName?: string | null;
  instituteCompany?: string | null;
  certLine: string;
}) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const BRAND_COLOR = rgb(0.15, 0.36, 0.78);
  const margin = 50;
  let x = margin;
  let y = 841.89 - margin;

  const draw = (
    text: string,
    opts?: { size?: number; bold?: boolean; color?: { r: number; g: number; b: number } }
  ) => {
    const size = opts?.size ?? 12;
    page.drawText(text, {
      x,
      y,
      size,
      font: opts?.bold ? bold : font,
      color: opts?.color ? rgb(opts.color.r, opts.color.g, opts.color.b) : rgb(0, 0, 0),
    });
    y -= size + 6;
  };

  const rightText = (text: string, size = 12, isBold = false) => {
    const width = (isBold ? bold : font).widthOfTextAtSize(text, size);
    page.drawText(text, {
      x: 595.28 - margin - width,
      y,
      size,
      font: isBold ? bold : font,
    });
  };

  const hr = (gap = 10) => {
    page.drawLine({
      start: { x: margin, y: y - 4 },
      end: { x: 595.28 - margin, y: y - 4 },
      thickness: 1,
      color: rgb(0.88, 0.88, 0.88),
    });
    y -= gap + 6;
  };

  // Header band
  page.drawRectangle({
    x: 0, y: 841.89 - 100, width: 595.28, height: 100, color: BRAND_COLOR,
  });
  page.drawText(args.brand, { x: margin, y: 841.89 - 60, size: 20, font: bold, color: rgb(1, 1, 1) });
  page.drawText("Payment Receipt", { x: margin, y: 841.89 - 85, size: 14, font, color: rgb(1, 1, 1) });
  y = 841.89 - 120;

  // Meta box
  page.drawRectangle({
    x: margin, y: y - 70, width: 595.28 - margin * 2, height: 70, color: rgb(0.97, 0.98, 1)
  });
  const metaY = y - 18;
  const dateFmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).format(args.issuedAt);
  page.drawText(`Receipt #: ${args.orderId}`, { x: margin + 12, y: metaY, size: 10, font });
  page.drawText(`Date: ${dateFmt}`, { x: margin + 12, y: metaY - 16, size: 10, font });
  page.drawText(`Status: CAPTURED`, { x: margin + 12, y: metaY - 32, size: 10, font });
  y -= 90;

  // Two columns: Billed To / Provider
  draw("Billed To", { bold: true });
  draw(args.applicantName, { size: 10 });
  if (args.applicantEmail) draw(args.applicantEmail, { size: 10 });

  const col2X = 320;
  const savedX = x;
  const savedY = y + 36;
  x = col2X; y = savedY;
  draw("Provider", { bold: true });
  draw(`${args.provider} — Capture: ${args.captureId || "—"}`, { size: 10 });
  if (args.voucher) draw(`Voucher: ${args.voucher}`, { size: 10 });

  // Institute below
  x = savedX; y -= 12;
  draw("Training Provider", { bold: true });
  if (args.instituteName) draw(args.instituteName, { size: 10 });
  if (args.instituteCompany) draw(args.instituteCompany, { size: 10 });

  hr();

  // Details row
  draw("Details", { bold: true });
  const lineY = y;
  page.drawText(args.certLine, { x, y: lineY, size: 10, font });
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: args.currency }).format(args.amount);
  rightText(money, 10, false);
  y -= 18;
  hr();

  // Total bar
  page.drawRectangle({
    x: margin, y: y - 36, width: 595.28 - margin * 2, height: 36, color: rgb(0.96, 1, 0.96)
  });
  page.drawText("Total", { x: margin + 12, y: y - 14, size: 12, font: bold });
  const totalStr = money;
  page.drawText(totalStr, {
    x: 595.28 - margin - bold.widthOfTextAtSize(totalStr, 14),
    y: y - 16, size: 14, font: bold,
  });
  y -= 52;

  // Footer note
  draw("Thank you for your payment. Keep this receipt for your records.", {
    size: 9, color: { r: 0.4, g: 0.4, b: 0.4 }
  });

  return await pdf.save();
}

async function saveReceiptToDisk(orderId: string, bytes: Uint8Array) {
  const now = new Date();
  const dir = path.join(
    process.cwd(),
    "public",
    "receipts",
    String(now.getFullYear()),
    String(now.getMonth() + 1).padStart(2, "0"),
  );
  await fs.mkdir(dir, { recursive: true });
  const filePath = path.join(dir, `receipt-${orderId}.pdf`);
  await fs.writeFile(filePath, Buffer.from(bytes));
  const url = `/receipts/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/receipt-${orderId}.pdf`;
  return { filePath, url };
}

export async function POST(req: NextRequest) {
  const headers = Object.fromEntries(req.headers);
  let payload: any = null;

  try {
    const txt = await req.text();
    try { payload = JSON.parse(txt); } catch { payload = txt; }

    console.log("[paypal:webhook] headers", {
      "paypal-transmission-id": headers["paypal-transmission-id"],
      "paypal-transmission-time": headers["paypal-transmission-time"],
      "paypal-cert-url": headers["paypal-cert-url"],
      "paypal-transmission-sig": (headers["paypal-transmission-sig"] || "").slice(0, 20) + "...",
      "paypal-auth-algo": headers["paypal-auth-algo"],
      "webhook-id-env": process.env.PAYPAL_WEBHOOK_ID ? "present" : "missing",
    });

    const eventType = payload?.event_type;
    const resource = payload?.resource;

    console.log("[paypal:webhook] event", eventType);

    // Only act on capture completed
    if (eventType !== "PAYMENT.CAPTURE.COMPLETED") {
      console.log("[paypal:webhook] ignored event");
      return NextResponse.json({ ok: true });
    }

    const captureId = resource?.id;
    const orderId = resource?.supplementary_data?.related_ids?.order_id;
    const amountStr = resource?.amount?.value;
    const currency = resource?.amount?.currency_code || "USD";

    console.log("[paypal:webhook] ids", { orderId, captureId, amount: amountStr, currency });

    if (!orderId || !captureId) {
      console.warn("[paypal:webhook] missing orderId or captureId");
      return NextResponse.json({ ok: true });
    }

    const pay = await prisma.payment.findUnique({ where: { orderId } });
    if (!pay) {
      console.warn("[paypal:webhook] payment not found for orderId", orderId);
      return NextResponse.json({ ok: true });
    }

    // Idempotency: if already linked to application, just backfill captureId/rawWebhook/status
    if (pay.applicationId) {
      console.log("[paypal:webhook] already linked to applicationId", pay.applicationId);
      if (!pay.captureId || pay.status !== "captured") {
        await prisma.payment.update({
          where: { orderId },
          data: { captureId, rawWebhook: payload, status: "captured" },
        });
        console.log("[paypal:webhook] backfilled captureId/status");
      }

      // Also ensure receipt exists (idempotent)
      try {
        const existing = await prisma.receipt?.findUnique?.({ where: { orderId } }).catch(() => null);
        if (!existing) {
          await tryCreateReceipt(orderId, pay.userId, pay.certificateId, pay.instituteId, Number(amountStr || pay.amount || 0), currency, captureId, pay);
        }
      } catch (e) {
        console.warn("[paypal:webhook] ensure-receipt error (ignored):", (e as any)?.message);
      }

      return NextResponse.json({ ok: true });
    }

    console.log("[paypal:webhook] creating application + marking voucher…", {
      userId: pay.userId, certificateId: pay.certificateId, instituteId: pay.instituteId, voucherCode: pay.voucherCode,
    });

    const applicationId = await prisma.$transaction(async (tx) => {
      // Mark voucher used (if any)
      if (pay.voucherCode) {
        const v = await tx.voucher.findFirst({ where: { voucher_code: pay.voucherCode } });
        if (v && !v.used_by && v.status === 1 && (!v.expire_date || v.expire_date >= new Date())) {
          await tx.voucher.update({
            where: { id: v.id },
            data: { used_by: pay.userId, used_date: new Date() },
          });
          console.log("[paypal:webhook] voucher marked used", pay.voucherCode);
        } else {
          console.log("[paypal:webhook] voucher not updated (not found/used/inactive/expired)");
        }
      }

      // Create application
      const app = await tx.apply_certificate.create({
        data: {
          user_id: pay.userId,
          certificate_id: pay.certificateId,
          institute_id: pay.instituteId,
          apply_date: new Date().toISOString().slice(0, 10),
          status: "APPLIED",
          voucher_code: pay.voucherCode || null,
        },
        select: { id: true },
      });
      console.log("[paypal:webhook] application created", app.id);

      // Update payment
      await tx.payment.update({
        where: { orderId },
        data: {
          captureId,
          status: "captured",
          applicationId: app.id,
          rawWebhook: payload,
        },
      });
      console.log("[paypal:webhook] payment updated with applicationId", app.id);

      return app.id;
    });

    // Create & store receipt (best-effort, outside of main transaction)
    try {
      const amt = Number(amountStr || pay.amount || 0);
      await tryCreateReceipt(orderId, pay.userId, pay.certificateId, pay.instituteId, amt, currency, captureId, pay);
    } catch (e) {
      console.warn("[paypal:webhook] receipt creation failed (ignored):", (e as any)?.message);
    }

    return NextResponse.json({ ok: true, applicationId });
  } catch (err: any) {
    console.error("[paypal:webhook] ERROR", err?.message, err);
    // Return 200 in dev to avoid retry storms
    return NextResponse.json({ ok: true });
  }
}

async function tryCreateReceipt(
  orderId: string,
  userId: number,
  certificateId: number,
  instituteId: number,
  amount: number,
  currency: string,
  captureId: string | null,
  payRow: any
) {
  // If your schema doesn’t have Receipt, you can skip this whole function.
  // Check idempotency
  const existing = await prisma.receipt?.findUnique?.({ where: { orderId } }).catch(() => null);
  if (existing) {
    console.log("[paypal:webhook] receipt already exists", orderId);
    return;
  }

  // Load labels to make a nicer PDF
  const [user, cert, inst] = await Promise.all([
    prisma.users?.findUnique?.({ where: { id: userId } }).catch(() => null) as any,
    prisma.certificates?.findUnique?.({ where: { id: certificateId } }).catch(() => null) as any,
    prisma.institutes?.findUnique?.({ where: { id: instituteId } }).catch(() => null) as any,
  ]);

  const certLine = cert?.type ? `${cert?.name} — ${cert?.type}` : (cert?.name || `Certificate #${certificateId}`);

  // Build PDF bytes
  const pdfBytes = await buildReceiptPdfBytes({
    brand: process.env.APP_BRAND || "IPv6 Forum Certificates",
    orderId,
    amount,
    currency,
    issuedAt: new Date(),
    applicantName: user?.full_name || user?.name || user?.email || `User #${userId}`,
    applicantEmail: user?.email,
    provider: "PAYPAL",
    captureId,
    voucher: payRow?.voucherCode || null,
    instituteName: inst?.name,
    instituteCompany: inst?.company,
    certLine,
  });

  // Save file to /public/receipts/YYYY/MM
  const { url } = await saveReceiptToDisk(orderId, pdfBytes);

  // Persist row (if your model exists)
  if ((prisma as any).receipt?.create) {
    await prisma.receipt.create({
      data: {
        orderId,
        userId,
        certificateId,
        instituteId,
        amount: new Prisma.Decimal(amount),
        currency,
        paymentId: payRow?.id ?? null,
        fileUrl: url,
      },
    });
    console.log("[paypal:webhook] receipt stored", url);
  } else {
    console.log("[paypal:webhook] prisma.receipt model not found; skipped DB row", url);
  }
}
