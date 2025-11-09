// app/api/applications/create/route.ts
import { prisma } from "@/lib/prisma";
import { normalizeVoucherCode } from "@/lib/vouchers";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Treat DATE-only expiry as end-of-day inclusive */
function isExpired(expire?: Date | null) {
  if (!expire) return false;
  const d = new Date(expire);
  d.setHours(23, 59, 59, 999);
  return d.getTime() < Date.now();
}

/**
 * POST /api/applications/create
 * JSON: { userId, certificateId, instituteId, pricePaid, voucherCode? }
 * For zero-total checkout: creates application and (if voucher) marks it used.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const userId = Number(body?.userId || 0);
    const certificateId = Number(body?.certificateId || 0);
    const instituteId = Number(body?.instituteId || 0);
    const pricePaid = Number(body?.pricePaid ?? 0);
    const voucherCodeRaw = (body?.voucherCode || "").trim();
    const voucherNorm = voucherCodeRaw
      ? normalizeVoucherCode(voucherCodeRaw)
      : null;

    if (!userId || !certificateId || !instituteId) {
      return NextResponse.json(
        { ok: false, error: "Missing userId, certificateId or instituteId" },
        { status: 400 }
      );
    }

    // If voucher present, validate on server (defense-in-depth)
    if (voucherNorm) {
      const rows = await prisma.$queryRaw<
        Array<{
          id: number;
          price: number | null;
          expire_date: Date | null;
          used_by: number | null;
          status: number | null;
        }>
      >`
        SELECT id, price, expire_date, used_by, status
          FROM voucher
         WHERE REPLACE(UPPER(voucher_code), '-', '') = ${voucherNorm}
         LIMIT 1
      `;
      const v = rows[0];
      if (!v)
        return NextResponse.json(
          { ok: false, error: "Voucher not found" },
          { status: 400 }
        );
      if (v.status !== 1)
        return NextResponse.json(
          { ok: false, error: "Voucher inactive" },
          { status: 400 }
        );
      if (v.used_by != null)
        return NextResponse.json(
          { ok: false, error: "Voucher already used" },
          { status: 400 }
        );
      if (isExpired(v.expire_date))
        return NextResponse.json(
          { ok: false, error: "Voucher expired" },
          { status: 400 }
        );
    }

    // Atomically:
    // 1) create application
    // 2) mark voucher used (if any)
    // 3) create a $0 Payment row (optional but nice for audit)
    const result = await prisma.$transaction(async (tx) => {
      const app = await tx.apply_certificate.create({
        data: {
          user_id: userId,
          certificate_id: certificateId,
          institute_id: instituteId,
          apply_date: new Date().toISOString().slice(0, 10), // "YYYY-MM-DD"
          status: "APPLIED",
          voucher_code: voucherCodeRaw || null,
          cert_file: null,
          issue_date: null,
          expiry_date: null,
          cert_serial_no: null,
          viewed_by: null,
          viewer_comment: null,
          renewal_status: null,
          expiry_status: null,
        },
        select: { id: true, status: true },
      });

      if (voucherNorm) {
        const ok = await tx.$executeRawUnsafe(
          `
            UPDATE voucher
               SET used_by = ?, used_date = NOW()
             WHERE REPLACE(UPPER(voucher_code), '-', '') = ?
               AND used_by IS NULL
             LIMIT 1
          `,
          userId,
          voucherNorm
        );
        if (ok === 0) {
          // Race: someone else consumed it now → rollback application
          throw new Error("Voucher already used");
        }
      }

      if (pricePaid === 0) {
        await tx.payment.create({
          data: {
            provider: "paypal",
            orderId: `FREE-${Date.now()}-${userId}`,
            status: "captured",
            currency: "USD",
            amount: 0,
            userId,
            certificateId,
            instituteId,
            voucherCode: voucherCodeRaw || null,
            applicationId: app.id,
          },
        });
      }

      return app;
    });

    return NextResponse.json({
      ok: true,
      id: result.id,
      status: result.status,
    });
  } catch (err: any) {
    console.error("POST /api/applications/create error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to create application." },
      { status: 500 }
    );
  }
}
