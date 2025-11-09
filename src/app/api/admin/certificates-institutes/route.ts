// app/api/admin/certificates-institutes/route.ts
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const PAGE_SIZES = [10, 20, 50, 100] as const;
type PageSize = (typeof PAGE_SIZES)[number];

export async function GET(req: NextRequest) {
  try {
    // TODO: enforce admin auth
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const page = Math.max(
      parseInt(searchParams.get("page") || "1", 10) || 1,
      1
    );
    const reqSize = parseInt(searchParams.get("size") || "10", 10) || 10;
    const size: PageSize = (
      PAGE_SIZES.includes(reqSize as PageSize) ? reqSize : 10
    ) as PageSize;
    const offset = (page - 1) * size;

    const like = `%${q}%`;

    const WHERE = q
      ? Prisma.sql`
        WHERE
          c.name LIKE ${like} OR
          c.type LIKE ${like} OR
          i.name LIKE ${like} OR
          u.full_name LIKE ${like}
      `
      : Prisma.sql``;

    const totalRows = await prisma.$queryRaw<{ total: bigint }[]>(Prisma.sql`
      SELECT COUNT(*) AS total
      FROM certificates_institutes ci
      INNER JOIN certificates c ON c.id = ci.certificate_id
      INNER JOIN institutes  i  ON i.id = ci.institute_id
      LEFT  JOIN users       u  ON u.id = i.user_id
      ${WHERE}
    `);
    const total = Number(totalRows?.[0]?.total || 0);
    const pageCount = Math.max(Math.ceil(total / size), 1);

    const rows = await prisma.$queryRaw<
      Array<{
        id: number;
        certificate_id: number;
        certificate_name: string;
        certificate_type: string | null;
        institute_id: number;
        institute_name: string;
        contact_name: string | null;
        status: number;
        applied_at: Date | null;
        reviewed_at: Date | null;
        review_notes: string | null;
      }>
    >(Prisma.sql`
      SELECT
        ci.id,
        c.id   AS certificate_id,
        c.name AS certificate_name,
        c.type AS certificate_type,
        i.id   AS institute_id,
        i.name AS institute_name,
        u.full_name AS contact_name,
        ci.status,
        ci.applied_at,
        ci.reviewed_at,
        ci.review_notes
      FROM certificates_institutes ci
      INNER JOIN certificates c ON c.id = ci.certificate_id
      INNER JOIN institutes  i  ON i.id = ci.institute_id
      LEFT  JOIN users       u  ON u.id = i.user_id
      ${WHERE}
      ORDER BY ci.id DESC
      LIMIT ${size} OFFSET ${offset}
    `);

    return NextResponse.json({
      ok: true,
      data: rows.map((r) => ({
        id: r.id,
        certificateId: r.certificate_id,
        certificateName: r.certificate_name,
        certificateType: r.certificate_type,
        instituteId: r.institute_id,
        instituteName: r.institute_name,
        contactName: r.contact_name,
        status: r.status, // 0=pending,1=active,2=disabled (interpret in UI)
        appliedAt: r.applied_at,
        reviewedAt: r.reviewed_at,
        reviewNotes: r.review_notes,
      })),
      meta: { page, size, total, pageCount, pageSizes: PAGE_SIZES, q },
    });
  } catch (err) {
    console.error("GET /api/admin/certificates-institutes error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load list." },
      { status: 500 }
    );
  }
}
