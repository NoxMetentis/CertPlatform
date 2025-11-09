// app/api/my-institute/route.ts
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * GET /api/my-institute?userId=123
 * Returns the first institute owned by this user (joins users for company label).
 * If you want to restrict to active, add AND i.status = 1 in WHERE.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = Number(searchParams.get("userId") || 0);
    if (!userId) {
      return NextResponse.json(
        { ok: false, error: "Missing userId" },
        { status: 400 }
      );
    }

    const rows = await prisma.$queryRaw<
      Array<{
        id: number;
        name: string;
        company: string | null;
        country: string | null;
        status: number;
      }>
    >(Prisma.sql`
      SELECT
        i.id,
        i.name,
        u.company,
        i.country,
        i.status
      FROM institutes i
      LEFT JOIN users u ON u.id = i.user_id
      WHERE i.user_id = ${userId}
      ORDER BY i.id ASC
      LIMIT 1
    `);

    const inst = rows[0] || null;
    return NextResponse.json({ ok: true, data: inst });
  } catch (err) {
    console.error("GET /api/my-institute error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to resolve institute." },
      { status: 500 }
    );
  }
}
