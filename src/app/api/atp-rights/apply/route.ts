// app/api/atp-rights/apply/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * POST /api/atp-rights/apply
 * Body: { instituteId: number, certificateId: number, userId: number }
 * Records application intent in `apply_certificate` ONLY (status="APPLIED").
 * RIGHTS ARE NOT GRANTED HERE. That happens after payment/voucher success.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const instituteId = Number(body?.instituteId || 0);
    const certificateId = Number(body?.certificateId || 0);
    const userId = Number(body?.userId || 0);

    if (!instituteId || !certificateId || !userId) {
      return NextResponse.json(
        { ok: false, error: "Missing instituteId, certificateId, or userId" },
        { status: 400 }
      );
    }

    const [inst, cert] = await Promise.all([
      prisma.institutes.findUnique({
        where: { id: instituteId },
        select: { id: true },
      }),
      prisma.certificates.findUnique({
        where: { id: certificateId },
        select: { id: true },
      }),
    ]);
    if (!inst)
      return NextResponse.json(
        { ok: false, error: "Institute not found" },
        { status: 404 }
      );
    if (!cert)
      return NextResponse.json(
        { ok: false, error: "Certificate not found" },
        { status: 404 }
      );

    // Upsert a live application
    const nowStr = new Date().toISOString().slice(0, 19).replace("T", " ");
    const existing = await prisma.apply_certificate.findFirst({
      where: {
        user_id: userId,
        institute_id: instituteId,
        certificate_id: certificateId,
        status: { in: ["APPLIED", "PENDING_DOCS", "AWAITING_PAYMENT"] },
      },
      select: { id: true },
    });

    let applicationId: number;
    if (existing) {
      const updated = await prisma.apply_certificate.update({
        where: { id: existing.id },
        data: { status: "APPLIED", apply_date: nowStr },
        select: { id: true },
      });
      applicationId = updated.id;
    } else {
      const created = await prisma.apply_certificate.create({
        data: {
          user_id: userId,
          certificate_id: certificateId,
          institute_id: instituteId,
          apply_date: nowStr,
          status: "APPLIED",
        },
        select: { id: true },
      });
      applicationId = created.id;
    }

    return NextResponse.json({ ok: true, applicationId });
  } catch (err) {
    console.error("POST /api/atp-rights/apply error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to record application." },
      { status: 500 }
    );
  }
}
