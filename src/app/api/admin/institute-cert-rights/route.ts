// app/api/admin/institute-cert-rights/route.ts
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const rows = await prisma.$queryRaw<
      {
        inst_id: number;
        inst_name: string;
        inst_company: string | null;
        inst_country: string | null;
        certificate_id: number;
        certificate_name: string;
        enabled: number;
        review_notes: string | null;
      }[]
    >(Prisma.sql`
      SELECT
        i.id    AS inst_id,
        i.name  AS inst_name,
        u.company AS inst_company,
        i.country AS inst_country,
        c.id    AS certificate_id,
        c.name  AS certificate_name,
        ci.status AS enabled,
        ci.review_notes
      FROM certificates_institutes ci
      INNER JOIN institutes i ON i.id = ci.institute_id
      LEFT JOIN users u ON u.id = i.user_id
      INNER JOIN certificates c ON c.id = ci.certificate_id
      ORDER BY inst_name ASC, certificate_name ASC
    `);

    return NextResponse.json({ ok: true, data: rows });
  } catch (err) {
    console.error("GET /api/admin/institute-cert-rights error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load." },
      { status: 500 }
    );
  }
}
