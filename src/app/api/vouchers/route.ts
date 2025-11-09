// app/api/vouchers/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";

export const runtime = "nodejs";

const PAGE_SIZES = [10, 20, 50, 100] as const;
type PageSize = (typeof PAGE_SIZES)[number];

function generateVoucherCode(len = 16) {
  const bytes = crypto.randomBytes(len);
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out.match(/.{1,4}/g)?.join("-") ?? out;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const page = Math.max(parseInt(searchParams.get("page") || "1", 10) || 1, 1);
    const reqSize = parseInt(searchParams.get("size") || "10", 10) || 10;
    const size: PageSize = (PAGE_SIZES.includes(reqSize as PageSize) ? reqSize : 10) as PageSize;

    const where = q ? { OR: [{ voucher_code: { contains: q } }] } : {};

    const total = await prisma.voucher.count({ where });
    const pageCount = Math.max(Math.ceil(total / size), 1);
    const offset = (page - 1) * size;

    const rows = await prisma.voucher.findMany({
      where,
      orderBy: { create_date: "desc" },
      skip: offset,
      take: size,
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

    // resolve used_by → users
    const usedIds = Array.from(
      new Set(rows.map((r) => r.used_by).filter((x): x is number => !!x))
    );
    const users =
      usedIds.length > 0
        ? await prisma.users.findMany({
            where: { id: { in: usedIds } },
            select: { id: true, full_name: true, profile: true },
          })
        : [];
    const usersById = new Map(users.map((u) => [u.id, u]));

    const data = rows.map((r) => {
      const u = r.used_by ? usersById.get(r.used_by) : undefined;
      return {
        id: r.id,
        code: r.voucher_code ?? "",
        price: r.price ?? null,
        createdAt: r.create_date ?? null,
        expiresAt: r.expire_date ?? null,
        usedBy: r.used_by ?? null,
        usedAt: r.used_date ?? null,
        status: r.status ?? 1,
        editable: r.used_by == null,
        usedByUser: u
          ? {
              id: u.id,
              fullName: u.full_name,
              profile: u.profile || null,
            }
          : null,
      };
    });

    return NextResponse.json({
      data,
      meta: { page, size, total, pageCount, q, pageSizes: PAGE_SIZES },
    });
  } catch (err) {
    console.error("GET /api/vouchers error:", err);
    return NextResponse.json({ error: "Failed to load vouchers." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const price = Number(body?.price ?? 25);
    const expire_date_raw = body?.expire_date as string | undefined;

    if (!expire_date_raw) {
      return NextResponse.json(
        { ok: false, error: "expire_date is required (YYYY-MM-DD)." },
        { status: 400 }
      );
    }

    const expireDate = new Date(expire_date_raw);
    if (isNaN(expireDate.getTime())) {
      return NextResponse.json({ ok: false, error: "Invalid expire_date." }, { status: 400 });
    }

    let code = generateVoucherCode();
    for (let i = 0; i < 3; i++) {
      const exists = await prisma.voucher.findFirst({ where: { voucher_code: code } });
      if (!exists) break;
      code = generateVoucherCode();
    }

    const row = await prisma.voucher.create({
      data: {
        voucher_code: code,
        price: Math.round(price),
        create_date: new Date(),
        expire_date: expireDate,
        status: 1,
      },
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

    return NextResponse.json({
      ok: true,
      voucher: {
        id: row.id,
        code: row.voucher_code ?? "",
        price: row.price ?? null,
        createdAt: row.create_date ?? null,
        expiresAt: row.expire_date ?? null,
        usedBy: row.used_by ?? null,
        usedAt: row.used_date ?? null,
        status: row.status ?? 1,
        editable: row.used_by == null,
        usedByUser: null,
      },
    });
  } catch (err) {
    console.error("POST /api/vouchers error:", err);
    return NextResponse.json({ ok: false, error: "Failed to create voucher." }, { status: 500 });
  }
}
