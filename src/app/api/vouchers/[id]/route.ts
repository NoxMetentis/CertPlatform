// app/api/vouchers/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = Number(params.id || 0);
    if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

    const r = await prisma.voucher.findUnique({
      where: { id },
      select: {
        id: true,
        voucher_code: true,
        price: true,
        create_date: true,
        expire_date: true,
        used_by: true,
        used_date: true,
        status: true,
      },
    });
    if (!r) return NextResponse.json({ error: "Not found" }, { status: 404 });

    let usedByUser: { id: number; fullName: string; profile: string | null } | null = null;
    if (r.used_by) {
      const u = await prisma.users.findUnique({
        where: { id: r.used_by },
        select: { id: true, full_name: true, profile: true },
      });
      if (u) usedByUser = { id: u.id, fullName: u.full_name, profile: u.profile || null };
    }

    return NextResponse.json({
      id: r.id,
      code: r.voucher_code ?? "",
      price: r.price ?? null,
      createdAt: r.create_date ?? null,
      expiresAt: r.expire_date ?? null,
      usedBy: r.used_by ?? null,
      usedAt: r.used_date ?? null,
      status: r.status ?? 1,
      editable: r.used_by == null,
      usedByUser,
    });
  } catch (err) {
    console.error("GET /api/vouchers/[id] error:", err);
    return NextResponse.json({ error: "Failed to load voucher." }, { status: 500 });
  }
}

/**
 * PATCH: admin can edit price & expire_date only IF voucher is unused.
 * Status is NOT editable (UI removed & API rejects).
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = Number(params.id || 0);
    if (!id) return NextResponse.json({ ok: false, error: "Invalid id" }, { status: 400 });

    const body = await req.json().catch(() => ({}));
    if (body?.status !== undefined) {
      return NextResponse.json(
        { ok: false, error: "Status cannot be changed." },
        { status: 400 }
      );
    }

    const price = body?.price;
    const expire_date_raw = body?.expire_date as string | undefined;

    const current = await prisma.voucher.findUnique({
      where: { id },
      select: { id: true, used_by: true },
    });
    if (!current) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

    if (current.used_by != null && (price != null || expire_date_raw != null)) {
      return NextResponse.json(
        { ok: false, error: "Voucher already used; cannot edit price/expiry." },
        { status: 400 }
      );
    }

    const data: any = {};
    if (price != null) data.price = Math.round(Number(price));
    if (expire_date_raw != null) {
      const d = new Date(expire_date_raw);
      if (isNaN(d.getTime())) {
        return NextResponse.json({ ok: false, error: "Invalid expire_date." }, { status: 400 });
      }
      data.expire_date = d;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ ok: false, error: "Nothing to update." }, { status: 400 });
    }

    await prisma.voucher.update({ where: { id }, data });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/vouchers/[id] error:", err);
    return NextResponse.json({ ok: false, error: "Failed to update voucher." }, { status: 500 });
  }
}
