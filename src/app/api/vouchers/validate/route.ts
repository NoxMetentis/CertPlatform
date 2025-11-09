// app/api/vouchers/validate/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DBG = process.env.VOUCHER_DEBUG === "1";

function norm(raw: string) {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "");
}
function isExpired(expire?: Date | null) {
  if (!expire) return false;
  const d = new Date(expire);
  d.setHours(23, 59, 59, 999);
  return d.getTime() < Date.now();
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const codeRaw = searchParams.get("code") || "";
    const code = norm(codeRaw);
    if (DBG) console.log("[voucher.validate] IN", { codeRaw, norm: code });

    if (!code) {
      if (DBG) console.warn("[voucher.validate] MISSING_CODE");
      return NextResponse.json(
        { ok: false, error: "Missing voucher code" },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const rows = await prisma.$queryRaw<
      Array<{
        id: number;
        voucher_code: string | null;
        price: number | null;
        expire_date: Date | null;
        used_by: number | null;
        used_date: Date | null;
        status: number | null;
      }>
    >`
      SELECT id, voucher_code, price, expire_date, used_by, used_date, status
      FROM voucher
      WHERE REPLACE(UPPER(voucher_code), '-', '') = ${code}
      LIMIT 1
    `;

    const v = rows[0];
    if (DBG) console.log("[voucher.validate] ROW", v);

    if (!v) {
      if (DBG) console.warn("[voucher.validate] NOT_FOUND");
      return NextResponse.json(
        {
          ok: true,
          valid: false,
          amountOff: 0,
          message: "Voucher not found.",
          reason: "NOT_FOUND",
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    if (v.status !== 1) {
      if (DBG) console.warn("[voucher.validate] INACTIVE");
      return NextResponse.json(
        {
          ok: true,
          valid: false,
          amountOff: 0,
          message: "Voucher is inactive.",
          reason: "INACTIVE",
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    if (v.used_by != null) {
      if (DBG) console.warn("[voucher.validate] USED", v.used_by);
      return NextResponse.json(
        {
          ok: true,
          valid: false,
          amountOff: 0,
          message: "Voucher has already been used.",
          reason: "USED",
          usedBy: v.used_by,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    if (isExpired(v.expire_date)) {
      if (DBG) console.warn("[voucher.validate] EXPIRED");
      return NextResponse.json(
        {
          ok: true,
          valid: false,
          amountOff: 0,
          message: "Voucher has expired.",
          reason: "EXPIRED",
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const amountOff = Math.max(0, Number(v.price || 0));
    if (DBG) console.log("[voucher.validate] OK amountOff", amountOff);

    return NextResponse.json(
      {
        ok: true,
        valid: amountOff > 0,
        amountOff,
        message: amountOff > 0 ? "Voucher applied." : "No discount in voucher.",
        reason: amountOff > 0 ? "OK" : "ZERO_VALUE",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[voucher.validate] ERROR", (err as any)?.message, err);
    return NextResponse.json(
      { ok: false, error: "Voucher check failed." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
