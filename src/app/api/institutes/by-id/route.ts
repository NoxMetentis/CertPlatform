// app/api/institutes/by-id/route.ts
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * GET /api/institutes/by-id?id=61
 * Returns a single institute regardless of whether it has enabled certificates.
 * Includes company (from users.company).
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id") || 0);
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Missing id" },
        { status: 400 }
      );
    }

    const rows = await prisma.$queryRaw<
      Array<{
        id: number;
        name: string;
        country: string | null;
        status: number;
        company: string | null;
      }>
    >(Prisma.sql`
      SELECT i.id, i.name, i.country, i.status, u.company
      FROM institutes i
      LEFT JOIN users u ON u.id = i.user_id
      WHERE i.id = ${id}
      LIMIT 1
    `);

    const inst = rows[0] || null;
    if (!inst) {
      return NextResponse.json(
        { ok: false, error: "Institute not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { ok: true, data: inst },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/institutes/by-id error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load institute." },
      { status: 500 }
    );
  }
}
