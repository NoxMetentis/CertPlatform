// app/api/atp-rights/apply-link/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const userId = Number(body?.userId || 0);
    const instituteId = Number(body?.instituteId || 0);
    const certificateId = Number(body?.certificateId || 0);

    if (!userId || !instituteId || !certificateId) {
      return NextResponse.json(
        { ok: false, error: "Missing userId, instituteId or certificateId" },
        { status: 400 }
      );
    }

    // Avoid duplicates
    const exists = await prisma.certificates_institutes.findFirst({
      where: { certificate_id: certificateId, institute_id: instituteId },
      select: { id: true },
    });

    // If it already exists, still return a 0$ RECEIPT (idempotent experience)
    const orderId = `FREE-APP-${Date.now()}-${userId}-${certificateId}`;
    if (exists) {
      await prisma.receipt.upsert({
        where: { orderId },
        update: {},
        create: {
          orderId,
          userId,
          certificateId,
          instituteId,
          amount: 0,
          currency: "USD",
          paymentId: null,
          fileUrl: `/receipts/${new Date().getFullYear()}/${new Date().getMonth() + 1}/receipt-${orderId}.pdf`,
        },
      });
      return NextResponse.json({
        ok: true,
        data: { id: exists.id, status: 0 },
        orderId, // allow UI to show receipt
        message: "Already exists; leaving disabled until admin enables.",
      });
    }

    // Create link + a free RECEIPT record for the application
    const created = await prisma.$transaction(async (tx) => {
      const link = await tx.certificates_institutes.create({
        data: {
          certificate_id: certificateId,
          institute_id: instituteId,
          status: 0, // disabled by default
          applied_at: new Date(),
          applied_by_user_id: userId,
          reviewed_at: null,
          reviewed_by_user_id: null,
          review_notes: null,
          application_doc_url: null,
        },
        select: { id: true, status: true },
      });

      await tx.receipt.upsert({
        where: { orderId },
        update: {},
        create: {
          orderId,
          userId,
          certificateId,
          instituteId,
          amount: 0,
          currency: "USD",
          paymentId: null,
          fileUrl: `/receipts/${new Date().getFullYear()}/${new Date().getMonth() + 1}/receipt-${orderId}.pdf`,
        },
      });

      return link;
    });

    return NextResponse.json({ ok: true, data: created, orderId });
  } catch (err: any) {
    console.error("[atp-rights/apply-link] ERROR", err?.message, err);
    return NextResponse.json(
      { ok: false, error: "Failed to link certificate" },
      { status: 500 }
    );
  }
}
