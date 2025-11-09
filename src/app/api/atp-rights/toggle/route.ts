// app/api/atp-rights/toggle/route.ts
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * POST /api/atp-rights/toggle
 * JSON: { id: number, enable: boolean, reviewerUserId?: number }
 * - Sets ci.status to 1/0
 * - Stamps reviewed_at = NOW() and optionally reviewed_by_user_id
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const id = Number(body?.id || 0);
    const enable = Boolean(body?.enable);
    const reviewerUserId = Number(body?.reviewerUserId || 0) || null;

    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Missing id." },
        { status: 400 }
      );
    }

    const statusVal = enable ? 1 : 0;

    const updated = await prisma.$executeRaw(
      Prisma.sql`
        UPDATE certificates_institutes
           SET status = ${statusVal},
               reviewed_at = NOW(),
               reviewed_by_user_id = ${reviewerUserId}
         WHERE id = ${id}
         LIMIT 1
      `
    );

    if (!updated) {
      return NextResponse.json(
        { ok: false, error: "No row updated. Invalid id?" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/atp-rights/toggle error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to update status." },
      { status: 500 }
    );
  }
}
