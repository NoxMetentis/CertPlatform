// app/api/payments/invoice/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export const runtime = "nodejs";

const BRAND = process.env.APP_BRAND || "IPv6 Forum Certificates";
const BRAND_COLOR = rgb(0.15, 0.36, 0.78); // ~ #275CC7

function fmtMoney(n: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    n
  );
}
function fmtDate(d = new Date(), tz = "Asia/Kuala_Lumpur") {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

// Safely parse a price string like "$50", " 50.00 USD ", "USD 75", etc.
function parsePriceString(raw: unknown, fallback: number) {
  const n = Number(String(raw ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : fallback;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const orderId = (searchParams.get("orderId") || "").trim();
  if (!orderId) {
    return NextResponse.json(
      { ok: false, error: "Missing orderId" },
      { status: 400 }
    );
  }

  // 1) Try Payment first (PAID flows)
  const pay = await prisma.payment
    .findUnique({ where: { orderId } })
    .catch(() => null);

  // 2) If no Payment, try Receipt (FREE flows)
  const rec = !pay
    ? await prisma.receipt.findUnique({ where: { orderId } }).catch(() => null)
    : null;

  if (!pay && !rec) {
    return NextResponse.json(
      { ok: false, error: "Order not found" },
      { status: 404 }
    );
  }

  // Normalize fields from whichever source we have
  const isFromPayment = !!pay;

  const currency = (
    isFromPayment ? pay!.currency : rec!.currency || "USD"
  ).toUpperCase();
  const amountPaid = Number(isFromPayment ? pay!.amount : rec!.amount || 0);

  const userId = isFromPayment ? pay!.userId : rec!.userId;
  const certificateId = isFromPayment ? pay!.certificateId : rec!.certificateId;
  const instituteId = isFromPayment ? pay!.instituteId : rec!.instituteId;

  const issuedAt: Date = isFromPayment
    ? (pay as any).createdAt
      ? new Date((pay as any).createdAt)
      : new Date()
    : (rec as any).createdAt
      ? new Date((rec as any).createdAt)
      : new Date();

  // Load labels (tolerate missing rows)
  const [user, cert, inst] = await Promise.all([
    prisma.users
      ?.findUnique?.({ where: { id: userId } })
      .catch(() => null) as any,
    certificateId
      ? (prisma.certificates
          ?.findUnique?.({ where: { id: certificateId } })
          .catch(() => null) as any)
      : null,
    prisma.institutes
      ?.findUnique?.({ where: { id: instituteId } })
      .catch(() => null) as any,
  ]);

  const applicantName =
    user?.full_name || user?.name || user?.email || "Applicant";
  const applicantEmail = user?.email || "—";
  const certName =
    cert?.name ||
    (certificateId ? `Certificate #${certificateId}` : "Issuance Rights");
  const certType = cert?.type || "";
  const instituteName =
    inst?.name || (instituteId ? `Institute #${instituteId}` : "—");
  const instituteCompany = inst?.company || ""; // if absent in schema, it stays empty

  // Original catalog price (for visual table). If missing, fallback to amountPaid
  const originalPrice = parsePriceString(cert?.price, amountPaid);

  // Discount (only meaningful for paid w/ voucher). For free receipts, discount = original - paid if positive.
  const voucherCode = isFromPayment ? pay!.voucherCode : null;
  const discount = Math.max(0, originalPrice - amountPaid);

  const lineDesc = certType ? `${certName} — ${certType}` : certName;
  const txn = {
    source: isFromPayment ? "PAYMENT" : "RECEIPT",
    provider: isFromPayment
      ? String(pay!.provider || "paypal").toUpperCase()
      : "INTERNAL",
    orderId: orderId,
    captureId: isFromPayment ? pay!.captureId || "—" : "—",
    status: isFromPayment ? pay!.status || "—" : "RECORDED",
    voucher: voucherCode || null,
  };

  // ---- Build PDF (A4) ----
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4 portrait
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const margin = 50;
  let x = margin;
  let y = 841.89 - margin;

  const draw = (
    text: string,
    opts?: {
      size?: number;
      bold?: boolean;
      color?: { r: number; g: number; b: number };
    }
  ) => {
    const size = opts?.size ?? 12;
    page.drawText(text, {
      x,
      y,
      size,
      font: opts?.bold ? bold : font,
      color: opts?.color
        ? rgb(opts.color.r, opts.color.g, opts.color.b)
        : rgb(0, 0, 0),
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
    x: 0,
    y: 841.89 - 100,
    width: 595.28,
    height: 100,
    color: BRAND_COLOR,
  });
  page.drawText(BRAND, {
    x: margin,
    y: 841.89 - 60,
    size: 20,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText(isFromPayment ? "Payment Receipt" : "Receipt", {
    x: margin,
    y: 841.89 - 85,
    size: 14,
    font,
    color: rgb(1, 1, 1),
  });

  y = 841.89 - 120;

  // Meta box
  page.drawRectangle({
    x: margin,
    y: y - 70,
    width: 595.28 - margin * 2,
    height: 70,
    color: rgb(0.97, 0.98, 1),
  });
  const metaY = y - 18;
  page.drawText(`Receipt #: ${txn.orderId}`, {
    x: margin + 12,
    y: metaY,
    size: 10,
    font,
  });
  page.drawText(`Date: ${fmtDate(issuedAt)}`, {
    x: margin + 12,
    y: metaY - 16,
    size: 10,
    font,
  });
  page.drawText(`Status: ${txn.status}`, {
    x: margin + 12,
    y: metaY - 32,
    size: 10,
    font,
  });
  y -= 90;

  // Two columns: Billed To / Provider
  draw("Billed To", { bold: true });
  draw(applicantName, { size: 10 });
  draw(applicantEmail, { size: 10 });

  const col2X = 320;
  const savedX = x;
  const savedY = y + 36;
  x = col2X;
  y = savedY;
  draw("Provider", { bold: true });
  draw(
    `${txn.source === "PAYMENT" ? txn.provider : "INTERNAL"}${txn.captureId ? ` — Capture: ${txn.captureId}` : ""}`,
    { size: 10 }
  );
  if (txn.voucher) draw(`Voucher: ${txn.voucher}`, { size: 10 });

  // Institute block
  x = savedX;
  y -= 12;
  draw("Training Provider", { bold: true });
  draw(instituteName, { size: 10 });
  if (instituteCompany) draw(instituteCompany, { size: 10 });

  hr();

  // Details table
  draw("Details", { bold: true });

  let lineY = y;
  page.drawText(lineDesc, { x, y: lineY, size: 10, font });
  rightText(fmtMoney(originalPrice, currency), 10, false);
  y -= 16;

  if (discount > 0) {
    lineY = y;
    const discLabel = txn.voucher ? `Discount (${txn.voucher})` : "Discount";
    page.drawText(discLabel, { x, y: lineY, size: 10, font });
    rightText(`-${fmtMoney(discount, currency)}`, 10, false);
    y -= 16;
  }

  hr();

  page.drawRectangle({
    x: margin,
    y: y - 36,
    width: 595.28 - margin * 2,
    height: 36,
    color: rgb(0.96, 1, 0.96),
  });
  page.drawText("Total", { x: margin + 12, y: y - 14, size: 12, font: bold });
  const totalStr = fmtMoney(amountPaid, currency);
  page.drawText(totalStr, {
    x: 595.28 - margin - bold.widthOfTextAtSize(totalStr, 14),
    y: y - 16,
    size: 14,
    font: bold,
  });
  y -= 52;

  draw("Thank you. Keep this document for your records.", {
    size: 9,
    color: { r: 0.4, g: 0.4, b: 0.4 },
  });

  const pdfBytes = await pdf.save();
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="receipt-${orderId}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
