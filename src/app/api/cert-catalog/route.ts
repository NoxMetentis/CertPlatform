// app/api/cert-catalog/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const PAGE_SIZES = [6, 8, 12, 16] as const;
type PageSize = (typeof PAGE_SIZES)[number];

function toPage(n: string | null, def = 1) {
  const v = Number(n ?? def);
  return Number.isFinite(v) && v > 0 ? v : def;
}
function toSize(n: string | null, def: PageSize = 8) {
  const v = Number(n ?? def);
  return (PAGE_SIZES as readonly number[]).includes(v) ? (v as PageSize) : def;
}

/**
 * GET /api/cert-catalog?page=1&size=8&q=&status=1
 * Returns enabled certificates (status=1). Supports q on name/type.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const page = toPage(searchParams.get("page"), 1);
    const size = toSize(searchParams.get("size"), 8);
    const q = (searchParams.get("q") || "").trim();
    const status = Number(searchParams.get("status") || 1);

    const where: any = { status };
    if (q) {
      where.OR = [{ name: { contains: q } }, { type: { contains: q } }];
    }

    const total = await prisma.certificates.count({ where });
    const pageCount = Math.max(Math.ceil(total / size), 1);
    const skip = (page - 1) * size;

    const rows = await prisma.certificates.findMany({
      where,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip,
      take: size,
      select: {
        id: true,
        name: true,
        type: true,
        price: true,
        status: true,
      },
    });

    const data = rows.map((r) => ({
      id: r.id,
      name: r.name,
      type: r.type,
      price: r.price,
      status: r.status,
    }));

    return NextResponse.json({
      ok: true,
      data,
      meta: { page, size, total, pageCount, pageSizes: PAGE_SIZES },
    });
  } catch (err) {
    console.error("GET /api/cert-catalog error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load certificates." },
      { status: 500 }
    );
  }
}
