// app/api/atp-rights/activate/route.ts
import { prisma } from "@/lib/prisma";
import { markVoucherUsed } from "@/lib/vouchers";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

function plusOneYearEOD(from: Date) {
  const d = new Date(from);
  d.setFullYear(d.getFullYear() + 1);
  d.setHours(23, 59, 59, 999);
  return d;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const instituteId = Number(body?.instituteId || 0);
    const userId = Number(body?.userId || 0);
    const currency = String(body?.currency || "USD");
    const amount = Number(body?.amount || 0); // must be 0 here
    const voucherCode: string | null = body?.voucherCode || null;

    if (!instituteId || !userId) {
      return NextResponse.json(
        { ok: false, error: "Missing instituteId or userId" },
        { status: 400 }
      );
    }
    if (amount !== 0) {
      return NextResponse.json(
        { ok: false, error: "Amount must be 0 for direct activation" },
        { status: 400 }
      );
    }

    const now = new Date();

    const inst = await prisma.institutes.findUnique({
      where: { id: instituteId },
      select: { rights_activated_at: true, rights_active_until: true },
    });
    if (!inst) {
      return NextResponse.json(
        { ok: false, error: "Institute not found" },
        { status: 404 }
      );
    }

    const base =
      inst.rights_active_until && inst.rights_active_until > now
        ? inst.rights_active_until
        : now;

    const until = plusOneYearEOD(base);
    const activatedAt = inst.rights_activated_at ?? now;
    const orderId = `FREE-ATP-${Date.now()}-${userId}`;

    await prisma.$transaction(async (tx) => {
      await tx.institutes.update({
        where: { id: instituteId },
        data: {
          rights_activated_at: activatedAt, // keep original if existed
          rights_active_until: until,
        },
      });

      await tx.receipt.upsert({
        where: { orderId },
        update: {},
        create: {
          orderId,
          userId,
          certificateId: 0,
          instituteId,
          amount: 0,
          currency,
          paymentId: null,
          fileUrl: `/receipts/${now.getFullYear()}/${now.getMonth() + 1}/receipt-${orderId}.pdf`,
        },
      });
    });

    // Consume voucher if provided (idempotent)
    if (voucherCode) {
      await markVoucherUsed({ code: voucherCode, userId });
    }

    return NextResponse.json({
      ok: true,
      orderId,
      windowStart: activatedAt.toISOString(),
      windowEnd: until.toISOString(),
    });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message || "Activation failed" },
      { status: 500 }
    );
  }
}
