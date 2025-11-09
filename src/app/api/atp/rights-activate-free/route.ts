// app/api/atp/rights-activate-free/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

function addOneYear(d: Date) {
  const x = new Date(d);
  x.setFullYear(x.getFullYear() + 1);
  // set to end-of-day to be nice
  x.setHours(23, 59, 59, 999);
  return x;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const userId = Number(body?.userId || 0);
    const instituteId = Number(body?.instituteId || 0);
    const voucherCode = (body?.voucherCode || null) as string | null;

    if (!userId || !instituteId) {
      return NextResponse.json(
        { ok: false, error: "Missing userId or instituteId" },
        { status: 400 }
      );
    }

    const now = new Date();
    const until = addOneYear(now);

    const result = await prisma.$transaction(async (tx) => {
      // bump rights window
      await tx.institutes.update({
        where: { id: instituteId },
        data: {
          rights_activated_at: now,
          rights_active_until: until,
        },
      });

      // Create a $0 payment audit row
      const p = await tx.payment.create({
        data: {
          provider: "paypal",
          orderId: `FREE-ATP-${Date.now()}-${userId}`,
          status: "captured",
          currency: "USD",
          amount: 0,
          userId,
          certificateId: 0,
          instituteId,
          voucherCode,
          purpose: "ATP_RIGHTS",
        },
      });

      // Optional: create a receipt row (PDF gen later)
      const r = await tx.receipt.create({
        data: {
          orderId: p.orderId,
          userId,
          certificateId: 0,
          instituteId,
          amount: 0,
          currency: "USD",
          fileUrl: `/receipts/${now.getFullYear()}/${now.getMonth() + 1}/receipt-${p.orderId}.pdf`, // placeholder
        },
      });

      return { paymentId: p.id, receiptId: r.id };
    });

    return NextResponse.json({ ok: true, activationId: result.paymentId });
  } catch (err: any) {
    console.error("POST /api/atp/rights-activate-free error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Activation failed" },
      { status: 500 }
    );
  }
}
