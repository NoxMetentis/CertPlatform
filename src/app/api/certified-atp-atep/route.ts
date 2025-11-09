import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

const PAGE_SIZES = [10, 20, 50, 100] as const;
type PageSize = (typeof PAGE_SIZES)[number];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    // Params
    const q = (searchParams.get("q") || "").trim();
    const page = Math.max(parseInt(searchParams.get("page") || "1", 10), 1);
    const reqSize = parseInt(searchParams.get("size") || "10", 10);
    const size: PageSize = (PAGE_SIZES.includes(reqSize as PageSize)
      ? reqSize
      : 10) as PageSize;

    const offset = (page - 1) * size;

    // WHERE clauses
    const whereClauses: Prisma.Sql[] = [
      Prisma.sql`u.user_type = 2`,
      Prisma.sql`u.status = 1`,
    ];

    if (q) {
      const like = `%${q}%`;
      whereClauses.push(
        Prisma.sql`(
          u.company LIKE ${like} OR
          u.country LIKE ${like} OR
          u.address LIKE ${like}
        )`
      );
    }

    const WHERE: Prisma.Sql =
      whereClauses.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(whereClauses, " AND ")}`
        : Prisma.sql``;

    // Count
    const totalRows = await prisma.$queryRaw<{ total: bigint }[]>(Prisma.sql`
      SELECT COUNT(*) AS total
      FROM users u
      ${WHERE}
    `);

    const total = Number(totalRows?.[0]?.total || 0);
    const pageCount = Math.max(Math.ceil(total / size), 1);

    // Fetch page
    const rows = await prisma.$queryRaw<
      { id: number; company: string; country: string; address: string; profile: string }[]
    >(Prisma.sql`
      SELECT u.id, u.company, u.country, u.address, u.profile
      FROM users u
      ${WHERE}
      ORDER BY u.company ASC
      LIMIT ${size} OFFSET ${offset}
    `);

    return NextResponse.json({
      data: rows.map((r) => ({
        id: r.id,
        company: r.company,
        country: r.country,
        address: r.address,
        profile: r.profile,
      })),
      meta: {
        page,
        size,
        total,
        pageCount,
        q,
        pageSizes: PAGE_SIZES,
      },
    });
  } catch (err) {
    console.error("GET /api/certified-atp-atep error:", err);
    return NextResponse.json(
      { error: "Failed to load certified ATP/ATeP companies." },
      { status: 500 }
    );
  }
}
