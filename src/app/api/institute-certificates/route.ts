// app/api/institute-certificates/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export const runtime = "nodejs";

const PAGE_SIZES = [6, 8, 10, 12] as const;
type PageSize = (typeof PAGE_SIZES)[number];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const instituteId = Number(searchParams.get("instituteId") || 0);
    if (!instituteId) {
      return NextResponse.json({ ok: false, error: "Missing instituteId" }, { status: 400 });
    }

    // NEW: optional direct lookup
    const certificateId = Number(searchParams.get("certificateId") || 0);
    // Optional q (kept for the paginated list)
    const q = (searchParams.get("q") || "").trim();

    // If a specific certificateId is requested, return that single row (enabled for this institute)
    if (certificateId) {
      const single = await prisma.$queryRaw<{
        id: number;
        name: string;
        type: string | null;
        price: string | null;
        eligibility_criteria: string | null;
        enabled: number;
      }[]>(Prisma.sql`
        SELECT
          c.id,
          c.name,
          c.type,
          c.price,
          c.eligibility_criteria,
          ci.status AS enabled
        FROM certificates c
        INNER JOIN certificates_institutes ci
          ON ci.certificate_id = c.id
         AND ci.institute_id = ${instituteId}
        WHERE ci.status = 1 AND c.id = ${certificateId}
        LIMIT 1
      `);

      const data = single.map(r => ({
        id: r.id,
        name: r.name,
        type: r.type,
        price: r.price ?? "",
        eligibility: r.eligibility_criteria ?? "",
        enabled: !!r.enabled,
      }));

      // Keep response shape consistent
      return NextResponse.json({
        ok: true,
        data,
        meta: { page: 1, size: data.length, total: data.length, pageCount: 1, pageSizes: PAGE_SIZES },
      });
    }

    // ---- Paginated listing (existing behavior, with optional q) ----
    const page = Math.max(parseInt(searchParams.get("page") || "1", 10) || 1, 1);
    const reqSize = parseInt(searchParams.get("size") || "8", 10) || 8;
    const size: PageSize = (PAGE_SIZES.includes(reqSize as PageSize) ? reqSize : 8) as PageSize;
    const offset = (page - 1) * size;

    const where: Prisma.Sql[] = [
      Prisma.sql`ci.institute_id = ${instituteId}`,
      Prisma.sql`ci.status = 1`,
    ];
    if (q) {
      const like = `%${q}%`;
      where.push(Prisma.sql`(c.name LIKE ${like} OR c.type LIKE ${like})`);
    }
    const WHERE = Prisma.sql`WHERE ${Prisma.join(where, " AND ")}`;

    const totalRows = await prisma.$queryRaw<{ total: bigint }[]>(Prisma.sql`
      SELECT COUNT(*) AS total
      FROM certificates c
      INNER JOIN certificates_institutes ci
        ON ci.certificate_id = c.id
      ${WHERE}
    `);
    const total = Number(totalRows?.[0]?.total || 0);
    const pageCount = Math.max(Math.ceil(total / size), 1);

    const rows = await prisma.$queryRaw<{
      certificate_id: number;
      certificate_name: string;
      certificate_type: string | null;
      price: string | null;
      eligibility_criteria: string | null;
    }[]>(Prisma.sql`
      SELECT
        c.id   AS certificate_id,
        c.name AS certificate_name,
        c.type AS certificate_type,
        c.price,
        c.eligibility_criteria
      FROM certificates c
      INNER JOIN certificates_institutes ci
        ON ci.certificate_id = c.id
      ${WHERE}
      ORDER BY c.name ASC
      LIMIT ${size} OFFSET ${offset}
    `);

    const data = rows.map(r => ({
      id: r.certificate_id,
      name: r.certificate_name,
      type: r.certificate_type,
      price: r.price ?? "",
      eligibility: r.eligibility_criteria ?? "",
      enabled: true,
    }));

    return NextResponse.json({
      ok: true,
      data,
      meta: { page, size, total, pageCount, pageSizes: PAGE_SIZES },
    });
  } catch (err) {
    console.error("GET /api/institute-certificates error:", err);
    return NextResponse.json({ ok: false, error: "Failed to load certificates." }, { status: 500 });
  }
}
