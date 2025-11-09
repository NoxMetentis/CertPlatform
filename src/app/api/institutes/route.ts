// app/api/institutes/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export const runtime = "nodejs";

/**
 * GET /api/institutes?q=...
 * Returns ONLY institutes that currently have at least one enabled certificate (certificates_institutes.status = 1).
 * Includes company from users.company.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const like = `%${q}%`;

    const rows = await prisma.$queryRaw<{
      id: number;
      name: string;
      company: string | null;
      country: string | null;
      status: number;
    }[]>(Prisma.sql`
      SELECT DISTINCT
        i.id,
        i.name,
        u.company,
        i.country,
        i.status
      FROM institutes i
      LEFT JOIN users u ON u.id = i.user_id
      INNER JOIN certificates_institutes ci
        ON ci.institute_id = i.id
       AND ci.status = 1
      ${q
        ? Prisma.sql`WHERE (i.name LIKE ${like} OR u.company LIKE ${like} OR i.country LIKE ${like})`
        : Prisma.sql``}
      ORDER BY i.name ASC
    `);

    return NextResponse.json({ ok: true, data: rows });
  } catch (err) {
    console.error("GET /api/institutes error:", err);
    return NextResponse.json({ ok: false, error: "Failed to load institutes." }, { status: 500 });
  }
}
