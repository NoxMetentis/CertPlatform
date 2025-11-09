// app/api/paypal/capture/route.ts
import { prisma } from "@/lib/prisma";
import { markVoucherUsed } from "@/lib/vouchers";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DBG = process.env.VOUCHER_DEBUG === "1";

const PAYPAL_BASE =
  process.env.PAYPAL_MODE === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

async function paypalToken() {
  const id = process.env.PAYPAL_CLIENT_ID!;
  const secret = process.env.PAYPAL_CLIENT_SECRET!;
  const auth = Buffer.from(`${id}:${secret}`).toString("base64");
  if (DBG)
    console.log("[paypal:capture] token REQ", {
      mode: process.env.PAYPAL_MODE,
    });

  const resp = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}` },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
  });
  const txt = await resp.text();
  if (!resp.ok) {
    console.error("[paypal:capture] token ERROR", resp.status, txt);
    throw new Error("Failed to obtain PayPal token");
  }
  if (DBG) console.log("[paypal:capture] token OK");
  return JSON.parse(txt).access_token as string;
}

function safeJson<T = any>(txt: string): T | null {
  try {
    return JSON.parse(txt);
  } catch {
    return null;
  }
}
function plusOneYearEOD(from: Date) {
  const d = new Date(from);
  d.setFullYear(d.getFullYear() + 1);
  d.setHours(23, 59, 59, 999);
  return d;
}

async function ensureAtpRightsAndReceipt(opts: {
  paymentId: number;
  orderId: string;
  userId: number;
  instituteId: number;
  amount: number;
  currency: string;
}) {
  const now = new Date();
  const until = plusOneYearEOD(now);
  if (DBG) console.log("[paypal:capture] ensureAtpRightsAndReceipt IN", opts);

  await prisma.$transaction(async (tx) => {
    await tx.institutes.update({
      where: { id: opts.instituteId },
      data: { rights_activated_at: now, rights_active_until: until },
    });
    await tx.receipt.upsert({
      where: { orderId: opts.orderId },
      update: {},
      create: {
        orderId: opts.orderId,
        userId: opts.userId,
        certificateId: 0,
        instituteId: opts.instituteId,
        amount: opts.amount,
        currency: opts.currency,
        paymentId: opts.paymentId,
        fileUrl: `/receipts/${now.getFullYear()}/${now.getMonth() + 1}/receipt-${opts.orderId}.pdf`,
      },
    });
  });

  if (DBG) console.log("[paypal:capture] ensureAtpRightsAndReceipt OK");
}

async function ensureCertLinkedIfProvided(opts: {
  instituteId: number;
  certificateId: number | null;
  userId: number;
}) {
  if (DBG) console.log("[paypal:capture] ensureCertLinkedIfProvided IN", opts);
  const { instituteId, certificateId, userId } = opts;
  if (!certificateId || certificateId <= 0) {
    if (DBG) console.log("[paypal:capture] no cert to link");
    return;
  }

  const exists = await prisma.certificates_institutes.findFirst({
    where: { certificate_id: certificateId, institute_id: instituteId },
    select: { id: true },
  });
  if (exists) {
    if (DBG) console.log("[paypal:capture] already linked", exists.id);
    return;
  }

  await prisma.certificates_institutes.create({
    data: {
      certificate_id: certificateId,
      institute_id: instituteId,
      status: 0,
      applied_at: new Date(),
      applied_by_user_id: userId,
      reviewed_at: null,
      reviewed_by_user_id: null,
      review_notes: null,
      application_doc_url: null,
    },
  });
  if (DBG) console.log("[paypal:capture] link created");
}

export async function POST(req: NextRequest) {
  try {
    const { orderId } = (await req.json()) ?? {};
    if (DBG) console.log("[paypal:capture] IN", { orderId });

    if (!orderId) {
      if (DBG) console.warn("[paypal:capture] MISSING orderId");
      return NextResponse.json(
        { ok: false, error: "Missing orderId" },
        { status: 400 }
      );
    }

    const payment = await prisma.payment.findUnique({ where: { orderId } });
    if (DBG) console.log("[paypal:capture] DB payment", payment);
    if (!payment) {
      console.warn("[paypal:capture] payment row not found", orderId);
      return NextResponse.json(
        { ok: false, error: "Unknown orderId" },
        { status: 404 }
      );
    }

    // Idempotent branch
    if (payment.captureId || payment.status === "captured") {
      if (DBG)
        console.log("[paypal:capture] ALREADY captured", payment.captureId);
      if (payment.voucherCode && payment.userId) {
        const res = await markVoucherUsed({
          code: payment.voucherCode,
          userId: payment.userId,
        });
        if (DBG)
          console.log(
            "[paypal:capture] markVoucherUsed (already-captured) RES",
            res
          );
      }
      if (payment.purpose === "ATP_RIGHTS") {
        await ensureAtpRightsAndReceipt({
          paymentId: payment.id,
          orderId: payment.orderId,
          userId: payment.userId,
          instituteId: payment.instituteId,
          amount: Number(payment.amount),
          currency: payment.currency,
        });
        await ensureCertLinkedIfProvided({
          instituteId: payment.instituteId,
          certificateId: payment.certificateId || null,
          userId: payment.userId,
        });
      }
      return NextResponse.json({
        ok: true,
        alreadyCaptured: true,
        captureId: payment.captureId ?? null,
      });
    }

    // Fresh capture
    const at = await paypalToken();
    if (DBG) console.log("[paypal:capture] CAPTURE REQ → PayPal", orderId);
    const capRes = await fetch(
      `${PAYPAL_BASE}/v2/checkout/orders/${orderId}/capture`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${at}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      }
    );
    const capTxt = await capRes.text();
    const capJson = safeJson(capTxt);
    if (DBG)
      console.log("[paypal:capture] CAPTURE RESP", {
        status: capRes.status,
        bodyJson: capJson ?? capTxt,
      });

    if (!capRes.ok) {
      await prisma.payment.update({
        where: { orderId },
        data: { status: "failed", rawCapture: capJson ?? capTxt },
      });
      return NextResponse.json(
        { ok: false, error: "Capture failed" },
        { status: 502 }
      );
    }

    const captureId =
      capJson?.purchase_units?.[0]?.payments?.captures?.[0]?.id ??
      capJson?.id ??
      null;

    const updated = await prisma.payment.update({
      where: { orderId },
      data: { status: "captured", captureId, rawCapture: capJson ?? capTxt },
    });
    if (DBG)
      console.log("[paypal:capture] DB updated -> captured", { captureId });

    if (updated.voucherCode && updated.userId) {
      const res = await markVoucherUsed({
        code: updated.voucherCode,
        userId: updated.userId,
      });
      if (DBG) console.log("[paypal:capture] markVoucherUsed (fresh) RES", res);
    }

    if (updated.purpose === "ATP_RIGHTS") {
      await ensureAtpRightsAndReceipt({
        paymentId: updated.id,
        orderId: updated.orderId,
        userId: updated.userId,
        instituteId: updated.instituteId,
        amount: Number(updated.amount),
        currency: updated.currency,
      });
      await ensureCertLinkedIfProvided({
        instituteId: updated.instituteId,
        certificateId: updated.certificateId || null,
        userId: updated.userId,
      });
    }

    return NextResponse.json({ ok: true, captureId });
  } catch (err: any) {
    console.error("[paypal:capture] ERROR", err?.message, err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Capture failed" },
      { status: 500 }
    );
  }
}
