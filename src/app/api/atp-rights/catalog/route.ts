import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_SIZES = [6, 8, 12, 16] as const;
type PageSize = (typeof PAGE_SIZES)[number];

function toInt(v: string | null, d = 1) {
  const n = Number(v ?? d);
  return Number.isFinite(n) && n > 0 ? n : d;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const page = toInt(searchParams.get("page"), 1);
    const sizeRaw = toInt(searchParams.get("size"), 8);
    const size: PageSize = (
      PAGE_SIZES.includes(sizeRaw as PageSize) ? sizeRaw : 8
    ) as PageSize;
    const status = Number(searchParams.get("status") ?? 1); // 1 = enabled in catalog

    const where: any = {};
    if (status === 0 || status === 1) where.status = status;
    if (q) {
      where.OR = [
        { name: { contains: q } },
        { type: { contains: q } },
        { eligibility_criteria: { contains: q } },
      ];
    }

    const total = await prisma.certificates.count({ where });
    const pageCount = Math.max(Math.ceil(total / size), 1);
    const offset = (page - 1) * size;

    const rows = await prisma.certificates.findMany({
      where,
      orderBy: [{ id: "asc" }],
      skip: offset,
      take: size,
      select: {
        id: true,
        name: true,
        type: true, // NOTE: matches your schema (`type`), not `certificate_type`
        price: true, // string in your schema
        status: true,
        domain: true,
      },
    });

    // Normalize
    const data = rows.map((r) => ({
      id: r.id,
      name: r.name,
      type: r.type, // used by UI tag
      price: r.price,
      status: r.status,
      domain: r.domain,
    }));

    return NextResponse.json({
      ok: true,
      data,
      meta: { page, size, total, pageCount, pageSizes: PAGE_SIZES },
    });
  } catch (err) {
    console.error("GET /api/atp-rights/catalog error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load catalog." },
      { status: 500 }
    );
  }
}
